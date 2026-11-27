import crypto from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import mongoose from "mongoose";
import { requireAuth, requireRole } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.js";
import { runPriceCollection } from "../jobs/priceCollection.job.js";
import {
  CollectionJob,
  PriceHistory,
  Product,
  ProductMatchReview,
  ProductVariant,
  Retailer,
  RetailerListing,
  User,
} from "../models/index.js";
import { importReviewsForVariant } from "../services/productReview.service.js";
import { providerRegistry } from "../providers/ProviderRegistry.js";
import { slugifyRetailerCode } from "../providers/providerUtils.js";
import { getAdminAnalytics } from "../services/dashboard.service.js";
import { ApiError } from "../utils/apiError.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { appCache } from "../utils/cache.js";
import {
  adminUserUpdateSchema,
  matchReviewUpdateSchema,
  objectIdSchema,
} from "../validators/commerce.validator.js";
import { adminCreateProductSchema } from "../validators/product.validator.js";

const router = Router();
router.use(requireAuth, requireRole("admin"));

router.post(
  "/reviews/import",
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        variantId: objectIdSchema,
        reviews: z
          .array(
            z.object({
              reviewText: z.string().trim().min(1).max(3000),
              rating: z.number().min(1).max(5),
              source: z.string().trim().max(80).optional(),
              reviewedAt: z.coerce.date().optional(),
            })
          )
          .min(1)
          .max(200),
      })
      .parse(req.body);
    const result = await importReviewsForVariant(body.variantId, body.reviews);
    sendSuccess(res, result, 201, "Review sample imported");
  })
);

router.get(
  "/collection-jobs",
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 20)));
    const [jobs, total] = await Promise.all([
      CollectionJob.find()
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate("retailerId", "code name")
        .lean(),
      CollectionJob.countDocuments(),
    ]);
    sendSuccess(res, { jobs, pagination: { page, limit, total } });
  })
);

router.post(
  "/collection-jobs/trigger",
  asyncHandler(async (_req, res) => {
    const stats = await runPriceCollection();
    sendSuccess(res, { stats }, 200, "Price collection finished");
  })
);

router.get(
  "/providers/health",
  asyncHandler(async (_req, res) => {
    const statuses = await providerRegistry.healthCheckAll();
    const providers = Array.from(statuses.entries()).map(([code, healthy]) => {
      const provider = providerRegistry.get(code);
      return {
        retailerCode: code,
        displayName: provider?.displayName ?? code,
        isSimulated: provider?.isSimulated ?? false,
        healthy,
      };
    });
    sendSuccess(res, { providers });
  })
);

router.get(
  "/retailers",
  asyncHandler(async (_req, res) => {
    const retailers = await Retailer.find().sort({ name: 1 }).lean();
    sendSuccess(res, { retailers });
  })
);

router.patch(
  "/retailers/:id/toggle",
  validate({ params: z.object({ id: objectIdSchema }) }),
  asyncHandler(async (req, res) => {
    const retailer = await Retailer.findById(req.params.id);
    if (!retailer) throw ApiError.notFound("Retailer not found");
    retailer.isEnabled = !retailer.isEnabled;
    await retailer.save();
    sendSuccess(res, { retailer }, 200, `Retailer ${retailer.isEnabled ? "enabled" : "disabled"}`);
  })
);

router.get(
  "/users",
  asyncHandler(async (_req, res) => {
    const users = await User.find()
      .sort({ createdAt: -1 })
      .select("name email role isActive createdAt")
      .lean();
    sendSuccess(res, {
      users: users.map((user) => ({
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        createdAt: user.createdAt,
      })),
    });
  })
);

router.patch(
  "/users/:id",
  validate({ params: z.object({ id: objectIdSchema }), body: adminUserUpdateSchema }),
  asyncHandler(async (req, res) => {
    if (req.params.id === req.user!.id && req.body.isActive === false) {
      throw ApiError.badRequest("You cannot deactivate your own admin account");
    }
    const user = await User.findById(req.params.id);
    if (!user) throw ApiError.notFound("User not found");
    if (req.body.role) user.role = req.body.role;
    if (typeof req.body.isActive === "boolean") user.isActive = req.body.isActive;
    await user.save();
    sendSuccess(res, {
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
      },
    });
  })
);

router.get(
  "/products",
  asyncHandler(async (_req, res) => {
    const products = await Product.find().sort({ updatedAt: -1 }).limit(100).lean();
    sendSuccess(res, {
      products: products.map((product) => ({
        id: product._id.toString(),
        name: product.name,
        brand: product.brand,
        category: product.category,
        status: product.status,
        slug: product.slug,
        primaryImage: product.primaryImage,
      })),
    });
  })
);

router.post(
  "/products",
  validate({ body: adminCreateProductSchema }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof adminCreateProductSchema>;
    const baseSlug =
      body.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 72) || "product";
    const exists = await Product.exists({ slug: baseSlug });
    const slug = exists
      ? `${baseSlug}-${crypto.randomBytes(3).toString("hex")}`
      : baseSlug;

    const product = await Product.create({
      name: body.name,
      slug,
      brand: body.brand,
      category: body.category,
      modelNumber: body.modelNumber,
      matchingKey: slug,
      primaryImage: body.primaryImage || undefined,
      description: body.description,
      status: "active",
    });

    const prices = body.offers.map((o) => o.currentPrice);
    const variant = await ProductVariant.create({
      productId: product._id,
      skuName: body.skuName,
      attributes: {},
      lowestCurrentPrice: Math.min(...prices),
      highestCurrentPrice: Math.max(...prices),
      lastUpdatedAt: new Date(),
    });

    for (const offer of body.offers) {
      const code = slugifyRetailerCode(
        offer.retailerName,
        offer.isSimulated ? "demo" : "live"
      );
      let baseUrl = "https://pricewise.local";
      try {
        baseUrl = new URL(offer.url).origin;
      } catch {
        // ignore invalid origin fallback
      }

      const retailer = await Retailer.findOneAndUpdate(
        { code },
        {
          $setOnInsert: {
            code,
            name: offer.retailerName,
            baseUrl,
            sourceType: offer.isSimulated ? "mock" : "official_api",
            reliabilityScore: 0.9,
            isEnabled: true,
          },
          $set: { healthStatus: "healthy", lastCheckedAt: new Date() },
        },
        { upsert: true, new: true }
      );

      const discountPercent =
        offer.originalPrice && offer.originalPrice > offer.currentPrice
          ? Math.round(((offer.originalPrice - offer.currentPrice) / offer.originalPrice) * 100)
          : 0;

      const extId = `${code}:${crypto.createHash("sha1").update(offer.url).digest("hex").slice(0, 12)}`;
      const listing = await RetailerListing.create({
        variantId: variant._id,
        retailerId: retailer._id,
        externalProductId: extId,
        title: offer.title || `${product.name} (${offer.retailerName})`,
        url: offer.url,
        imageUrl: body.primaryImage || undefined,
        currentPrice: offer.currentPrice,
        originalPrice: offer.originalPrice ?? null,
        discountPercent,
        currency: "INR",
        sellerName: offer.sellerName || offer.retailerName,
        availability: offer.availability,
        matchConfidence: 100,
        matchStatus: "admin_approved",
        isSimulated: offer.isSimulated,
        lastVerifiedAt: new Date(),
      });

      await PriceHistory.create({
        variantId: variant._id,
        retailerId: retailer._id,
        listingId: listing._id,
        price: offer.currentPrice,
        originalPrice: offer.originalPrice ?? null,
        availability: offer.availability,
        dataSource: offer.isSimulated ? "mock" : "official_api",
        verificationStatus: offer.isSimulated ? "simulated" : "verified",
        recordedAt: new Date(),
      });
    }

    appCache.flushAll();
    sendSuccess(
      res,
      { product: { id: product._id.toString(), slug: product.slug, name: product.name } },
      201,
      "Product and offers created"
    );
  })
);

router.get(
  "/match-reviews",
  asyncHandler(async (req, res) => {
    const status = typeof req.query.status === "string" ? req.query.status : "pending";
    const reviews = await ProductMatchReview.find(status === "all" ? {} : { reviewStatus: status })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate("listingId", "title url currentPrice isSimulated matchConfidence")
      .populate("candidateVariantId", "skuName")
      .lean();
    sendSuccess(res, { reviews });
  })
);

router.patch(
  "/match-reviews/:id",
  validate({ params: z.object({ id: objectIdSchema }), body: matchReviewUpdateSchema }),
  asyncHandler(async (req, res) => {
    const review = await ProductMatchReview.findById(req.params.id);
    if (!review) throw ApiError.notFound("Match review not found");
    const listing = await RetailerListing.findById(review.listingId);
    if (!listing) throw ApiError.notFound("Listing for this review no longer exists");

    if (req.body.action === "approve") {
      review.reviewStatus = "approved";
      listing.matchStatus = "admin_approved";
    } else if (req.body.action === "reject") {
      review.reviewStatus = "rejected";
      listing.matchStatus = "rejected";
    } else {
      if (!req.body.variantId) {
        throw ApiError.badRequest("Reassignment requires a variantId");
      }
      const variant = await ProductVariant.findById(req.body.variantId);
      if (!variant) throw ApiError.notFound("Target variant not found");
      review.reviewStatus = "reassigned";
      review.reassignedVariantId = variant._id;
      listing.variantId = variant._id;
      listing.matchStatus = "admin_approved";
    }

    review.notes = req.body.notes;
    review.reviewedBy = new mongoose.Types.ObjectId(req.user!.id);
    review.reviewedAt = new Date();
    await review.save();
    await listing.save();
    sendSuccess(res, { review, listing });
  })
);

router.get(
  "/analytics",
  asyncHandler(async (_req, res) => {
    sendSuccess(res, await getAdminAnalytics());
  })
);

export default router;
