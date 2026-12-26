import Anthropic from '@anthropic-ai/sdk';
import { claudeCircuitBreaker } from '../lib/circuit-breaker.js';
import { getConfig } from '../lib/config.js';
import { CLAUDE_TIMEOUT_MS, CLAUDE_MAX_RETRIES } from '../lib/constants.js';
import { isAbortError } from '../lib/error-handler.js';

export type ImageMediaType = 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp';
export type TextContent = { type: 'text'; text: string };
export type ImageContent = {
  type: 'image';
  source: { type: 'base64'; media_type: ImageMediaType; data: string };
};
export type ContentBlock = TextContent | ImageContent;
export type MessageContent = string | ContentBlock[];

export interface ClaudeRequest {
  systemPrompt: string;
  messages: Array<{ role: 'user' | 'assistant'; content: MessageContent }>;
  maxTokens?: number;
  timeoutMs?: number;
  model?: string;
}

// Lowest thinking setting for each model that thinks by default (thinking spends
// max_tokens and adds latency). Exact family id, optionally with a date suffix; any
// other model gets no `thinking` param. Sonnet 5.5 rejects `disabled` (400), so it
// gets `between_tools` (no extended thinking, valid at its default effort).
const THINKING_OFF_BY_MODEL: Record<string, Anthropic.ThinkingConfigParam> = {
  'claude-sonnet-5-5': { type: 'between_tools' },
  'claude-sonnet-5': { type: 'disabled' },
  'claude-haiku-5-5': { type: 'disabled' },
};

function defaultThinking(model: string): Anthropic.ThinkingConfigParam | undefined {
  return THINKING_OFF_BY_MODEL[model.replace(/-\d{8}$/, '')];
}

function findText(response: Anthropic.Message): Anthropic.TextBlock | undefined {
  // By block type: a response can start with a (possibly empty) thinking block.
  return response.content.find((block): block is Anthropic.TextBlock => block.type === 'text');
}

/**
 * The model declined the request on policy grounds (HTTP 200, `stop_reason:
 * 'refusal'`). Not a breaker failure: the service is healthy, so refusals must not
 * trip the breaker for every user.
 */
export class ClaudeRefusalError extends Error {
  constructor(readonly category: string | null) {
    super(`Claude declined the request (category: ${category ?? 'unspecified'})`);
    this.name = 'ClaudeRefusalError';
  }
}

export interface ClaudeResponse {
  text: string;
  inputTokens: number;
  outputTokens: number;
}

let client: Anthropic | null = null;

function getClient(): Anthropic {
  if (!client) {
    // Retries are owned by callClaudeInternal (bounded, with backoff); SDK retries on
    // top would multiply attempts past the WhatsApp latency budget.
    client = new Anthropic({ apiKey: getConfig().CLAUDE_API_KEY, maxRetries: 0 });
  }
  return client;
}

export function resetClient(): void {
  client = null;
}

function isServerError(err: unknown): boolean {
  if (typeof err === 'object' && err !== null && 'status' in err) {
    const status = (err as Record<string, unknown>).status;
    return typeof status === 'number' && status >= 500;
  }
  return false;
}

function isRateLimitError(err: unknown): boolean {
  if (typeof err === 'object' && err !== null && 'status' in err) {
    return (err as Record<string, unknown>).status === 429;
  }
  return false;
}

function isRetryableError(err: unknown): boolean {
  // APIConnectionError: dropped/reset connections — free to retry, nothing was billed.
  return isAbortError(err) || err instanceof Anthropic.APIConnectionError || isServerError(err) || isRateLimitError(err);
}

function getBackoffMs(attempt: number): number {
  // Exponential backoff: 1s, 2s, 4s, 8s
  return 1000 * Math.pow(2, attempt - 1);
}

type Refusal = { refusalCategory: string | null };

export async function callClaude(request: ClaudeRequest): Promise<ClaudeResponse> {
  const result = await claudeCircuitBreaker.execute(() => callClaudeInternal(request));
  if ('refusalCategory' in result) throw new ClaudeRefusalError(result.refusalCategory);
  return result;
}

// Returns a refusal as a value (a breaker success) and throws on empty output (a
// breaker failure).
async function callClaudeInternal(request: ClaudeRequest): Promise<ClaudeResponse | Refusal> {
  const timeoutMs = request.timeoutMs ?? CLAUDE_TIMEOUT_MS;
  const maxAttempts = 1 + CLAUDE_MAX_RETRIES;
  const model = request.model ?? getConfig().CLAUDE_MODEL_ADVISORY;
  const thinking = defaultThinking(model);

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await getClient().messages.create(
        {
          model,
          max_tokens: request.maxTokens ?? 1024,
          system: request.systemPrompt,
          messages: request.messages,
          ...(thinking ? { thinking } : {}),
        },
        { signal: controller.signal },
      );

      if (response.stop_reason === 'refusal') {
        return { refusalCategory: response.stop_details?.category ?? null };
      }
      const textBlock = findText(response);
      if (!textBlock) throw new Error('Claude returned no text content');
      return {
        text: textBlock.text,
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
      };
    } catch (err) {
      if (isRetryableError(err) && attempt < maxAttempts) {
        const backoff = getBackoffMs(attempt);
        const reason = isAbortError(err)
          ? 'timed out'
          : err instanceof Anthropic.APIConnectionError
            ? 'connection error'
            : isRateLimitError(err)
              ? 'rate limited (429)'
              : 'server error (5xx)';
        console.warn(`[claude] Attempt ${attempt} ${reason}, retrying in ${backoff}ms...`);
        await new Promise((resolve) => setTimeout(resolve, backoff));
        continue;
      }
      throw err;
    } finally {
      clearTimeout(timeout);
    }
  }

  // Unreachable, but TypeScript needs it
  throw new Error('Claude request failed after all retries');
}
