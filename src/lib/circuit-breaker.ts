import {
  CIRCUIT_BREAKER_WINDOW_SIZE,
  CIRCUIT_BREAKER_FAILURE_THRESHOLD,
  CIRCUIT_BREAKER_FAILURE_RATE,
  CIRCUIT_BREAKER_RECOVERY_MS,
} from './constants.js';
import { recordCircuitStateChange } from './error-tracker.js';

export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export class CircuitBreakerOpenError extends Error {
  constructor(breakerName: string) {
    super(`Circuit breaker "${breakerName}" is open`);
    this.name = 'CircuitBreakerOpenError';
  }
}

interface CircuitBreakerOptions {
  windowSize: number;
  failureThreshold: number;
  failureRate: number;
  recoveryMs: number;
  name: string;
}

export class CircuitBreaker {
  private state: CircuitState = 'CLOSED';
  private results: boolean[] = [];
  private consecutiveFailures = 0;
  private lastFailureTime = 0;
  private probeInFlight = false;

  constructor(private options: CircuitBreakerOptions) {}

  getState(): CircuitState {
    return this.state;
  }

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === 'OPEN') {
      if (Date.now() - this.lastFailureTime >= this.options.recoveryMs) {
        this.transition('HALF_OPEN');
      } else {
        throw new CircuitBreakerOpenError(this.options.name);
      }
    }

    if (this.state === 'HALF_OPEN') {
      if (this.probeInFlight) {
        throw new CircuitBreakerOpenError(this.options.name);
      }
      this.probeInFlight = true;
      try {
        return await this.executeProbe(fn);
      } finally {
        this.probeInFlight = false;
      }
    }

    return this.executeClosed(fn);
  }

  reset(): void {
    this.state = 'CLOSED';
    this.results = [];
    this.consecutiveFailures = 0;
    this.lastFailureTime = 0;
    this.probeInFlight = false;
  }

  private async executeProbe<T>(fn: () => Promise<T>): Promise<T> {
    try {
      const result = await fn();
      this.transition('CLOSED');
      this.results = [];
      this.consecutiveFailures = 0;
      return result;
    } catch (err) {
      this.lastFailureTime = Date.now();
      this.transition('OPEN');
      throw err;
    }
  }

  private async executeClosed<T>(fn: () => Promise<T>): Promise<T> {
    try {
      const result = await fn();
      this.recordResult(true);
      return result;
    } catch (err) {
      this.recordResult(false);
      this.checkTrip();
      throw err;
    }
  }

  private recordResult(success: boolean): void {
    this.results.push(success);
    if (this.results.length > this.options.windowSize) {
      this.results.shift();
    }

    if (success) {
      this.consecutiveFailures = 0;
    } else {
      this.consecutiveFailures++;
    }
  }

  private checkTrip(): void {
    if (this.consecutiveFailures >= this.options.failureThreshold) {
      this.lastFailureTime = Date.now();
      this.transition('OPEN');
      return;
    }

    if (
      this.results.length >= this.options.windowSize &&
      this.results.filter((r) => !r).length / this.results.length > this.options.failureRate
    ) {
      this.lastFailureTime = Date.now();
      this.transition('OPEN');
    }
  }

  private transition(to: CircuitState): void {
    const from = this.state;
    if (from === to) return;
    this.state = to;
    recordCircuitStateChange(this.options.name, from, to);
  }
}

export const claudeCircuitBreaker = new CircuitBreaker({
  windowSize: CIRCUIT_BREAKER_WINDOW_SIZE,
  failureThreshold: CIRCUIT_BREAKER_FAILURE_THRESHOLD,
  failureRate: CIRCUIT_BREAKER_FAILURE_RATE,
  recoveryMs: CIRCUIT_BREAKER_RECOVERY_MS,
  name: 'claude',
});
