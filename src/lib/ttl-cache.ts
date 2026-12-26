import { CACHE_LOAD_TIMEOUT_MS, CACHE_RETRY_DELAY_MS } from './constants.js';

export interface TtlCache<T> {
  get(): Promise<T>;
  clear(): void;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`Cache load timed out after ${ms} ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// Holds one loaded value in memory for `ttlMs`, so public routes do not query
// the database on every request. Concurrent callers share one load. When a load
// fails or stalls, callers get the previous value if there is one, otherwise
// the error, and no new load starts until the retry delay has passed.
export function createTtlCache<T>(load: () => Promise<T>, ttlMs: number): TtlCache<T> {
  let stored: { value: T; expiresAt: number } | null = null;
  let failure: { error: unknown; retryAt: number } | null = null;
  let loading: Promise<T> | null = null;

  function refresh(): Promise<T> {
    const current: Promise<T> = withTimeout(load(), CACHE_LOAD_TIMEOUT_MS).then(
      (value) => {
        // After clear(), this load is out of date: keep nothing from it.
        if (loading === current) {
          stored = { value, expiresAt: Date.now() + ttlMs };
          failure = null;
          loading = null;
        }
        return value;
      },
      (error: unknown) => {
        if (loading === current) {
          failure = { error, retryAt: Date.now() + CACHE_RETRY_DELAY_MS };
          loading = null;
          console.error('[cache] load failed', error);
          if (stored) return stored.value;
        }
        throw error;
      },
    );
    return current;
  }

  return {
    async get() {
      const now = Date.now();
      if (stored && now < stored.expiresAt) return stored.value;
      if (failure && now < failure.retryAt) {
        if (stored) return stored.value;
        throw failure.error;
      }
      loading ??= refresh();
      return loading;
    },
    clear() {
      stored = null;
      failure = null;
      loading = null;
    },
  };
}
