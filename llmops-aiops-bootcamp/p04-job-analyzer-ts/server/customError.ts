// Port of src/common/custom_exception.py: your message + the original error + where it happened.
export class CustomError extends Error {
  constructor(message: string, errorDetail?: unknown) {
    super(CustomError.detailedMessage(message, errorDetail), { cause: errorDetail });
    this.name = "CustomError";
  }

  static detailedMessage(message: string, errorDetail?: unknown): string {
    if (!(errorDetail instanceof Error)) return `${message} | Error : ${String(errorDetail ?? "none")}`;
    // The first "at ..." line of the stack holds the file, line and column of the original error.
    const where = errorDetail.stack?.split("\n").find((l) => l.trim().startsWith("at "))?.trim() ?? "unknown";
    return `${message} | Error : ${errorDetail.message} | Location : ${where}`;
  }
}
