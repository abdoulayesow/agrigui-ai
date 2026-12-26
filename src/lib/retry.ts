export interface RetryOptions {
  maxRetries: number;
  getBackoffMs: (attempt: number) => number;
  isRetryable: (err: unknown) => boolean;
  serviceName: string;
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions,
): Promise<T> {
  const maxAttempts = 1 + options.maxRetries;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (options.isRetryable(err) && attempt < maxAttempts) {
        const backoff = options.getBackoffMs(attempt);
        console.warn(
          `[${options.serviceName}] Attempt ${attempt}/${maxAttempts} failed, retrying in ${backoff}ms...`,
        );
        await new Promise((resolve) => setTimeout(resolve, backoff));
        continue;
      }
      throw err;
    }
  }
  // Unreachable, but TypeScript needs it
  throw new Error(`${options.serviceName} request failed after all retries`);
}
