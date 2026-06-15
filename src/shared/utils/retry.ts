import logger from '../../config/logger';

export interface RetryOptions {
  maxAttempts: number;
  delayMs: number;
  backoffMultiplier: number;
  /** Optional: only retry if this predicate returns true for the error */
  retryIf?: (err: unknown) => boolean;
}

export const DEFAULT_RETRY_OPTIONS: RetryOptions = {
  maxAttempts: parseInt(process.env.RETRY_MAX_ATTEMPTS || '3'),
  delayMs: parseInt(process.env.RETRY_DELAY_MS || '1000'),
  backoffMultiplier: parseFloat(process.env.RETRY_BACKOFF_MULTIPLIER || '2'),
};

/**
 * Executes `fn` with exponential back-off retry.
 * Throws the last error if all attempts are exhausted.
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions = DEFAULT_RETRY_OPTIONS,
  context = 'operation',
): Promise<T> {
  let lastError: unknown;
  let delay = options.delayMs;

  for (let attempt = 1; attempt <= options.maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;

      if (options.retryIf && !options.retryIf(err)) {
        logger.warn(`[Retry:${context}] Non-retryable error on attempt ${attempt}. Aborting.`);
        throw err;
      }

      if (attempt < options.maxAttempts) {
        logger.warn(
          `[Retry:${context}] Attempt ${attempt}/${options.maxAttempts} failed. Retrying in ${delay}ms…`,
          { error: (err as Error).message },
        );
        await sleep(delay);
        delay = Math.floor(delay * options.backoffMultiplier);
      }
    }
  }

  logger.error(`[Retry:${context}] All ${options.maxAttempts} attempts failed.`);
  throw lastError;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
