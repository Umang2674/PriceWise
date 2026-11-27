import { NextFunction, Request, Response } from "express";

function sanitizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      value[i] = sanitizeValue(value[i]);
    }
    return value;
  }

  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      // Prevent MongoDB operator ($gt, $ne, $where, etc.) and dot-path injection
      if (key.startsWith("$") || key.includes(".")) {
        delete record[key];
      } else {
        record[key] = sanitizeValue(record[key]);
      }
    }
    return record;
  }

  return value;
}

export function sanitizeRequest(req: Request, _res: Response, next: NextFunction): void {
  if (req.body) sanitizeValue(req.body);
  if (req.query) sanitizeValue(req.query);
  if (req.params) sanitizeValue(req.params);
  next();
}
