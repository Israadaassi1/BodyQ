import { handleError } from './errorHandler';

type RetryOptions = {
  maxRetries?: number;
  baseDelayMs?: number;
  context?: string;
  silent?: boolean;
};

const NON_RETRYABLE_STATUSES = new Set([401, 403, 404, 422]);

function isNonRetryable(err: unknown): boolean {
  if (err && typeof err === 'object' && 'status' in err) {
    return NON_RETRYABLE_STATUSES.has((err as { status: number }).status);
  }
  return false;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function fetchWithRetry<T>(
  fn: () => Promise<T>,
  opts?: RetryOptions,
): Promise<T> {
  const maxRetries = opts?.maxRetries ?? 2;
  const baseDelay = opts?.baseDelayMs ?? 1000;
  const context = opts?.context ?? 'fetchWithRetry';

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (isNonRetryable(err)) break;
      if (attempt < maxRetries) {
        await wait(baseDelay * Math.pow(2, attempt));
      }
    }
  }

  handleError(lastError, context, { silent: opts?.silent });
  throw lastError;
}
