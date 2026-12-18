// Port of app/retry.py: call fn() again with exponential backoff; throw the last error if every try fails.
export const sleep = (seconds: number) => new Promise((resolve) => setTimeout(resolve, seconds * 1000));

export async function withRetry<T>(fn: () => Promise<T>, maxRetries = 3, delay = 1.0, backoff = 2.0): Promise<T> {
  let lastError: unknown;
  let wait = delay;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn(); // fn makes a NEW promise each time: a settled promise cannot be awaited "again"
    } catch (error) {
      lastError = error;
      if (attempt < maxRetries) {
        console.warn(`Attempt ${attempt}/${maxRetries} failed: ${error}. Retrying in ${wait.toFixed(1)}s`);
        await sleep(wait);
        wait *= backoff;
      }
    }
  }
  throw lastError;
}
