import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { CACHE_LOAD_TIMEOUT_MS, CACHE_RETRY_DELAY_MS } from '../../src/lib/constants.js';
import { createTtlCache } from '../../src/lib/ttl-cache.js';

const TTL_MS = 1000;

describe('createTtlCache', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('loads once and reuses the value until it expires', async () => {
    const load = vi.fn().mockResolvedValueOnce('first').mockResolvedValueOnce('second');
    const cache = createTtlCache(load, TTL_MS);

    expect(await cache.get()).toBe('first');
    vi.advanceTimersByTime(TTL_MS - 1);
    expect(await cache.get()).toBe('first');
    vi.advanceTimersByTime(1);
    expect(await cache.get()).toBe('second');
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('shares one load between concurrent callers', async () => {
    const load = vi.fn().mockResolvedValue('value');
    const cache = createTtlCache(load, TTL_MS);

    await Promise.all([cache.get(), cache.get(), cache.get()]);

    expect(load).toHaveBeenCalledTimes(1);
  });

  it('waits before trying again after a failed load', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce('value');
    const cache = createTtlCache(load, TTL_MS);

    await expect(cache.get()).rejects.toThrow('down');
    await expect(cache.get()).rejects.toThrow('down');
    expect(load).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(CACHE_RETRY_DELAY_MS);
    expect(await cache.get()).toBe('value');
  });

  it('keeps serving the previous value while loads fail, then recovers', async () => {
    const load = vi
      .fn()
      .mockResolvedValueOnce('old')
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValueOnce('new');
    const cache = createTtlCache(load, TTL_MS);
    await cache.get();

    vi.advanceTimersByTime(TTL_MS);
    expect(await cache.get()).toBe('old');
    expect(await cache.get()).toBe('old');
    expect(load).toHaveBeenCalledTimes(2);

    vi.advanceTimersByTime(CACHE_RETRY_DELAY_MS);
    expect(await cache.get()).toBe('new');
  });

  it('gives up on a load that never settles', async () => {
    const load = vi.fn().mockReturnValueOnce(new Promise(() => {})).mockResolvedValueOnce('value');
    const cache = createTtlCache(load, TTL_MS);

    const stalled = expect(cache.get()).rejects.toThrow('timed out');
    await vi.advanceTimersByTimeAsync(CACHE_LOAD_TIMEOUT_MS);
    await stalled;

    vi.advanceTimersByTime(CACHE_RETRY_DELAY_MS);
    expect(await cache.get()).toBe('value');
  });

  it('ignores the result of a load that finishes after clear', async () => {
    let finishOldLoad: (value: string) => void = () => {};
    const load = vi
      .fn()
      .mockImplementationOnce(() => new Promise((resolve) => { finishOldLoad = resolve; }))
      .mockResolvedValue('new');
    const cache = createTtlCache(load, TTL_MS);

    const oldRead = cache.get();
    cache.clear();
    expect(await cache.get()).toBe('new');
    finishOldLoad('old');
    await oldRead;

    expect(await cache.get()).toBe('new');
  });

  it('loads at once after clear, even just after a failure', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce('value');
    const cache = createTtlCache(load, TTL_MS);
    await expect(cache.get()).rejects.toThrow('down');

    cache.clear();

    expect(await cache.get()).toBe('value');
  });

  it('loads again after clear, even when a load was in progress', async () => {
    let failOldLoad: (err: Error) => void = () => {};
    const load = vi
      .fn()
      .mockImplementationOnce(() => new Promise((_resolve, reject) => { failOldLoad = reject; }))
      .mockResolvedValue('new');
    const cache = createTtlCache(load, TTL_MS);

    const oldRead = cache.get();
    cache.clear();
    expect(await cache.get()).toBe('new');

    // The abandoned load failing must not throw away the newer value.
    failOldLoad(new Error('late failure'));
    await expect(oldRead).rejects.toThrow('late failure');
    expect(await cache.get()).toBe('new');
    expect(load).toHaveBeenCalledTimes(2);
  });
});
