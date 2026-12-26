import {
  MAX_INBOUND_SHORT_TEXT_LENGTH,
  MAX_INBOUND_TEXT_LENGTH,
  MESSAGE_DEDUP_MAX_ENTRIES,
  MESSAGE_DEDUP_TTL_MS,
} from './constants.js';
import { sanitizeUserText } from './text.js';
import type { WebhookMessage, WebhookMessageType } from '../types/whatsapp.js';

/**
 * Sanitize every user-controlled text field of an inbound message once, at the
 * webhook boundary, so all downstream handlers (routing, onboarding, access
 * requests, group chat) and storage only ever see cleaned, length-capped text.
 */
export function sanitizeInboundMessage(message: WebhookMessage): WebhookMessage {
  const short = (text: string): string => sanitizeUserText(text, MAX_INBOUND_SHORT_TEXT_LENGTH);
  const freeText = (text: string): string => sanitizeUserText(text, MAX_INBOUND_TEXT_LENGTH, { multiline: true });
  const { text, image, interactive } = message;

  const clean: WebhookMessage = { ...message };
  if (text) clean.text = { ...text, body: freeText(text.body) };
  if (image?.caption) clean.image = { ...image, caption: freeText(image.caption) };
  if (interactive) {
    clean.interactive = { ...interactive };
    const { button_reply: buttonReply, list_reply: listReply } = interactive;
    if (buttonReply) clean.interactive.button_reply = { ...buttonReply, title: short(buttonReply.title) };
    if (listReply) clean.interactive.list_reply = { ...listReply, title: short(listReply.title) };
  }
  return clean;
}

export function sanitizeContactName(name: string | undefined): string | undefined {
  return (name && sanitizeUserText(name, MAX_INBOUND_SHORT_TEXT_LENGTH)) || undefined;
}

// Message types that carry nothing to answer (a 👍 reaction, a "number changed"
// notice): dropped silently at the webhook, before any DB read or reply.
const IGNORED_MESSAGE_TYPES: ReadonlySet<WebhookMessageType> = new Set(['reaction', 'system']);

// Types the conversation router handles; everything else gets the
// "unsupported type" reply rather than a paid advisory call.
const SUPPORTED_MESSAGE_TYPES: ReadonlySet<WebhookMessageType> = new Set([
  'text', 'interactive', 'image', 'audio', 'location',
]);

export const isIgnoredMessageType = (type: WebhookMessageType): boolean => IGNORED_MESSAGE_TYPES.has(type);
export const isSupportedMessageType = (type: WebhookMessageType): boolean => SUPPORTED_MESSAGE_TYPES.has(type);

// Message ids (wamid) seen recently. Meta delivers at least once and redelivers
// the same id when an ack is slow (cold start, deploy), so each id is processed
// once. In memory is enough: a single instance, and a restart only loses the window.
const seenMessageIds = new Map<string, number>();

/** True if this message id was already accepted within the TTL; records it otherwise. */
export function isDuplicateMessage(messageId: string, now = Date.now()): boolean {
  // Insertion order is arrival order, so expired ids are always at the front.
  for (const [id, seenAt] of seenMessageIds) {
    if (now - seenAt < MESSAGE_DEDUP_TTL_MS && seenMessageIds.size <= MESSAGE_DEDUP_MAX_ENTRIES) break;
    seenMessageIds.delete(id);
  }
  if (seenMessageIds.has(messageId)) return true;

  seenMessageIds.set(messageId, now);
  return false;
}

export function resetSeenMessageIds(): void {
  seenMessageIds.clear();
}
