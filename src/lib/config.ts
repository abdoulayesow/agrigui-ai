import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  WHATSAPP_TOKEN: z.string().min(1),
  WHATSAPP_VERIFY_TOKEN: z.string().min(1),
  WHATSAPP_PHONE_NUMBER_ID: z.string().min(1),
  WHATSAPP_APP_SECRET: z.string().min(1),
  CLAUDE_API_KEY: z.string().min(1),
  OPENAI_API_KEY: z.string().min(1).optional(),
  // Voice-note transcription model (OpenAI). gpt-4o-mini-transcribe is newer,
  // cheaper, and more accurate on accented/noisy French than whisper-1.
  OPENAI_TRANSCRIBE_MODEL: z.string().min(1).default('gpt-4o-mini-transcribe'),
  PORT: z.coerce.number().default(3000),
  ADMIN_API_KEY: z.string().min(1),
  ADMIN_PHONE: z.string().min(1).optional(),
  CLAUDE_MODEL_IDENTIFY: z.string().regex(/^claude-/, 'Must be a Claude model').default('claude-sonnet-5-5'),
  CLAUDE_MODEL_DIAGNOSE: z.string().regex(/^claude-/, 'Must be a Claude model').default('claude-sonnet-5-5'),
  CLAUDE_MODEL_ADVISORY: z.string().regex(/^claude-/, 'Must be a Claude model').default('claude-sonnet-5-5'),
  PUBLIC_APP_URL: z.string().url().default('https://agrigui.improve-so.app'),
});

export type Config = z.infer<typeof envSchema>;

let cachedConfig: Config | null = null;

export function getConfig(): Config {
  if (cachedConfig) return cachedConfig;

  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const missing = result.error.issues
      .map((i) => i.path.join('.'))
      .join(', ');
    throw new Error(`Missing or invalid environment variables: ${missing}`);
  }

  cachedConfig = result.data;
  return cachedConfig;
}

export function resetConfigCache(): void {
  cachedConfig = null;
}
