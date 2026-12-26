import { describe, it, expect, beforeEach } from 'vitest';
import { MESSAGE_DEDUP_MAX_ENTRIES, MESSAGE_DEDUP_TTL_MS } from '../../src/lib/constants.js';
import {
  isDuplicateMessage,
  isIgnoredMessageType,
  isSupportedMessageType,
  resetSeenMessageIds,
  sanitizeContactName,
  sanitizeInboundMessage,
} from '../../src/lib/inbound-message.js';
import type { WebhookMessage } from '../../src/types/whatsapp.js';

const base = { from: '221771234567', id: 'wamid.1', timestamp: '1700000000' };

describe('sanitizeInboundMessage', () => {
  it('cleans text body, image caption and interactive titles, keeping ids', () => {
    const cleaned = sanitizeInboundMessage({
      ...base,
      type: 'interactive',
      text: { body: 'mes\u200B   tomates\nà Thiès' },
      image: { id: 'img1', mime_type: 'image/jpeg', sha256: 'x', caption: 'feuilles\u202E  jaunes' },
      interactive: {
        type: 'button_reply',
        button_reply: { id: 'feedback_oui', title: 'Oui\u0007' },
        list_reply: { id: 'ar_region_Kaolack', title: '  Kao\nlack  ' },
      },
    } as WebhookMessage);

    expect(cleaned.text?.body).toBe('mes tomates\nà Thiès'); // free text keeps line breaks
    expect(cleaned.image).toMatchObject({ id: 'img1', caption: 'feuilles jaunes' });
    expect(cleaned.interactive?.button_reply).toEqual({ id: 'feedback_oui', title: 'Oui' });
    expect(cleaned.interactive?.list_reply).toEqual({ id: 'ar_region_Kaolack', title: 'Kao lack' }); // titles: one line
  });

  it('leaves messages without free text unchanged', () => {
    const audio = { ...base, type: 'audio', audio: { id: 'a1', mime_type: 'audio/ogg' } } as WebhookMessage;
    expect(sanitizeInboundMessage(audio)).toEqual(audio);
  });
});

describe('sanitizeContactName', () => {
  it('cleans the name and maps empty results to undefined', () => {
    expect(sanitizeContactName('Fa\u202Etou ')).toBe('Fatou');
    expect(sanitizeContactName('\u200B')).toBeUndefined();
    expect(sanitizeContactName(undefined)).toBeUndefined();
  });
});

describe('isDuplicateMessage', () => {
  beforeEach(() => resetSeenMessageIds());

  it('flags a repeat within the TTL and accepts it again after', () => {
    expect(isDuplicateMessage('wamid.a', 0)).toBe(false);
    expect(isDuplicateMessage('wamid.a', MESSAGE_DEDUP_TTL_MS - 1)).toBe(true);
    expect(isDuplicateMessage('wamid.a', MESSAGE_DEDUP_TTL_MS + 1)).toBe(false);
  });

  it('drops expired ids so the cache only holds the TTL window', () => {
    isDuplicateMessage('wamid.old', 0);
    isDuplicateMessage('wamid.new', MESSAGE_DEDUP_TTL_MS + 1); // evicts wamid.old on the way in

    expect(isDuplicateMessage('wamid.old', MESSAGE_DEDUP_TTL_MS + 2)).toBe(false);
    expect(isDuplicateMessage('wamid.new', MESSAGE_DEDUP_TTL_MS + 2)).toBe(true);
  });

  it('evicts the oldest id beyond the size cap', () => {
    for (let i = 0; i <= MESSAGE_DEDUP_MAX_ENTRIES; i++) isDuplicateMessage(`wamid.${i}`, 0);

    expect(isDuplicateMessage(`wamid.${MESSAGE_DEDUP_MAX_ENTRIES}`, 0)).toBe(true);
    expect(isDuplicateMessage('wamid.0', 0)).toBe(false); // evicted
  });
});

describe('message type classification', () => {
  it('ignores reactions and system notices; supports only what the router handles', () => {
    expect(isIgnoredMessageType('reaction')).toBe(true);
    expect(isIgnoredMessageType('system')).toBe(true);
    expect(isIgnoredMessageType('text')).toBe(false);
    expect(['text', 'interactive', 'image', 'audio', 'location'].every((t) => isSupportedMessageType(t as never))).toBe(true);
    expect(isSupportedMessageType('sticker')).toBe(false);
  });
});
