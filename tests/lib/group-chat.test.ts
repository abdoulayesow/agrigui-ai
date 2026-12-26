import { describe, it, expect } from 'vitest';
import { detectGroupId, isBotMentioned, buildGroupResponse } from '../../src/lib/group-chat.js';
import type { WebhookMessage } from '../../src/types/whatsapp.js';

function makeMessage(overrides: Partial<WebhookMessage> = {}): WebhookMessage {
  return {
    from: '221770001234',
    id: 'msg_123',
    timestamp: '1710000000',
    type: 'text',
    text: { body: 'hello' },
    ...overrides,
  };
}

describe('detectGroupId', () => {
  it('returns null for individual messages', () => {
    expect(detectGroupId(makeMessage())).toBeNull();
  });

  it('detects group_id on message', () => {
    expect(detectGroupId(makeMessage({ group_id: 'grp_abc' }))).toBe('grp_abc');
  });

  it('detects group_id in context', () => {
    const msg = makeMessage({ context: { group_id: 'grp_ctx' } });
    expect(detectGroupId(msg)).toBe('grp_ctx');
  });

  it('prefers top-level group_id over context', () => {
    const msg = makeMessage({
      group_id: 'grp_top',
      context: { group_id: 'grp_ctx' },
    });
    expect(detectGroupId(msg)).toBe('grp_top');
  });
});

describe('isBotMentioned', () => {
  it('detects "agrigui" (no apostrophe)', () => {
    expect(isBotMentioned('Salut agrigui, aide-moi')).toBe(true);
  });

  it('detects "agri\'gui" (with apostrophe)', () => {
    expect(isBotMentioned('Bonjour agri\'gui')).toBe(true);
  });

  it('detects "agri gui" (with space)', () => {
    expect(isBotMentioned('Hey agri gui comment vas tu?')).toBe(true);
  });

  it('is case-insensitive', () => {
    expect(isBotMentioned('AGRIGUI aide moi')).toBe(true);
  });

  it('detects @phoneNumberId mention', () => {
    expect(isBotMentioned('Hey @12345 help', '12345')).toBe(true);
  });

  it('returns false when bot is not mentioned', () => {
    expect(isBotMentioned('Quelqu\'un peut m\'aider?')).toBe(false);
  });

  it('returns false for empty text', () => {
    expect(isBotMentioned('')).toBe(false);
  });
});

describe('buildGroupResponse', () => {
  it('includes sender name when provided', () => {
    const response = buildGroupResponse('Moussa');
    expect(response).toContain('Bonjour Moussa');
    expect(response).toContain('message privé');
  });

  it('uses generic greeting without sender name', () => {
    const response = buildGroupResponse();
    expect(response).toContain('Bonjour !');
    expect(response).toContain('message privé');
  });

  it('includes CTA to start private chat', () => {
    const response = buildGroupResponse('Fatou');
    expect(response).toContain('conversation privée');
  });
});
