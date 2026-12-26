import { ERROR_RATE_WINDOW_MS, ERROR_RATE_THRESHOLD } from './constants.js';

const MAX_EVENTS = 1000;

interface OutcomeEvent {
  timestamp: number;
  isError: boolean;
  service?: string;
}

const events: OutcomeEvent[] = [];

export function recordOutcome(isError: boolean, service?: string): void {
  events.push({ timestamp: Date.now(), isError, service });
  pruneAndCheck();
}

function pruneAndCheck(): void {
  const cutoff = Date.now() - ERROR_RATE_WINDOW_MS;
  while (events.length > 0 && events[0].timestamp < cutoff) {
    events.shift();
  }
  if (events.length > MAX_EVENTS) {
    events.splice(0, events.length - MAX_EVENTS);
  }

  if (events.length < 5) return;

  const errorCount = events.filter((e) => e.isError).length;
  const rate = errorCount / events.length;

  if (rate > ERROR_RATE_THRESHOLD) {
    const services = [...new Set(events.filter((e) => e.isError).map((e) => e.service).filter(Boolean))];
    console.error(
      `[error-tracker] HIGH ERROR RATE: ${errorCount}/${events.length} errors in last 5 minutes ` +
      `(${(rate * 100).toFixed(1)}%). Services: ${services.join(', ') || 'unknown'}`,
    );
  }
}

export function recordCircuitStateChange(name: string, from: string, to: string): void {
  console.warn(`[circuit-breaker] ${name}: ${from} → ${to}`);
}

export function resetTracker(): void {
  events.length = 0;
}
