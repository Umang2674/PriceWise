import { describe, expect, it } from "vitest";
import express, { Request, Response } from "express";
import request from "supertest";
import { z } from "zod";
import { createApp } from "../src/app.js";
import { sanitizeRequest } from "../src/middleware/sanitize.js";
import { validate } from "../src/middleware/validate.js";
import { errorHandler } from "../src/middleware/errorHandler.js";
import { ApiError } from "../src/utils/apiError.js";

describe("Backend Foundation & Middleware", () => {
  it("strips MongoDB operators and dot keys in sanitizeRequest", () => {
    const req = {
      body: {
        email: "user@example.com",
        $where: "1 === 1",
        nested: { $gt: "", "a.b": "bad", safe: "ok" },
      },
      query: { $ne: "admin", q: "phone" },
      params: { id: "123" },
    } as unknown as Request;

    let nextCalled = false;
    sanitizeRequest(req, {} as Response, () => {
      nextCalled = true;
    });

    expect(nextCalled).toBe(true);
    expect(req.body).toEqual({
      email: "user@example.com",
      nested: { safe: "ok" },
    });
    expect(req.query).toEqual({ q: "phone" });
  });

  it("validates request body via Zod middleware and forwards ApiError on failure", () => {
    const middleware = validate({
      body: z.object({ targetPrice: z.number().positive() }),
    });

    const validReq = { body: { targetPrice: 500 }, query: {}, params: {} } as Request;
    let passedErr: unknown;
    middleware(validReq, {} as Response, (err?: unknown) => {
      passedErr = err;
    });
    expect(passedErr).toBeUndefined();

    const invalidReq = { body: { targetPrice: -10 }, query: {}, params: {} } as Request;
    let capturedErr: unknown;
    middleware(invalidReq, {} as Response, (err?: unknown) => {
      capturedErr = err;
    });
    expect(capturedErr).toBeInstanceOf(ApiError);
    expect((capturedErr as ApiError).statusCode).toBe(400);
  });

  it("returns 200 on GET /api/health and 404 JSON on unknown routes", async () => {
    const app = createApp();

    const healthRes = await request(app).get("/api/health");
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.success).toBe(true);
    expect(healthRes.body.data.service).toBe("pricewise-backend");

    const notFoundRes = await request(app).get("/api/non-existent");
    expect(notFoundRes.status).toBe(404);
    expect(notFoundRes.body.success).toBe(false);
    expect(notFoundRes.body.error.code).toBe("NOT_FOUND");
  });

  it("maps duplicate key 11000 errors to 409 CONFLICT in errorHandler", async () => {
    const miniApp = express();
    miniApp.get("/dup", (_req, _res, next) => {
      next({ code: 11000, keyValue: { email: "dup@example.com" } });
    });
    miniApp.use(errorHandler);

    const res = await request(miniApp).get("/dup");
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("DUPLICATE_KEY");
  });
});
