// FastAPI's HTTPException, Express style: the error handler in main.ts turns it into {"detail": ...}.
export class HttpError extends Error {
  constructor(public status: number, public detail: string) {
    super(detail);
  }
}
