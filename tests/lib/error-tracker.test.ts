import { describe, it, expect, vi, beforeEach } from 'vitest';
import { recordOutcome, resetTracker } from '../../src/lib/error-tracker.js';

describe('error-tracker', () => {
  beforeEach(() => {
    resetTracker();
    vi.restoreAllMocks();
  });

  it('does not warn when error rate is below threshold', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    for (let i = 0; i < 10; i++) {
      recordOutcome(false);
    }
    recordOutcome(true, 'whatsapp');

    expect(errorSpy).not.toHaveBeenCalled();
  });

  it('warns when error rate exceeds 10% with enough events', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    // 5 errors out of 6 total = 83% error rate
    recordOutcome(false);
    for (let i = 0; i < 5; i++) {
      recordOutcome(true, 'claude');
    }

    // Warning fires on the 5th error (when minimum 5 events reached)
    expect(errorSpy).toHaveBeenCalled();
    const highRateCall = errorSpy.mock.calls.find((c) => String(c[0]).includes('HIGH ERROR RATE'));
    expect(highRateCall).toBeDefined();
    expect(highRateCall![0]).toContain('claude');
  });

  it('does not warn when fewer than 5 events', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    // 3 errors out of 4 — high rate but too few events
    recordOutcome(false);
    for (let i = 0; i < 3; i++) {
      recordOutcome(true, 'whatsapp');
    }

    expect(errorSpy).not.toHaveBeenCalled();
  });

  it('caps events at max capacity without crashing', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    // Record well over 1000 events — should not throw or grow unbounded
    for (let i = 0; i < 1200; i++) {
      recordOutcome(false);
    }

    // Still functional after large volume
    recordOutcome(true, 'test');
    expect(errorSpy).not.toHaveBeenCalled(); // 1 error in 1001 events = low rate
  });

  it('resets tracker state', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    for (let i = 0; i < 5; i++) {
      recordOutcome(true, 'test');
    }
    expect(errorSpy).toHaveBeenCalled();

    errorSpy.mockClear();
    resetTracker();

    recordOutcome(true, 'test');
    expect(errorSpy).not.toHaveBeenCalled(); // Too few events after reset
  });
});
