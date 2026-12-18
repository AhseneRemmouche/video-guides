// Like src/common/custom_exception.py: one readable message that keeps the original error.
export class CustomError extends Error {
  constructor(message: string, cause?: unknown) {
    const detail = cause instanceof Error ? cause.message : String(cause ?? "");
    super(`${message} | Error: ${detail}`, { cause });
    this.name = "CustomError";
  }
}
