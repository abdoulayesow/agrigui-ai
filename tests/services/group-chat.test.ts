import { describe, it, expect, vi, beforeEach } from 'vitest';
import { handleGroupMessage } from '../../src/services/group-chat.js';
import type { WebhookMessage } from '../../src/types/whatsapp.js';

vi.mock('../../src/services/whatsapp.js', () => ({
  sendMessage: vi.fn().mockResolvedValue(undefined),
}));

import { sendMessage } from '../../src/services/whatsapp.js';

function makeTextMessage(body: string, overrides: Partial<WebhookMessage> = {}): WebhookMessage {
  return {
    from: '221770001234',
    id: 'msg_123',
    timestamp: '1710000000',
    type: 'text',
    text: { body },
    ...overrides,
  };
}

describe('handleGroupMessage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sends response when bot is mentioned', async () => {
    const msg = makeTextMessage('Salut agrigui, comment traiter les tomates?');
    await handleGroupMessage(msg, 'Moussa', 'grp_123');

    expect(sendMessage).toHaveBeenCalledOnce();
    expect(sendMessage).toHaveBeenCalledWith('221770001234', {
      type: 'text',
      text: { body: expect.stringContaining('Bonjour Moussa') },
    });
  });

  it('ignores text messages without bot mention', async () => {
    const msg = makeTextMessage('Quelqu\'un a des graines de mil?');
    await handleGroupMessage(msg, 'Fatou', 'grp_123');

    expect(sendMessage).not.toHaveBeenCalled();
  });

  it('ignores non-text messages', async () => {
    const msg: WebhookMessage = {
      from: '221770001234',
      id: 'msg_456',
      timestamp: '1710000000',
      type: 'image',
      image: { id: 'img_1', mime_type: 'image/jpeg', sha256: 'abc' },
    };
    await handleGroupMessage(msg, 'Ibrahima', 'grp_123');

    expect(sendMessage).not.toHaveBeenCalled();
  });

  it('response includes private chat CTA', async () => {
    const msg = makeTextMessage('agri gui aide moi');
    await handleGroupMessage(msg, undefined, 'grp_123');

    expect(sendMessage).toHaveBeenCalledWith('221770001234', {
      type: 'text',
      text: { body: expect.stringContaining('message privé') },
    });
  });
});
