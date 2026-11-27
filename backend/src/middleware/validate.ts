import { NextFunction, Request, Response } from "express";
import { ZodSchema } from "zod";
import { ApiError } from "../utils/apiError.js";

export interface ValidationSchemas {
  body?: ZodSchema;
  query?: ZodSchema;
  params?: ZodSchema;
}

export function validate(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      if (schemas.params) {
        const parsed = schemas.params.safeParse(req.params);
        if (!parsed.success) {
          return next(
            ApiError.badRequest("Invalid route parameters", parsed.error.flatten().fieldErrors)
          );
        }
        req.params = parsed.data as Request["params"];
      }

      if (schemas.query) {
        const parsed = schemas.query.safeParse(req.query);
        if (!parsed.success) {
          return next(
            ApiError.badRequest("Invalid query parameters", parsed.error.flatten().fieldErrors)
          );
        }
        req.query = parsed.data as Request["query"];
      }

      if (schemas.body) {
        const parsed = schemas.body.safeParse(req.body);
        if (!parsed.success) {
          return next(
            ApiError.badRequest("Validation failed", parsed.error.flatten().fieldErrors)
          );
        }
        req.body = parsed.data;
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}
