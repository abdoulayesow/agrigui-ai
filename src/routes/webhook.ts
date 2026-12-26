import crypto from 'node:crypto';
import { Hono } from 'hono';
import { z } from 'zod';
import { getConfig } from '../lib/config.js';
import { CONTACT_EMAIL, USER_LOCK_TIMEOUT_MS } from '../lib/constants.js';
import { isDuplicateMessage, isIgnoredMessageType, sanitizeContactName, sanitizeInboundMessage } from '../lib/inbound-message.js';
import { checkRateLimit } from '../lib/rate-limiter.js';
import { handleUnauthorizedMessage } from '../services/access-request.js';
import { isPhoneAuthorized, mayUseDatabase } from '../services/authorization.js';
import { routeMessage } from '../services/conversation.js';
import { detectGroupId, handleGroupMessage } from '../services/group-chat.js';
import { sendMessage } from '../services/whatsapp.js';
import type { WebhookMessage, WebhookPayload } from '../types/whatsapp.js';

const DAILY_LIMIT_NOTICE =
  'Nous ne pouvons plus traiter votre demande aujourd\'hui. ' +
  `Réessayez demain ou écrivez à ${CONTACT_EMAIL}.`;

// Per-user concurrency lock — ensures only one message is processed at a time per phone number
const userLocks = new Map<string, Promise<void>>();

function withTimeout(fn: () => Promise<void>, ms: number): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('User lock timed out')), ms);
    fn().then(
      () => { clearTimeout(timer); resolve(); },
      (err) => { clearTimeout(timer); reject(err); },
    );
  });
}

const MAX_USER_LOCKS = 10_000;

async function withUserLock(phoneNumber: string, fn: () => Promise<void>): Promise<void> {
  if (userLocks.size > MAX_USER_LOCKS) {
    console.error(`[webhook] userLocks Map exceeded ${MAX_USER_LOCKS}, dropping message for ...${phoneNumber.slice(-4)}`);
    return;
  }
  const prev = userLocks.get(phoneNumber) ?? Promise.resolve();
  const guarded = prev.then(
    () => withTimeout(fn, USER_LOCK_TIMEOUT_MS).catch((err) => {
      console.error(`[webhook] Lock error for ...${phoneNumber.slice(-4)}:`, err);
    }),
    () => withTimeout(fn, USER_LOCK_TIMEOUT_MS).catch((err) => {
      console.error(`[webhook] Lock error for ...${phoneNumber.slice(-4)}:`, err);
    }),
  );
  userLocks.set(phoneNumber, guarded);
  await guarded;
  if (userLocks.get(phoneNumber) === guarded) {
    userLocks.delete(phoneNumber);
  }
}

type WebhookVariables = {
  webhookBody: unknown;
};

const webhook = new Hono<{ Variables: WebhookVariables }>();

const webhookBodySchema = z.object({
  object: z.literal('whatsapp_business_account'),
  entry: z.array(z.unknown()),
});

webhook.post('/*', async (c, next) => {
  const rawBody = await c.req.text();
  const signature = c.req.header('x-hub-signature-256');

  if (!signature) {
    console.warn('[webhook] Missing X-Hub-Signature-256 header');
    return c.text('Forbidden', 403);
  }

  const expectedSig = 'sha256=' + crypto
    .createHmac('sha256', getConfig().WHATSAPP_APP_SECRET)
    .update(rawBody)
    .digest('hex');

  const sigBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expectedSig);

  if (sigBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(sigBuffer, expectedBuffer)) {
    console.warn('[webhook] Invalid signature');
    return c.text('Forbidden', 403);
  }

  c.set('webhookBody', JSON.parse(rawBody));
  await next();
});

webhook.get('/', (c) => {
  const mode = c.req.query('hub.mode');
  const token = c.req.query('hub.verify_token');
  const challenge = c.req.query('hub.challenge');

  if (mode === 'subscribe' && token === getConfig().WHATSAPP_VERIFY_TOKEN) {
    return c.text(challenge ?? '', 200);
  }

  return c.text('Forbidden', 403);
});

webhook.post('/', async (c) => {
  const body = c.get('webhookBody');

  const parsed = webhookBodySchema.safeParse(body);
  if (!parsed.success) {
    console.warn(`[webhook] Zod validation failed: ${JSON.stringify(parsed.error.issues)}`);
    return c.json({ status: 'ok' }, 200);
  }

  const payload = body as WebhookPayload;
  const messageCount = payload.entry.reduce((sum, e) =>
    sum + e.changes.reduce((s, ch) => s + (ch.value.messages?.length ?? 0), 0), 0);
  const messageTypes = payload.entry.flatMap((e) =>
    e.changes.flatMap((ch) => ch.value.messages?.map((m) => m.type) ?? []),
  );
  console.warn(`[webhook] POST received: ${messageCount} message(s), types=[${messageTypes.join(',')}]`);

  // Return 200 immediately — process async to avoid Meta retries
  // In production this would use a queue; for now we process inline
  // but always return 200 regardless of processing outcome
  processMessages(payload).catch((err) => {
    console.error('[webhook] Error processing messages:', err);
  });

  return c.json({ status: 'ok' }, 200);
});

async function processMessages(payload: WebhookPayload): Promise<void> {
  for (const entry of payload.entry) {
    for (const change of entry.changes) {
      const { messages, contacts } = change.value;
      if (!messages) {
        console.warn('[webhook] Change has no messages (status update or other event)');
        continue;
      }
      for (const rawMessage of messages) {
        const senderName = contacts?.find((c) => c.wa_id === rawMessage.from)?.profile.name;
        // One delivery can hold messages from several people: a failure on one
        // must not drop the others.
        await processMessage(rawMessage, senderName).catch((err: unknown) => {
          console.error('[webhook] Error processing a message:', err);
        });
      }
    }
  }
}

async function processMessage(rawMessage: WebhookMessage, senderName: string | undefined): Promise<void> {
  if (isIgnoredMessageType(rawMessage.type)) return;
  if (isDuplicateMessage(rawMessage.id)) {
    // Meta's message ids contain the sender's number, so only the end is logged.
    console.warn(`[webhook] Duplicate delivery of message ...${rawMessage.id.slice(-8)} skipped`);
    return;
  }

  const message = sanitizeInboundMessage(rawMessage);
  const contactName = sanitizeContactName(senderName);
  const phoneSuffix = message.from.slice(-4);

  // Rate-limit gate FIRST — before any DB read or downstream handler — so
  // authorized, unauthorized, and group traffic are all bounded.
  const rateCheck = checkRateLimit(message.from);
  if (!rateCheck.allowed) {
    const secs = Math.ceil((rateCheck.retryAfterMs ?? 60000) / 1000);
    console.warn(`[webhook] Rate limited phone=...${phoneSuffix}, retry in ${secs}s`);
    if (rateCheck.shouldSendReply) {
      await sendMessage(message.from, {
        type: 'text',
        text: { body: `Vous envoyez trop de messages. Veuillez patienter ${secs} secondes avant de réessayer.` },
      });
    }
    return;
  }

  const groupId = detectGroupId(message);
  if (groupId) {
    await handleGroupMessage(message, contactName, groupId);
    return;
  }

  if (!(await mayUseDatabase(message.from))) {
    console.warn(`[webhook] Unauthorized phone=...${phoneSuffix} is over the daily limit`);
    if (checkRateLimit(`limit-notice:${message.from}`, 1).allowed) {
      await sendMessage(message.from, { type: 'text', text: { body: DAILY_LIMIT_NOTICE } });
    }
    return;
  }

  if (!(await isPhoneAuthorized(message.from))) {
    console.warn(`[webhook] Unauthorized phone=...${phoneSuffix}, routing to access request`);
    await handleUnauthorizedMessage(message.from, contactName, message);
    return;
  }

  console.warn(`[webhook] Routing message type="${message.type}" from=${phoneSuffix}`);
  await withUserLock(message.from, () => routeMessage(message.from, contactName, message));
  console.warn(`[webhook] Finished routing message type="${message.type}"`);
}

export { webhook };
