import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { matchListings } from "../services/matching.service.js";
import { scoreOffers } from "../services/recommendation.service.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();

const offerSchema = z.object({
  listingId: z.string(),
  retailerName: z.string(),
  currentPrice: z.number().nullable(),
  discountPercent: z.number().nullable().optional(),
  availability: z.string(),
  matchStatus: z.string().default("auto_verified"),
  matchConfidence: z.number(),
  sellerRating: z.number().nullable().optional(),
  reliabilityScore: z.number(),
  isSimulated: z.boolean(),
  historicalMin: z.number().optional(),
  historicalAvg: z.number().optional(),
});

router.post(
  "/match-products",
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        variant: z.object({
          name: z.string(),
          brand: z.string().optional(),
          skuName: z.string().optional(),
          modelNumber: z.string().optional(),
          attributes: z
            .object({
              ram: z.string().optional(),
              storage: z.string().optional(),
              color: z.string().optional(),
            })
            .optional(),
        }),
        listings: z.array(z.object({ id: z.string().optional(), title: z.string() })).min(1),
      })
      .parse(req.body);

    const matches = await matchListings(body.variant, body.listings);
    sendSuccess(res, { matches });
  })
);

router.post(
  "/similarity",
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        left: z.string().min(1),
        right: z.string().min(1),
        brand: z.string().optional(),
        storage: z.string().optional(),
        ram: z.string().optional(),
      })
      .parse(req.body);

    const [decision] = await matchListings(
      {
        name: body.left,
        brand: body.brand,
        attributes: { storage: body.storage, ram: body.ram },
      },
      [{ title: body.right }]
    );
    sendSuccess(res, decision);
  })
);

router.post(
  "/recommendations",
  asyncHandler(async (req, res) => {
    const body = z.object({ offers: z.array(offerSchema) }).parse(req.body);

    if (env.NODE_ENV !== "test") {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), env.REQUEST_TIMEOUT_MS);
        const response = await fetch(`${env.AI_SERVICE_URL}/recommendations`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ offers: body.offers }),
          signal: controller.signal,
        }).finally(() => clearTimeout(timer));
        if (response.ok) {
          const payload = (await response.json()) as { data?: unknown };
          sendSuccess(res, payload.data ?? payload);
          return;
        }
      } catch (err) {
        console.warn("[ai] recommendation service fallback", err);
      }
    }

    sendSuccess(res, scoreOffers(body.offers));
  })
);

router.post(
  "/review-analysis",
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        text: z.string().trim().min(1).max(3000),
        rating: z.number().min(1).max(5).optional(),
      })
      .parse(req.body);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), env.REQUEST_TIMEOUT_MS);
    let response: Response;
    try {
      response = await fetch(`${env.AI_SERVICE_URL}/review-analysis`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      throw new Error(`AI review analysis failed with status ${response.status}`);
    }
    const payload = (await response.json()) as { success?: boolean; data?: unknown };
    if (!payload.success || !payload.data) {
      throw new Error("AI review analysis returned an invalid response");
    }
    sendSuccess(res, payload.data);
  })
);

export default router;
