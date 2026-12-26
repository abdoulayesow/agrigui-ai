import { BOT_NAME_VARIANTS } from './constants.js';
import type { WebhookMessage } from '../types/whatsapp.js';

export function detectGroupId(message: WebhookMessage): string | null {
  return message.group_id ?? message.context?.group_id ?? null;
}

export function isBotMentioned(text: string, botPhoneNumberId?: string): boolean {
  const lower = text.toLowerCase();

  for (const variant of BOT_NAME_VARIANTS) {
    if (lower.includes(variant)) {
      return true;
    }
  }

  if (botPhoneNumberId && lower.includes(`@${botPhoneNumberId}`)) {
    return true;
  }

  return false;
}

export function buildGroupResponse(senderName?: string): string {
  const greeting = senderName ? `Bonjour ${senderName} !` : 'Bonjour !';
  return (
    `${greeting} Je suis Agri'Gui AI, votre conseiller agricole.\n\n` +
    'Pour un conseil personnalisé adapté à votre région et vos cultures, ' +
    'écrivez-moi en message privé.\n\n' +
    '👉 Cliquez sur mon nom pour démarrer une conversation privée.'
  );
}
