import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { CircuitBreaker, CircuitBreakerOpenError } from '../../src/lib/circuit-breaker.js';

vi.mock('../../src/lib/error-tracker.js', () => ({
  recordCircuitStateChange: vi.fn(),
}));

import { recordCircuitStateChange } from '../../src/lib/error-tracker.js';

describe('CircuitBreaker', () => {
  let breaker: CircuitBreaker;

  beforeEach(() => {
    vi.useFakeTimers();
    breaker = new CircuitBreaker({
      windowSize: 10,
      failureThreshold: 5,
      failureRate: 0.5,
      recoveryMs: 60_000,
      name: 'test',
    });
    vi.mocked(recordCircuitStateChange).mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('passes through successful calls in CLOSED state', async () => {
    const result = await breaker.execute(() => Promise.resolve('ok'));
    expect(result).toBe('ok');
    expect(breaker.getState()).toBe('CLOSED');
  });

  it('re-throws errors in CLOSED state', async () => {
    await expect(
      breaker.execute(() => Promise.reject(new Error('fail'))),
    ).rejects.toThrow('fail');
    expect(breaker.getState()).toBe('CLOSED');
  });

  it('opens after consecutive failure threshold', async () => {
    for (let i = 0; i < 5; i++) {
      await expect(
        breaker.execute(() => Promise.reject(new Error('fail'))),
      ).rejects.toThrow('fail');
    }
    expect(breaker.getState()).toBe('OPEN');
    expect(recordCircuitStateChange).toHaveBeenCalledWith('test', 'CLOSED', 'OPEN');
  });

  it('opens when failure rate exceeds threshold in full window', async () => {
    // Interleave successes to avoid hitting consecutive threshold (5)
    // Pattern: S F F F F S F F F F → 2 success, 8 fail → 80% > 50%, window full at 10
    // But consecutive never exceeds 4
    await breaker.execute(() => Promise.resolve('ok'));
    for (let i = 0; i < 4; i++) {
      await expect(
        breaker.execute(() => Promise.reject(new Error('fail'))),
      ).rejects.toThrow('fail');
    }
    await breaker.execute(() => Promise.resolve('ok'));
    for (let i = 0; i < 3; i++) {
      await expect(
        breaker.execute(() => Promise.reject(new Error('fail'))),
      ).rejects.toThrow('fail');
    }
    // 10th call fills the window: 2 success, 7 fail so far → this failure makes 8/10 = 80%
    await expect(
      breaker.execute(() => Promise.reject(new Error('fail'))),
    ).rejects.toThrow('fail');
    expect(breaker.getState()).toBe('OPEN');
  });

  it('rejects immediately when OPEN', async () => {
    // Trip the breaker
    for (let i = 0; i < 5; i++) {
      await expect(
        breaker.execute(() => Promise.reject(new Error('fail'))),
      ).rejects.toThrow('fail');
    }
    expect(breaker.getState()).toBe('OPEN');

    await expect(
      breaker.execute(() => Promise.resolve('ok')),
    ).rejects.toThrow(CircuitBreakerOpenError);
  });

  it('transitions to HALF_OPEN after recovery timeout', async () => {
    // Trip the breaker
    for (let i = 0; i < 5; i++) {
      await expect(
        breaker.execute(() => Promise.reject(new Error('fail'))),
      ).rejects.toThrow('fail');
    }
    expect(breaker.getState()).toBe('OPEN');

    vi.advanceTimersByTime(60_000);

    // Next call should be allowed (probe)
    const result = await breaker.execute(() => Promise.resolve('recovered'));
    expect(result).toBe('recovered');
    expect(breaker.getState()).toBe('CLOSED');
    expect(recordCircuitStateChange).toHaveBeenCalledWith('test', 'OPEN', 'HALF_OPEN');
    expect(recordCircuitStateChange).toHaveBeenCalledWith('test', 'HALF_OPEN', 'CLOSED');
  });

  it('re-opens if HALF_OPEN probe fails', async () => {
    // Trip the breaker
    for (let i = 0; i < 5; i++) {
      await expect(
        breaker.execute(() => Promise.reject(new Error('fail'))),
      ).rejects.toThrow('fail');
    }

    vi.advanceTimersByTime(60_000);

    // Probe fails
    await expect(
      breaker.execute(() => Promise.reject(new Error('still broken'))),
    ).rejects.toThrow('still broken');
    expect(breaker.getState()).toBe('OPEN');
    expect(recordCircuitStateChange).toHaveBeenCalledWith('test', 'HALF_OPEN', 'OPEN');
  });

  it('does not open for failures below threshold', async () => {
    // 4 consecutive failures (below threshold of 5)
    for (let i = 0; i < 4; i++) {
      await expect(
        breaker.execute(() => Promise.reject(new Error('fail'))),
      ).rejects.toThrow('fail');
    }
    expect(breaker.getState()).toBe('CLOSED');
  });

  it('resets consecutive failures on success', async () => {
    // 4 failures, then 1 success, then 4 more failures
    for (let i = 0; i < 4; i++) {
      await expect(
        breaker.execute(() => Promise.reject(new Error('fail'))),
      ).rejects.toThrow('fail');
    }
    await breaker.execute(() => Promise.resolve('ok'));
    for (let i = 0; i < 4; i++) {
      await expect(
        breaker.execute(() => Promise.reject(new Error('fail'))),
      ).rejects.toThrow('fail');
    }
    expect(breaker.getState()).toBe('CLOSED');
  });

  it('rejects concurrent calls in HALF_OPEN while probe is in flight', async () => {
    // Trip the breaker
    for (let i = 0; i < 5; i++) {
      await expect(
        breaker.execute(() => Promise.reject(new Error('fail'))),
      ).rejects.toThrow('fail');
    }

    vi.advanceTimersByTime(60_000);

    // Launch a slow probe and a concurrent call simultaneously
    let resolveProbe: (value: string) => void;
    const probePromise = breaker.execute(
      () => new Promise<string>((resolve) => { resolveProbe = resolve; }),
    );

    // While probe is in flight, concurrent call should be rejected
    await expect(
      breaker.execute(() => Promise.resolve('should not run')),
    ).rejects.toThrow(CircuitBreakerOpenError);

    // Resolve the probe — breaker should close
    resolveProbe!('recovered');
    const result = await probePromise;
    expect(result).toBe('recovered');
    expect(breaker.getState()).toBe('CLOSED');
  });

  it('reset() restores to CLOSED', async () => {
    for (let i = 0; i < 5; i++) {
      await expect(
        breaker.execute(() => Promise.reject(new Error('fail'))),
      ).rejects.toThrow('fail');
    }
    expect(breaker.getState()).toBe('OPEN');

    breaker.reset();
    expect(breaker.getState()).toBe('CLOSED');

    const result = await breaker.execute(() => Promise.resolve('ok'));
    expect(result).toBe('ok');
  });
});
