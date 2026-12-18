// Port of src/utils/custom_exception.py: one message with the cause and the place where the error happened.
export class CustomException extends Error {
  constructor(message: string, errorDetail?: unknown) {
    const cause = errorDetail instanceof Error ? errorDetail : undefined;
    // the first "at ..." line of the cause's stack is the file:line where it was thrown
    const where = cause?.stack?.split("\n").find((l) => l.trim().startsWith("at "))?.trim() ?? "at Unknown File";
    const detail = cause ? cause.message : String(errorDetail ?? "");
    super(`${message} | Error: ${detail} | ${where}`, { cause });
    this.name = "CustomException";
  }
}
