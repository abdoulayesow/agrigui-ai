import { describe, it, expect, vi } from 'vitest';
import { withRetry } from '../../src/lib/retry.js';

const defaultOptions = {
  maxRetries: 2,
  getBackoffMs: () => 0,
  isRetryable: () => true,
  serviceName: 'test',
};

describe('withRetry', () => {
  it('returns result on first success', async () => {
    const fn = vi.fn().mockResolvedValue('ok');

    const result = await withRetry(fn, defaultOptions);

    expect(result).toBe('ok');
    expect(fn).toHaveBeenCalledOnce();
  });

  it('retries on retryable error then succeeds', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fn = vi.fn()
      .mockRejectedValueOnce(new Error('fail'))
      .mockResolvedValueOnce('recovered');

    const result = await withRetry(fn, defaultOptions);

    expect(result).toBe('recovered');
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('throws after exhausting all retries', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fn = vi.fn().mockRejectedValue(new Error('persistent'));

    await expect(withRetry(fn, defaultOptions)).rejects.toThrow('persistent');
    expect(fn).toHaveBeenCalledTimes(3); // 1 initial + 2 retries
  });

  it('does not retry non-retryable errors', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('bad request'));

    await expect(
      withRetry(fn, { ...defaultOptions, isRetryable: () => false }),
    ).rejects.toThrow('bad request');

    expect(fn).toHaveBeenCalledOnce();
  });

  it('applies backoff delay between retries', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const getBackoffMs = vi.fn().mockReturnValue(0);
    const fn = vi.fn()
      .mockRejectedValueOnce(new Error('fail'))
      .mockResolvedValueOnce('ok');

    await withRetry(fn, { ...defaultOptions, getBackoffMs });

    expect(getBackoffMs).toHaveBeenCalledWith(1);
  });
});
