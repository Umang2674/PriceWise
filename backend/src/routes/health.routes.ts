import { Router, Request, Response } from "express";
import { getDatabaseStatus } from "../config/db.js";
import { sendSuccess } from "../utils/apiResponse.js";

const router = Router();

router.get("/health", (_req: Request, res: Response) => {
  const db = getDatabaseStatus();
  sendSuccess(res, {
    service: "pricewise-backend",
    status: "ok",
    database: db,
    timestamp: new Date().toISOString(),
  });
});

export default router;
