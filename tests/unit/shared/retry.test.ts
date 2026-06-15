import { withRetry, RetryOptions } from '../../../src/shared/utils/retry';

const FAST_OPTIONS: RetryOptions = {
  maxAttempts: 3,
  delayMs: 1,
  backoffMultiplier: 1,
};

describe('withRetry', () => {
  it('resolves immediately on first success', async () => {
    const fn = jest.fn().mockResolvedValue('ok');
    const result = await withRetry(fn, FAST_OPTIONS);
    expect(result).toBe('ok');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('retries and succeeds on the second attempt', async () => {
    const fn = jest
      .fn()
      .mockRejectedValueOnce(new Error('fail'))
      .mockResolvedValue('ok');
    const result = await withRetry(fn, FAST_OPTIONS);
    expect(result).toBe('ok');
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('throws after maxAttempts are exhausted', async () => {
    const fn = jest.fn().mockRejectedValue(new Error('always fails'));
    await expect(withRetry(fn, FAST_OPTIONS)).rejects.toThrow('always fails');
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it('does not retry when retryIf returns false', async () => {
    const fn = jest.fn().mockRejectedValue(new Error('non-retryable'));
    const options: RetryOptions = { ...FAST_OPTIONS, retryIf: () => false };
    await expect(withRetry(fn, options)).rejects.toThrow('non-retryable');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('retries only retryable errors', async () => {
    const retryable = new Error('server error');
    const nonRetryable = new Error('client error');
    const fn = jest
      .fn()
      .mockRejectedValueOnce(retryable)
      .mockRejectedValueOnce(nonRetryable);
    const options: RetryOptions = {
      ...FAST_OPTIONS,
      retryIf: (e) => (e as Error).message.includes('server'),
    };
    await expect(withRetry(fn, options)).rejects.toThrow('client error');
    expect(fn).toHaveBeenCalledTimes(2);
  });
});
