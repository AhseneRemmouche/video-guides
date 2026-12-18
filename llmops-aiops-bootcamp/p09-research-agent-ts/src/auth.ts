// Port of app/auth.py: one shared API key in the X-API-Key header; no key configured = auth off.
import type { NextFunction, Request, Response } from "express";
import type { Config } from "./config.js";
import { HttpError } from "./errors.js";

export function requireApiKey(config: Config) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!config.apiKey) return next(); // auth disabled when no key is configured
    const key = req.header("X-API-Key") ?? "";
    if (key !== config.apiKey) return next(new HttpError(401, "Invalid or missing API key."));
    next();
  };
}
