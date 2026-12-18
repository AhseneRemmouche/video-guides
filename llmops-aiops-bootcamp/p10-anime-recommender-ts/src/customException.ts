// Same idea as utils/custom_exception.py: one message with the cause and where it happened
export class CustomException extends Error {
  constructor(message: string, errorDetail?: unknown) {
    const detail = errorDetail instanceof Error ? errorDetail : new Error(String(errorDetail));
    const where = detail.stack?.split("\n")[1]?.trim() ?? "Unknown location";
    super(`${message} | Error: ${detail.message} | ${where}`, { cause: errorDetail });
    this.name = "CustomException";
  }
}
