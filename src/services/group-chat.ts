import { detectGroupId, isBotMentioned, buildGroupResponse } from '../lib/group-chat.js';
import { sendMessage } from './whatsapp.js';
import type { WebhookMessage } from '../types/whatsapp.js';

export async function handleGroupMessage(
  message: WebhookMessage,
  senderName: string | undefined,
  groupId: string,
): Promise<void> {
  if (message.type !== 'text' || !message.text?.body) {
    console.warn(`[group] Ignoring non-text message type="${message.type}" in group=${groupId}`);
    return;
  }

  if (!isBotMentioned(message.text.body)) {
    return;
  }

  console.warn(`[group] Bot mentioned in group=${groupId} by=${message.from.slice(-4)}`);
  const response = buildGroupResponse(senderName);
  await sendMessage(message.from, { type: 'text', text: { body: response } });
}

export { detectGroupId };
