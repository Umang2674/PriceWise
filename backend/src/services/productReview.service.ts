import crypto from "node:crypto";
import mongoose from "mongoose";
import { env } from "../config/env.js";
import {
  Product,
  ProductReview,
  ProductVariant,
  RetailerListing,
} from "../models/index.js";
import { ApiError } from "../utils/apiError.js";

export interface ReviewImportEntry {
  reviewText: string;
  rating: number;
  source?: string;
  reviewedAt?: Date;
}

const MAX_REVIEWS_PER_VARIANT = 200;
const MAX_REVIEWS_FOR_ANALYSIS = 200;

function contentHash(variantId: string, review: ReviewImportEntry): string {
  const normalizedText = review.reviewText.trim().toLowerCase().replace(/\s+/g, " ");
  return crypto
    .createHash("sha256")
    .update(`${variantId}\n${review.rating}\n${normalizedText}`)
    .digest("hex");
}

export async function importReviewsForVariant(
  variantId: string,
  entries: ReviewImportEntry[]
): Promise<{ imported: number; duplicates: number }> {
  if (!mongoose.isValidObjectId(variantId)) {
    throw ApiError.badRequest("A valid variantId is required");
  }
  const variant = await ProductVariant.findById(variantId).select("_id");
  if (!variant) throw ApiError.notFound("Product variant not found");
  if (entries.length > MAX_REVIEWS_PER_VARIANT) {
    throw ApiError.badRequest(
      `Import at most ${MAX_REVIEWS_PER_VARIANT} reviews per request`
    );
  }

  const unique = new Map<string, ReviewImportEntry>();
  for (const entry of entries) {
    const text = entry.reviewText.trim();
    if (!text) continue;
    unique.set(contentHash(variantId, entry), { ...entry, reviewText: text });
  }

  let imported = 0;
  for (const [hash, entry] of unique) {
    const result = await ProductReview.updateOne(
      { contentHash: hash },
      {
        $setOnInsert: {
          variantId: variant._id,
          reviewText: entry.reviewText,
          rating: entry.rating,
          source: entry.source?.trim() || "CSV import",
          reviewedAt: entry.reviewedAt,
          contentHash: hash,
        },
      },
      { upsert: true }
    );
    imported += result.upsertedCount;
  }

  return { imported, duplicates: entries.length - imported };
}

interface ComparisonProduct {
  productId: string;
  name: string;
  variantName: string;
  variantId: mongoose.Types.ObjectId;
}

export async function getProductReviewComparison(
  productIdOrSlug: string,
  requestedVariantId?: string
) {
  const product = await Product.findOne(
    mongoose.isValidObjectId(productIdOrSlug)
      ? { _id: productIdOrSlug, status: "active" }
      : { slug: productIdOrSlug.toLowerCase(), status: "active" }
  )
    .select("_id name category")
    .lean();
  if (!product) throw ApiError.notFound("Product not found");

  const selectedVariant = requestedVariantId
    ? await ProductVariant.findById(requestedVariantId).select(
        "_id productId skuName attributes"
      )
    : await ProductVariant.findOne({ productId: product._id }).select(
        "_id productId skuName attributes"
      );
  if (
    !selectedVariant ||
    selectedVariant.productId.toString() !== product._id.toString()
  ) {
    throw ApiError.notFound("Product variant not found");
  }

  const alternatives = await Product.find({
    _id: { $ne: product._id },
    category: product.category,
    status: "active",
  })
    .select("_id name")
    .limit(5)
    .lean();
  const alternativeVariants = await ProductVariant.find({
    productId: { $in: alternatives.map((item) => item._id) },
  })
    .sort({ createdAt: 1 })
    .select("_id productId skuName attributes")
    .lean();

  const selectedAttributes = {
    ram: selectedVariant.attributes?.ram,
    storage: selectedVariant.attributes?.storage,
  };
  const variantByProduct = new Map<
    string,
    { id: mongoose.Types.ObjectId; skuName: string }
  >();
  for (const alternative of alternatives) {
    const candidates = alternativeVariants.filter(
      (variant) => variant.productId.toString() === alternative._id.toString()
    );
    candidates.sort((left, right) => {
      const score = (
        attributes?: { ram?: string; storage?: string }
      ) =>
        (["ram", "storage"] as const).reduce((total, key) => {
          const target = selectedAttributes[key]?.trim().toLowerCase();
          const candidate = attributes?.[key]?.trim().toLowerCase();
          return target ? total + (target === candidate ? 1 : 0) : total;
        }, 0);
      return score(right.attributes) - score(left.attributes);
    });
    const closestVariant = candidates[0];
    if (closestVariant) {
      variantByProduct.set(alternative._id.toString(), {
        id: closestVariant._id,
        skuName: closestVariant.skuName,
      });
    }
  }

  const comparisonProducts: ComparisonProduct[] = [
    {
      productId: product._id.toString(),
      name: product.name,
      variantName: selectedVariant.skuName,
      variantId: selectedVariant._id,
    },
    ...alternatives.flatMap((alternative) => {
      const variant = variantByProduct.get(alternative._id.toString());
      return variant
        ? [
            {
              productId: alternative._id.toString(),
              name: alternative.name,
              variantName: variant.skuName,
              variantId: variant.id,
            },
          ]
        : [];
    }),
  ];
  const variantIds = comparisonProducts.map((item) => item.variantId);
  const [listings, reviewsByVariant] = await Promise.all([
    RetailerListing.find({
      variantId: { $in: variantIds },
      matchStatus: { $ne: "rejected" },
    })
      .select(
        "variantId currentPrice availability isSimulated productRating productRatingCount ratingSource"
      )
      .lean(),
    Promise.all(
      variantIds.map((variantId) =>
        ProductReview.find({ variantId })
          .sort({ reviewedAt: -1, createdAt: -1 })
          .select("variantId reviewText rating")
          .limit(MAX_REVIEWS_FOR_ANALYSIS)
          .lean()
      )
    ),
  ]);

  const listingsByVariant = new Map<string, typeof listings>();
  for (const listing of listings) {
    const key = listing.variantId.toString();
    const bucket = listingsByVariant.get(key) ?? [];
    bucket.push(listing);
    listingsByVariant.set(key, bucket);
  }
  const reviewsByVariantMap = new Map<string, (typeof reviewsByVariant)[number]>();
  for (const review of reviewsByVariant.flat()) {
    const key = review.variantId.toString();
    const bucket = reviewsByVariantMap.get(key) ?? [];
    bucket.push(review);
    reviewsByVariantMap.set(key, bucket);
  }

  const payload = {
    products: comparisonProducts.map((item) => {
      const offers = listingsByVariant.get(item.variantId.toString()) ?? [];
      const priceableOffers = offers.filter(
        (offer) =>
          offer.currentPrice !== null &&
          offer.currentPrice > 0 &&
          offer.availability !== "out_of_stock" &&
          offer.availability !== "unavailable"
      );
      const liveOffers = priceableOffers.filter((offer) => !offer.isSimulated);
      const pricePool = liveOffers.length
        ? liveOffers
        : priceableOffers.filter((offer) => offer.isSimulated);
      const lowestOffer = [...pricePool].sort(
        (left, right) =>
          Number(left.currentPrice ?? Number.POSITIVE_INFINITY) -
          Number(right.currentPrice ?? Number.POSITIVE_INFINITY)
      )[0];
      const ratingsBySource = new Map<
        string,
        { rating: number; count: number; source: string }
      >();
      for (const offer of offers) {
        if (
          offer.isSimulated ||
          typeof offer.productRating !== "number" ||
          typeof offer.productRatingCount !== "number" ||
          offer.productRatingCount < 1
        ) {
          continue;
        }
        const source = offer.ratingSource?.trim() || "Live retailer";
        const previous = ratingsBySource.get(source);
        if (!previous || offer.productRatingCount > previous.count) {
          ratingsBySource.set(source, {
            rating: offer.productRating,
            count: offer.productRatingCount,
            source,
          });
        }
      }
      return {
        productId: item.productId,
        name: item.name,
        variantName: item.variantName,
        currentPrice: lowestOffer?.currentPrice ?? null,
        priceIsSimulated: lowestOffer?.isSimulated ?? false,
        ratings: Array.from(ratingsBySource.values()),
        reviews: (reviewsByVariantMap.get(item.variantId.toString()) ?? []).map((review) => ({
          text: review.reviewText,
          rating: review.rating,
        })),
      };
    }),
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.REQUEST_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(`${env.AI_SERVICE_URL}/review-comparison`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) {
    throw new Error(`Review comparison service failed with status ${response.status}`);
  }

  const body = (await response.json()) as { success?: boolean; data?: unknown };
  if (!body.success || !body.data) {
    throw new Error("Review comparison service returned an invalid response");
  }
  return body.data;
}
