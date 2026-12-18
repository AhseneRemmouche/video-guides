// Twin of custom_exception.py: one readable message with the cause and where it happened.
export class CustomError extends Error {
  constructor(message: string, errorDetail?: unknown) {
    const detail = errorDetail instanceof Error ? errorDetail : undefined;
    // First "at ..." line of the cause's stack = file and line where it really failed
    const where = detail?.stack?.split("\n").find((l) => l.trim().startsWith("at "))?.trim() ?? "unknown";
    super(`${message} | Error : ${detail?.message ?? errorDetail ?? "None"} | Where : ${where}`);
    this.name = "CustomError";
  }
}
