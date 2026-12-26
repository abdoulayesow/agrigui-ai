import crypto from 'node:crypto';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { resetConfigCache } from '../../src/lib/config.js';
import { resetSeenMessageIds } from '../../src/lib/inbound-message.js';

// Mock conversation service — routeMessage is now the entry point
vi.mock('../../src/services/conversation.js', () => ({
  routeMessage: vi.fn(),
}));

vi.mock('../../src/services/access-request.js', () => ({
  handleUnauthorizedMessage: vi.fn(),
}));

vi.mock('../../src/services/authorization.js', () => ({
  isPhoneAuthorized: vi.fn(),
  mayUseDatabase: vi.fn(),
}));

vi.mock('../../src/services/whatsapp.js', () => ({
  sendMessage: vi.fn(),
}));

vi.mock('../../src/services/group-chat.js', async (importOriginal) => {
  const actual = await importOriginal() as Record<string, unknown>;
  return {
    ...actual,
    handleGroupMessage: vi.fn(),
  };
});

import { handleUnauthorizedMessage } from '../../src/services/access-request.js';
import { routeMessage } from '../../src/services/conversation.js';
import { isPhoneAuthorized, mayUseDatabase } from '../../src/services/authorization.js';
import { sendMessage } from '../../src/services/whatsapp.js';
import { handleGroupMessage } from '../../src/services/group-chat.js';
import { app } from '../../src/index.js';

const mockRouteMessage = vi.mocked(routeMessage);
const mockIsPhoneAuthorized = vi.mocked(isPhoneAuthorized);
const mockMayUseDatabase = vi.mocked(mayUseDatabase);
const mockSendMessage = vi.mocked(sendMessage);
const mockHandleGroupMessage = vi.mocked(handleGroupMessage);
const mockHandleUnauthorizedMessage = vi.mocked(handleUnauthorizedMessage);

const TEST_ENV = {
  DATABASE_URL: 'postgresql://localhost/test',
  WHATSAPP_TOKEN: 'test_wa_token',
  WHATSAPP_VERIFY_TOKEN: 'my_verify_token',
  WHATSAPP_PHONE_NUMBER_ID: '999888777',
  WHATSAPP_APP_SECRET: 'test_app_secret',
  CLAUDE_API_KEY: 'sk-ant-test',
  ADMIN_API_KEY: 'admin_key',
};

function signPayload(body: string): string {
  return 'sha256=' + crypto.createHmac('sha256', 'test_app_secret').update(body).digest('hex');
}

describe('webhook routes', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetConfigCache();
    resetSeenMessageIds();
    process.env = { ...originalEnv, ...TEST_ENV };
    mockRouteMessage.mockReset();
    mockRouteMessage.mockResolvedValue(undefined);
    mockIsPhoneAuthorized.mockReset();
    mockIsPhoneAuthorized.mockResolvedValue(true);
    mockMayUseDatabase.mockReset();
    mockMayUseDatabase.mockResolvedValue(true);
    mockSendMessage.mockReset();
    mockSendMessage.mockResolvedValue(undefined);
    mockHandleGroupMessage.mockReset();
    mockHandleGroupMessage.mockResolvedValue(undefined);
    mockHandleUnauthorizedMessage.mockReset();
    mockHandleUnauthorizedMessage.mockResolvedValue(undefined);
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    resetConfigCache();
  });

  describe('GET /webhook — verification', () => {
    it('returns challenge on valid verification', async () => {
      const params = new URLSearchParams({
        'hub.mode': 'subscribe',
        'hub.verify_token': 'my_verify_token',
        'hub.challenge': 'challenge_abc123',
      });

      const res = await app.request(`/webhook?${params}`);
      expect(res.status).toBe(200);
      expect(await res.text()).toBe('challenge_abc123');
    });

    it('returns 403 on wrong token', async () => {
      const params = new URLSearchParams({
        'hub.mode': 'subscribe',
        'hub.verify_token': 'wrong_token',
        'hub.challenge': 'challenge_abc123',
      });

      const res = await app.request(`/webhook?${params}`);
      expect(res.status).toBe(403);
    });

    it('returns 403 on missing params', async () => {
      const res = await app.request('/webhook');
      expect(res.status).toBe(403);
    });

    it('returns 403 on wrong mode', async () => {
      const params = new URLSearchParams({
        'hub.mode': 'unsubscribe',
        'hub.verify_token': 'my_verify_token',
        'hub.challenge': 'challenge_abc123',
      });

      const res = await app.request(`/webhook?${params}`);
      expect(res.status).toBe(403);
    });
  });

  describe('POST /webhook — HMAC signature validation', () => {
    it('returns 403 when signature header is missing', async () => {
      const body = JSON.stringify({ object: 'whatsapp_business_account', entry: [] });
      const res = await app.request('/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      });

      expect(res.status).toBe(403);
    });

    it('returns 403 when signature is invalid', async () => {
      const body = JSON.stringify({ object: 'whatsapp_business_account', entry: [] });
      const res = await app.request('/webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-hub-signature-256': 'sha256=invalid_signature_value',
        },
        body,
      });

      expect(res.status).toBe(403);
    });

    it('passes through with valid signature', async () => {
      const body = JSON.stringify({ object: 'whatsapp_business_account', entry: [] });
      const res = await app.request('/webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-hub-signature-256': signPayload(body),
        },
        body,
      });

      expect(res.status).toBe(200);
    });
  });

  describe('POST /webhook — receive messages', () => {
    it('returns 200 and calls routeMessage with correct args', async () => {
      const payload = {
        object: 'whatsapp_business_account',
        entry: [
          {
            id: '123',
            changes: [
              {
                value: {
                  messaging_product: 'whatsapp',
                  metadata: {
                    display_phone_number: '221770000000',
                    phone_number_id: '999888777',
                  },
                  contacts: [
                    { profile: { name: 'Moussa' }, wa_id: '221771234567' },
                  ],
                  messages: [
                    {
                      from: '221771234567',
                      id: 'wamid.abc123',
                      timestamp: '1700000000',
                      type: 'text',
                      text: { body: 'Bonjour' },
                    },
                  ],
                },
                field: 'messages',
              },
            ],
          },
        ],
      };

      const body = JSON.stringify(payload);
      const res = await app.request('/webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-hub-signature-256': signPayload(body),
        },
        body,
      });

      expect(res.status).toBe(200);
      const resBody = await res.json();
      expect(resBody.status).toBe('ok');

      // Wait for async processMessages
      await vi.waitFor(() => {
        expect(mockRouteMessage).toHaveBeenCalledOnce();
      });

      expect(mockRouteMessage).toHaveBeenCalledWith(
        '221771234567',
        'Moussa',
        expect.objectContaining({
          from: '221771234567',
          type: 'text',
          text: { body: 'Bonjour' },
        }),
      );
    });

    it('passes undefined displayName when no matching contact', async () => {
      const payload = {
        object: 'whatsapp_business_account',
        entry: [
          {
            id: '123',
            changes: [
              {
                value: {
                  messaging_product: 'whatsapp',
                  metadata: {
                    display_phone_number: '221770000000',
                    phone_number_id: '999888777',
                  },
                  contacts: [
                    { profile: { name: 'Fatou' }, wa_id: '221779999999' },
                  ],
                  messages: [
                    {
                      from: '221771234567',
                      id: 'wamid.abc123',
                      timestamp: '1700000000',
                      type: 'text',
                      text: { body: 'Test' },
                    },
                  ],
                },
                field: 'messages',
              },
            ],
          },
        ],
      };

      const body = JSON.stringify(payload);
      await app.request('/webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-hub-signature-256': signPayload(body),
        },
        body,
      });

      await vi.waitFor(() => {
        expect(mockRouteMessage).toHaveBeenCalledOnce();
      });

      expect(mockRouteMessage).toHaveBeenCalledWith(
        '221771234567',
        undefined,
        expect.anything(),
      );
    });

    it('returns 200 for status update (no messages)', async () => {
      const payload = {
        object: 'whatsapp_business_account',
        entry: [
          {
            id: '123',
            changes: [
              {
                value: {
                  messaging_product: 'whatsapp',
                  metadata: {
                    display_phone_number: '221770000000',
                    phone_number_id: '999888777',
                  },
                  statuses: [
                    {
                      id: 'wamid.abc123',
                      status: 'delivered',
                      timestamp: '1700000000',
                      recipient_id: '221771234567',
                    },
                  ],
                },
                field: 'messages',
              },
            ],
          },
        ],
      };

      const body = JSON.stringify(payload);
      const res = await app.request('/webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-hub-signature-256': signPayload(body),
        },
        body,
      });

      expect(res.status).toBe(200);
      expect(mockRouteMessage).not.toHaveBeenCalled();
    });

    it('returns 200 for invalid payload', async () => {
      const body = JSON.stringify({ object: 'page', entry: [] });
      const res = await app.request('/webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-hub-signature-256': signPayload(body),
        },
        body,
      });

      expect(res.status).toBe(200);
      const resBody = await res.json();
      expect(resBody.status).toBe('ok');
    });

    it('returns 200 for malformed body', async () => {
      const body = JSON.stringify({ random: 'data' });
      const res = await app.request('/webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-hub-signature-256': signPayload(body),
        },
        body,
      });

      expect(res.status).toBe(200);
      const resBody = await res.json();
      expect(resBody.status).toBe('ok');
    });

    it('routes group message to handleGroupMessage, not routeMessage', async () => {
      const payload = {
        object: 'whatsapp_business_account',
        entry: [
          {
            id: '123',
            changes: [
              {
                value: {
                  messaging_product: 'whatsapp',
                  metadata: {
                    display_phone_number: '221770000000',
                    phone_number_id: '999888777',
                  },
                  contacts: [
                    { profile: { name: 'Moussa' }, wa_id: '221771234567' },
                  ],
                  messages: [
                    {
                      from: '221771234567',
                      id: 'wamid.grp123',
                      timestamp: '1700000000',
                      type: 'text',
                      text: { body: 'Salut agrigui' },
                      group_id: 'grp_456',
                    },
                  ],
                },
                field: 'messages',
              },
            ],
          },
        ],
      };

      const body = JSON.stringify(payload);
      const res = await app.request('/webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-hub-signature-256': signPayload(body),
        },
        body,
      });

      expect(res.status).toBe(200);

      await vi.waitFor(() => {
        expect(mockHandleGroupMessage).toHaveBeenCalledOnce();
      });

      expect(mockHandleGroupMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          from: '221771234567',
          group_id: 'grp_456',
        }),
        'Moussa',
        'grp_456',
      );
      expect(mockRouteMessage).not.toHaveBeenCalled();
    });

    it('detects group via context.group_id when top-level group_id is absent', async () => {
      const payload = {
        object: 'whatsapp_business_account',
        entry: [
          {
            id: '123',
            changes: [
              {
                value: {
                  messaging_product: 'whatsapp',
                  metadata: {
                    display_phone_number: '221770000000',
                    phone_number_id: '999888777',
                  },
                  contacts: [
                    { profile: { name: 'Ibrahima' }, wa_id: '221771234567' },
                  ],
                  messages: [
                    {
                      from: '221771234567',
                      id: 'wamid.ctx_grp',
                      timestamp: '1700000000',
                      type: 'text',
                      text: { body: 'Salut agrigui' },
                      context: { group_id: 'grp_789' },
                    },
                  ],
                },
                field: 'messages',
              },
            ],
          },
        ],
      };

      const body = JSON.stringify(payload);
      const res = await app.request('/webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-hub-signature-256': signPayload(body),
        },
        body,
      });

      expect(res.status).toBe(200);

      await vi.waitFor(() => {
        expect(mockHandleGroupMessage).toHaveBeenCalledOnce();
      });

      expect(mockHandleGroupMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          from: '221771234567',
          context: { group_id: 'grp_789' },
        }),
        'Ibrahima',
        'grp_789',
      );
      expect(mockRouteMessage).not.toHaveBeenCalled();
    });

    it('routes unauthorized phone numbers to access request flow', async () => {
      mockIsPhoneAuthorized.mockResolvedValue(false);

      const payload = {
        object: 'whatsapp_business_account',
        entry: [
          {
            id: '123',
            changes: [
              {
                value: {
                  messaging_product: 'whatsapp',
                  metadata: {
                    display_phone_number: '221770000000',
                    phone_number_id: '999888777',
                  },
                  contacts: [
                    { profile: { name: 'Stranger' }, wa_id: '221779999999' },
                  ],
                  messages: [
                    {
                      from: '221779999999',
                      id: 'wamid.unauth1',
                      timestamp: '1700000000',
                      type: 'text',
                      text: { body: 'Bonjour' },
                    },
                  ],
                },
                field: 'messages',
              },
            ],
          },
        ],
      };

      const body = JSON.stringify(payload);
      const res = await app.request('/webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-hub-signature-256': signPayload(body),
        },
        body,
      });

      expect(res.status).toBe(200);

      await vi.waitFor(() => {
        expect(mockHandleUnauthorizedMessage).toHaveBeenCalledOnce();
      });

      expect(mockHandleUnauthorizedMessage).toHaveBeenCalledWith(
        '221779999999',
        'Stranger',
        expect.objectContaining({
          from: '221779999999',
          type: 'text',
          text: { body: 'Bonjour' },
        }),
      );

      expect(mockRouteMessage).not.toHaveBeenCalled();
    });
  });
  describe('POST /webhook — inbound hygiene', () => {
    const FROM = '221771234567';

    async function postMessages(messages: Array<Record<string, unknown>>, contactName = 'Moussa'): Promise<void> {
      const body = JSON.stringify({
        object: 'whatsapp_business_account',
        entry: [{
          id: '123',
          changes: [{
            field: 'messages',
            value: {
              messaging_product: 'whatsapp',
              metadata: { display_phone_number: '221770000000', phone_number_id: '999888777' },
              contacts: [{ profile: { name: contactName }, wa_id: FROM }],
              messages,
            },
          }],
        }],
      });
      const res = await app.request('/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-hub-signature-256': signPayload(body) },
        body,
      });
      expect(res.status).toBe(200);
    }

    const text = (id: string, body: string) => ({ from: FROM, id, timestamp: '1700000000', type: 'text', text: { body } });
    const routedBodies = () => mockRouteMessage.mock.calls.map((call) => call[2].text?.body);

    it('skips reactions without routing them', async () => {
      await postMessages([
        { from: FROM, id: 'wamid.react', timestamp: '1700000000', type: 'reaction', reaction: { message_id: 'wamid.x', emoji: '👍' } },
        text('wamid.after', 'Bonjour'),
      ]);

      await vi.waitFor(() => expect(mockRouteMessage).toHaveBeenCalledOnce());
      expect(routedBodies()).toEqual(['Bonjour']);
    });

    it('processes a redelivered message id only once', async () => {
      await postMessages([text('wamid.dup', 'Ma question')]);
      const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
      await postMessages([text('wamid.dup', 'Ma question'), text('wamid.next', 'Suivante')]);

      await vi.waitFor(() => expect(mockRouteMessage).toHaveBeenCalledTimes(2));
      expect(routedBodies()).toEqual(['Ma question', 'Suivante']);
      // Meta's ids contain the sender's number.
      expect(log.mock.calls.flat().join('\n')).not.toContain('wamid.dup');
      log.mockRestore();
    });

    it('still handles the other messages of a delivery when one fails', async () => {
      const log = vi.spyOn(console, 'error').mockImplementation(() => {});
      mockIsPhoneAuthorized.mockRejectedValueOnce(new Error('refused'));

      await postMessages([text('wamid.fail', 'Premier'), text('wamid.ok', 'Second')]);

      await vi.waitFor(() => expect(mockRouteMessage).toHaveBeenCalledOnce());
      expect(routedBodies()).toEqual(['Second']);
      log.mockRestore();
    });

    it('answers a number over its daily limit once, without using the database', async () => {
      mockMayUseDatabase.mockResolvedValue(false);

      await postMessages([text('wamid.over1', 'Bonjour'), text('wamid.over2', 'Allo ?')]);

      await vi.waitFor(() => expect(mockMayUseDatabase).toHaveBeenCalledTimes(2));
      expect(mockSendMessage).toHaveBeenCalledOnce();
      expect(mockSendMessage).toHaveBeenCalledWith(FROM, {
        type: 'text',
        text: { body: expect.stringContaining('Réessayez demain') },
      });
      expect(mockIsPhoneAuthorized).not.toHaveBeenCalled();
      expect(mockHandleUnauthorizedMessage).not.toHaveBeenCalled();
      expect(mockRouteMessage).not.toHaveBeenCalled();
    });

    it('sanitizes text and contact name before any handler sees them', async () => {
      await postMessages([text('wamid.dirty', 'st\u200Bop   mes\u00A0\u00A0alertes')], 'Fa\u202Etou');

      await vi.waitFor(() => expect(mockRouteMessage).toHaveBeenCalledOnce());
      expect(mockRouteMessage).toHaveBeenCalledWith(
        FROM,
        'Fatou',
        expect.objectContaining({ text: { body: 'stop mes alertes' } }),
      );
    });
  });
});
