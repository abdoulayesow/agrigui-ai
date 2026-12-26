import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@anthropic-ai/sdk', () => {
  const createMock = vi.fn();
  class APIConnectionError extends Error {}
  return {
    default: Object.assign(
      vi.fn().mockImplementation(() => ({ messages: { create: createMock } })),
      { APIConnectionError },
    ),
    __createMock: createMock,
  };
});

vi.mock('../../src/lib/config.js', () => ({
  getConfig: vi.fn().mockReturnValue({
    CLAUDE_API_KEY: 'test-api-key',
    CLAUDE_MODEL_ADVISORY: 'claude-haiku-4-5-20251001',
  }),
}));

import Anthropic from '@anthropic-ai/sdk';
import { callClaude, resetClient, ClaudeRefusalError } from '../../src/services/claude.js';
import { claudeCircuitBreaker } from '../../src/lib/circuit-breaker.js';
import { CIRCUIT_BREAKER_FAILURE_THRESHOLD } from '../../src/lib/constants.js';

// Access the shared create mock
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const createMock = (await import('@anthropic-ai/sdk') as any).__createMock as ReturnType<typeof vi.fn>;

const textResponse = (text: string) => ({
  content: [{ type: 'text', text }],
  usage: { input_tokens: 5, output_tokens: 5 },
});
const refusalResponse = (category: string) => ({
  stop_reason: 'refusal',
  stop_details: { type: 'refusal', category, explanation: null },
  content: [],
  usage: { input_tokens: 5, output_tokens: 0 },
});

describe('claude service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetClient();
    claudeCircuitBreaker.reset();
  });

  it('passes model, max_tokens, system prompt, and messages to API', async () => {
    createMock.mockResolvedValueOnce({
      content: [{ type: 'text', text: 'Response' }],
      usage: { input_tokens: 10, output_tokens: 20 },
    });

    await callClaude({
      systemPrompt: 'You are a helper.',
      messages: [{ role: 'user', content: 'Hello' }],
    });

    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 1024,
        system: 'You are a helper.',
        messages: [{ role: 'user', content: 'Hello' }],
      }),
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it.each([
    ['claude-sonnet-5-5', { type: 'between_tools' }], // rejects `disabled` with a 400
    ['claude-sonnet-5', { type: 'disabled' }],
    ['claude-sonnet-5-20260115', { type: 'disabled' }], // dated snapshot → its family
    ['claude-haiku-5-5', { type: 'disabled' }],
    ['claude-sonnet-5-6', undefined], // unknown future model: omit, never guess
    ['claude-opus-5-5', undefined], // thinking always on, rejects `disabled`
    ['claude-haiku-4-5-20251001', undefined], // doesn't think by default
  ])('sends the lowest thinking setting for %s', async (model, expected) => {
    createMock.mockResolvedValueOnce(textResponse('ok'));

    await callClaude({ model, systemPrompt: 'sys', messages: [{ role: 'user', content: 'hi' }] });

    expect(createMock.mock.calls[0][0].thinking).toEqual(expected);
  });

  it('reads the text block when a thinking block comes first', async () => {
    createMock.mockResolvedValueOnce({
      content: [{ type: 'thinking', thinking: '', signature: 'sig' }, { type: 'text', text: 'Réponse' }],
      usage: { input_tokens: 5, output_tokens: 5 },
    });

    const result = await callClaude({ systemPrompt: 'sys', messages: [{ role: 'user', content: 'hi' }] });

    expect(result.text).toBe('Réponse');
  });

  it('throws ClaudeRefusalError with the category on a policy refusal, without retrying', async () => {
    createMock.mockResolvedValueOnce(refusalResponse('general_harms'));

    const call = callClaude({ systemPrompt: 'sys', messages: [{ role: 'user', content: 'hi' }] });

    await expect(call).rejects.toBeInstanceOf(ClaudeRefusalError);
    await expect(call).rejects.toMatchObject({ category: 'general_harms' });
    expect(createMock).toHaveBeenCalledTimes(1);
  });

  it('does not trip the circuit breaker on repeated refusals', async () => {
    for (let i = 0; i < CIRCUIT_BREAKER_FAILURE_THRESHOLD + 1; i++) {
      createMock.mockResolvedValueOnce(refusalResponse('bio'));
      await expect(
        callClaude({ systemPrompt: 'sys', messages: [{ role: 'user', content: 'hi' }] }),
      ).rejects.toBeInstanceOf(ClaudeRefusalError);
    }

    expect(claudeCircuitBreaker.getState()).toBe('CLOSED');
  });

  it('throws on empty (no-text) responses and counts them as circuit-breaker failures', async () => {
    for (let i = 0; i < CIRCUIT_BREAKER_FAILURE_THRESHOLD; i++) {
      createMock.mockResolvedValueOnce({ content: [], usage: { input_tokens: 5, output_tokens: 0 } });
      await expect(
        callClaude({ systemPrompt: 'sys', messages: [{ role: 'user', content: 'hi' }] }),
      ).rejects.toThrow('Claude returned no text content');
    }

    expect(claudeCircuitBreaker.getState()).toBe('OPEN');
  });

  it('extracts text and token counts from response', async () => {
    createMock.mockResolvedValueOnce({
      content: [{ type: 'text', text: 'Bonjour, comment puis-je vous aider ?' }],
      usage: { input_tokens: 50, output_tokens: 30 },
    });

    const result = await callClaude({
      systemPrompt: 'System',
      messages: [{ role: 'user', content: 'Bonjour' }],
    });

    expect(result.text).toBe('Bonjour, comment puis-je vous aider ?');
    expect(result.inputTokens).toBe(50);
    expect(result.outputTokens).toBe(30);
  });

  it('forwards custom maxTokens', async () => {
    createMock.mockResolvedValueOnce({
      content: [{ type: 'text', text: 'Short' }],
      usage: { input_tokens: 5, output_tokens: 2 },
    });

    await callClaude({
      systemPrompt: 'System',
      messages: [{ role: 'user', content: 'Test' }],
      maxTokens: 512,
    });

    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({ max_tokens: 512 }),
      expect.anything(),
    );
  });

  it('retries once on AbortError then succeeds', async () => {
    const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const abortError = new Error('The operation was aborted');
    abortError.name = 'AbortError';
    createMock
      .mockRejectedValueOnce(abortError)
      .mockResolvedValueOnce({
        content: [{ type: 'text', text: 'Retry success' }],
        usage: { input_tokens: 10, output_tokens: 5 },
      });

    const result = await callClaude({
      systemPrompt: 'System',
      messages: [{ role: 'user', content: 'Test' }],
    });

    expect(result.text).toBe('Retry success');
    expect(createMock).toHaveBeenCalledTimes(2);
    expect(consoleSpy).toHaveBeenCalledWith(
      expect.stringContaining('Attempt 1 timed out'),
    );
    consoleSpy.mockRestore();
  });

  it('throws AbortError after exhausting retries', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const abortError = new Error('The operation was aborted');
    abortError.name = 'AbortError';
    createMock
      .mockRejectedValueOnce(abortError)
      .mockRejectedValueOnce(abortError);

    await expect(
      callClaude({
        systemPrompt: 'System',
        messages: [{ role: 'user', content: 'Test' }],
      }),
    ).rejects.toThrow('The operation was aborted');

    expect(createMock).toHaveBeenCalledTimes(2);
  });

  it('retries on 429 rate limit then throws after exhausting retries', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const rateLimitError = new Error('Rate limit exceeded');
    (rateLimitError as Record<string, unknown>).status = 429;
    createMock
      .mockRejectedValueOnce(rateLimitError)
      .mockRejectedValueOnce(rateLimitError);

    await expect(
      callClaude({
        systemPrompt: 'System',
        messages: [{ role: 'user', content: 'Test' }],
      }),
    ).rejects.toThrow('Rate limit exceeded');

    expect(createMock).toHaveBeenCalledTimes(2);
  });

  it('retries on 5xx server error then succeeds', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const serverError = new Error('Internal Server Error');
    (serverError as Record<string, unknown>).status = 500;
    createMock
      .mockRejectedValueOnce(serverError)
      .mockResolvedValueOnce({
        content: [{ type: 'text', text: 'OK after retry' }],
        usage: { input_tokens: 10, output_tokens: 5 },
      });

    const result = await callClaude({
      systemPrompt: 'System',
      messages: [{ role: 'user', content: 'Test' }],
    });

    expect(result.text).toBe('OK after retry');
    expect(createMock).toHaveBeenCalledTimes(2);
  });

  it('retries on a dropped connection (SDK retries are off) then succeeds', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    createMock
      .mockRejectedValueOnce(new Anthropic.APIConnectionError('Connection error.'))
      .mockResolvedValueOnce(textResponse('OK after reconnect'));

    const result = await callClaude({ systemPrompt: 'System', messages: [{ role: 'user', content: 'Test' }] });

    expect(result.text).toBe('OK after reconnect');
    expect(createMock).toHaveBeenCalledTimes(2);
  });

  it('passes vision content blocks (array with image + text) to API', async () => {
    createMock.mockResolvedValueOnce({
      content: [{ type: 'text', text: 'Maladie détectée' }],
      usage: { input_tokens: 500, output_tokens: 100 },
    });

    const visionContent = [
      {
        type: 'image' as const,
        source: {
          type: 'base64' as const,
          media_type: 'image/jpeg',
          data: 'dGVzdA==',
        },
      },
      { type: 'text' as const, text: 'Quelle maladie ?' },
    ];

    await callClaude({
      systemPrompt: 'Expert phytosanitaire',
      messages: [{ role: 'user', content: visionContent }],
    });

    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        messages: [{ role: 'user', content: visionContent }],
      }),
      expect.anything(),
    );
  });

  it('uses custom timeoutMs when provided', async () => {
    createMock.mockResolvedValueOnce({
      content: [{ type: 'text', text: 'OK' }],
      usage: { input_tokens: 10, output_tokens: 5 },
    });

    await callClaude({
      systemPrompt: 'System',
      messages: [{ role: 'user', content: 'Test' }],
      timeoutMs: 15000,
    });

    // Verify it was called (timeout is internal, but at least it doesn't error)
    expect(createMock).toHaveBeenCalledOnce();
  });

  it('lazily initializes the Anthropic client with SDK retries off (callClaude owns retries)', async () => {
    createMock.mockResolvedValueOnce({
      content: [{ type: 'text', text: 'A' }],
      usage: { input_tokens: 1, output_tokens: 1 },
    });

    await callClaude({
      systemPrompt: 'System',
      messages: [{ role: 'user', content: 'Test' }],
    });

    expect(Anthropic).toHaveBeenCalledWith({ apiKey: 'test-api-key', maxRetries: 0 });
  });

  it('uses model override when provided', async () => {
    createMock.mockResolvedValueOnce({
      content: [{ type: 'text', text: 'Sonnet response' }],
      usage: { input_tokens: 10, output_tokens: 5 },
    });

    await callClaude({
      systemPrompt: 'System',
      messages: [{ role: 'user', content: 'Test' }],
      model: 'claude-sonnet-4-5-20241022',
    });

    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'claude-sonnet-4-5-20241022',
      }),
      expect.anything(),
    );
  });

  it('uses config default model when no override', async () => {
    createMock.mockResolvedValueOnce({
      content: [{ type: 'text', text: 'Response' }],
      usage: { input_tokens: 10, output_tokens: 5 },
    });

    await callClaude({
      systemPrompt: 'System',
      messages: [{ role: 'user', content: 'Test' }],
    });

    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'claude-haiku-4-5-20251001',
      }),
      expect.anything(),
    );
  });
});
