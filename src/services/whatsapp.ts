import { getConfig } from '../lib/config.js';
import { WHATSAPP_MAX_RETRIES } from '../lib/constants.js';
import { redactPhoneNumber } from '../lib/format.js';
import { withRetry } from '../lib/retry.js';
import type { SendMessagePayload } from '../types/whatsapp.js';

const GRAPH_API_BASE = 'https://graph.facebook.com/v21.0';

const META_CDN_DOMAINS = [
  'lookaside.fbsbx.com',
  'scontent.whatsapp.net',
  'media.fna.whatsapp.net',
  'media.fcdn.whatsapp.net',
  'mmg.whatsapp.net',
];

function isAllowedMediaUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return META_CDN_DOMAINS.some(
      (domain) => parsed.hostname === domain || parsed.hostname.endsWith('.' + domain),
    );
  } catch {
    return false;
  }
}

interface WhatsAppApiError extends Error {
  status?: number;
}

function isRetryableWhatsAppError(err: unknown): boolean {
  if (err instanceof TypeError) return true; // network errors
  if (typeof err === 'object' && err !== null && 'status' in err) {
    const status = (err as WhatsAppApiError).status;
    return status !== undefined && (status >= 500 || status === 429);
  }
  return false;
}

export async function sendMessage(
  to: string,
  message: SendMessagePayload,
): Promise<void> {
  const config = getConfig();
  const url = `${GRAPH_API_BASE}/${config.WHATSAPP_PHONE_NUMBER_ID}/messages`;

  await withRetry(
    async () => {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${config.WHATSAPP_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to,
          ...message,
        }),
      });

      if (!response.ok) {
        const body = await response.text();
        const errorMsg = `WhatsApp API error [${response.status}] for ${redactPhoneNumber(to)}: ${body}`;
        console.error(errorMsg);
        const error: WhatsAppApiError = new Error(errorMsg);
        error.status = response.status;
        throw error;
      }

      console.warn(`[whatsapp] Message sent to ${redactPhoneNumber(to)}`);
    },
    {
      maxRetries: WHATSAPP_MAX_RETRIES,
      getBackoffMs: (attempt) => 1000 * Math.pow(2, attempt - 1),
      isRetryable: isRetryableWhatsAppError,
      serviceName: 'whatsapp',
    },
  );
}

export async function downloadMedia(mediaId: string): Promise<Buffer> {
  const config = getConfig();
  const headers = { 'Authorization': `Bearer ${config.WHATSAPP_TOKEN}` };

  const metaResponse = await fetch(`${GRAPH_API_BASE}/${mediaId}`, { headers });

  if (!metaResponse.ok) {
    const body = await metaResponse.text();
    throw new Error(`Failed to get media URL [${metaResponse.status}]: ${body}`);
  }

  const meta = (await metaResponse.json()) as { url: string };

  if (!isAllowedMediaUrl(meta.url)) {
    throw new Error(`Media URL not from allowed Meta CDN domain: ${new URL(meta.url).hostname}`);
  }

  const mediaResponse = await fetch(meta.url, { headers });

  if (!mediaResponse.ok) {
    throw new Error(`Failed to download media [${mediaResponse.status}]`);
  }

  const arrayBuffer = await mediaResponse.arrayBuffer();
  return Buffer.from(arrayBuffer);
}
