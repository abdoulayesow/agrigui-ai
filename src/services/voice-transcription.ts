import OpenAI, { toFile } from 'openai';
import { getConfig } from '../lib/config.js';
import { MAX_INBOUND_TEXT_LENGTH } from '../lib/constants.js';
import { sanitizeUserText } from '../lib/text.js';
import { downloadMedia } from './whatsapp.js';

const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB
// One bounded attempt so a hung request can't block the WhatsApp flow on the OpenAI
// SDK's ~10-minute default timeout. maxRetries:0 (below) keeps the worst case at
// exactly this bound — a retry would multiply it — and a voice note is
// user-resendable, so we prefer a predictable ceiling over auto-retrying blips.
const TRANSCRIBE_TIMEOUT_MS = 30_000;

let openaiClient: OpenAI | null = null;

function getOpenAIClient(): OpenAI {
  if (!openaiClient) {
    const config = getConfig();
    if (!config.OPENAI_API_KEY) {
      throw new Error('OPENAI_API_KEY is not configured — voice notes are disabled');
    }
    openaiClient = new OpenAI({ apiKey: config.OPENAI_API_KEY });
  }
  return openaiClient;
}

export function resetOpenAIClient(): void {
  openaiClient = null;
}

export async function handleVoiceNote(mediaId: string): Promise<string> {
  const audioBuffer = await downloadMedia(mediaId);

  if (audioBuffer.length > MAX_AUDIO_BYTES) {
    throw new Error(`Audio file too large (${Math.round(audioBuffer.length / 1024 / 1024)}MB). Maximum is 10MB.`);
  }

  const file = await toFile(audioBuffer, 'voice.ogg', { type: 'audio/ogg' });

  const client = getOpenAIClient();
  const transcription = await client.audio.transcriptions.create(
    {
      model: getConfig().OPENAI_TRANSCRIBE_MODEL,
      language: 'fr',
      file,
    },
    { timeout: TRANSCRIBE_TIMEOUT_MS, maxRetries: 0 },
  );

  if (!transcription.text || transcription.text.trim().length === 0) {
    throw new Error('Voice note transcription returned empty text');
  }

  // Length only: a transcript is the farmer's own words, which stay out of the logs.
  console.warn(`[voice] Transcribed ${transcription.text.length} chars`);
  // A transcript is user free text: sanitize it like typed text before it is routed or stored.
  return sanitizeUserText(transcription.text, MAX_INBOUND_TEXT_LENGTH, { multiline: true });
}
