import mongoose from "mongoose";
import { PriceHistory, Product, ProductVariant, RetailerListing } from "../models/index.js";
import { ApiError } from "../utils/apiError.js";

const RANGE_DAYS = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
  "180d": 180,
  "365d": 365,
} as const;

export type PriceRangeKey = keyof typeof RANGE_DAYS;

async function resolveVariant(productIdOrSlug: string, variantId?: string) {
  const productQuery = mongoose.isValidObjectId(productIdOrSlug)
    ? { _id: productIdOrSlug, status: "active" }
    : { slug: productIdOrSlug.toLowerCase(), status: "active" };
  const product = await Product.findOne(productQuery).lean();
  if (!product) throw ApiError.notFound("Product not found");

  const variants = await ProductVariant.find({ productId: product._id }).lean();
  const variant = variantId
    ? variants.find((item) => item._id.toString() === variantId)
    : variants[0];
  if (!variant) throw ApiError.notFound("Product variant not found");
  return { product, variant };
}

export async function getPriceHistory(
  productIdOrSlug: string,
  range: PriceRangeKey = "30d",
  variantId?: string
) {
  const { product, variant } = await resolveVariant(productIdOrSlug, variantId);
  const since = new Date(Date.now() - RANGE_DAYS[range] * 24 * 60 * 60 * 1000);

  const points = await PriceHistory.find({
    variantId: variant._id,
    recordedAt: { $gte: since },
  })
    .populate("retailerId", "code name sourceType")
    .sort({ recordedAt: 1 })
    .lean();

  return {
    productId: product._id.toString(),
    variantId: variant._id.toString(),
    range,
    isSimulated: points.some((point) => point.verificationStatus === "simulated"),
    points: points.map((point) => {
      const retailer = point.retailerId as unknown as {
        code?: string;
        name?: string;
        sourceType?: string;
      };
      return {
        id: point._id.toString(),
        price: point.price,
        originalPrice: point.originalPrice ?? null,
        availability: point.availability,
        recordedAt: point.recordedAt,
        dataSource: point.dataSource,
        verificationStatus: point.verificationStatus,
        retailerCode: retailer?.code ?? "unknown",
        retailerName: retailer?.name ?? "Unknown retailer",
        sourceType: retailer?.sourceType ?? point.dataSource,
      };
    }),
  };
}

export async function getPriceSummary(productIdOrSlug: string, variantId?: string) {
  const { product, variant } = await resolveVariant(productIdOrSlug, variantId);
  const points = await PriceHistory.find({ variantId: variant._id }).sort({ recordedAt: 1 }).lean();
  const prices = points.map((point) => point.price);
  const listings = await RetailerListing.find({
    variantId: variant._id,
    matchStatus: { $ne: "rejected" },
    currentPrice: { $ne: null },
    availability: { $in: ["in_stock", "limited", "unknown"] },
  })
    .select("currentPrice")
    .lean();
  const currentPrices = listings
    .map((listing) => listing.currentPrice)
    .filter((price): price is number => typeof price === "number");
  const currentPrice = currentPrices.length ? Math.min(...currentPrices) : null;
  const oldest = prices[0];
  const average =
    prices.length > 0 ? Math.round(prices.reduce((sum, price) => sum + price, 0) / prices.length) : null;
  const changePercent =
    currentPrice !== null && oldest && oldest > 0
      ? Math.round(((currentPrice - oldest) / oldest) * 1000) / 10
      : null;

  return {
    productId: product._id.toString(),
    variantId: variant._id.toString(),
    observationCount: prices.length,
    currentPrice,
    lowestPrice: prices.length ? Math.min(...prices) : null,
    highestPrice: prices.length ? Math.max(...prices) : null,
    averagePrice: average,
    changePercent,
    hasSimulatedObservations: points.some((point) => point.verificationStatus === "simulated"),
    note:
      prices.length === 0
        ? "No stored price observations yet. PriceWise does not invent historical prices."
        : undefined,
  };
}
