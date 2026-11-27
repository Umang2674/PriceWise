import mongoose from "mongoose";
import { PriceHistory, Product, ProductVariant, RetailerListing } from "../models/index.js";
import { ApiError } from "../utils/apiError.js";

interface ScoredOffer {
  listingId: string;
  retailerName: string;
  currentPrice: number;
  discountPercent: number;
  availability: string;
  matchConfidence: number;
  sellerRating: number;
  reliabilityScore: number;
  isSimulated: boolean;
  historicalMin?: number;
  historicalAvg?: number;
  valueScore: number;
  reasons: string[];
}

function buyable(offer: {
  currentPrice: number | null;
  availability: string;
  matchStatus: string;
}): boolean {
  return (
    typeof offer.currentPrice === "number" &&
    offer.currentPrice > 0 &&
    (offer.availability === "in_stock" || offer.availability === "limited") &&
    offer.matchStatus !== "rejected"
  );
}

export function scoreOffers(
  offers: Array<{
    listingId: string;
    retailerName: string;
    currentPrice: number | null;
    discountPercent?: number | null;
    availability: string;
    matchStatus: string;
    matchConfidence: number;
    sellerRating?: number | null;
    reliabilityScore: number;
    isSimulated: boolean;
    historicalMin?: number;
    historicalAvg?: number;
  }>
): {
  bestCurrentPrice: ScoredOffer | null;
  bestOverallValue: ScoredOffer | null;
  bestSpecificationValue: ScoredOffer | null;
  bestHistoricalDeal: ScoredOffer | null;
  explanations: string[];
} {
  const pool = offers.filter(buyable) as Array<(typeof offers)[number] & { currentPrice: number }>;
  if (pool.length === 0) {
    return {
      bestCurrentPrice: null,
      bestOverallValue: null,
      bestSpecificationValue: null,
      bestHistoricalDeal: null,
      explanations: [
        "No in-stock listing with a price is available, so PriceWise is not recommending a purchase.",
      ],
    };
  }

  const prices = pool.map((offer) => offer.currentPrice);
  const low = Math.min(...prices);
  const high = Math.max(...prices);

  const ranked: ScoredOffer[] = pool.map((offer) => {
    const priceScore = high <= low ? 1 : (high - offer.currentPrice) / (high - low);
    const discount = Math.max(0, Math.min(100, offer.discountPercent ?? 0)) / 100;
    const confidence = Math.max(0, Math.min(100, offer.matchConfidence)) / 100;
    const seller = (offer.sellerRating ?? 3) / 5;
    const reliability = offer.reliabilityScore;
    let historyScore = 0.5;
    if (offer.historicalMin !== undefined && offer.currentPrice <= offer.historicalMin) {
      historyScore = 1;
    } else if (offer.historicalAvg) {
      historyScore =
        offer.currentPrice <= offer.historicalAvg
          ? 1
          : Math.max(0, 1 - (offer.currentPrice - offer.historicalAvg) / offer.historicalAvg);
    }
    const reasons = [
      `Price position among current offers: ${Math.round(priceScore * 100)}/100.`,
      `Listed discount: ${Math.round(discount * 100)}%.`,
      `Product-match confidence: ${Math.round(confidence * 100)}%.`,
      `Seller rating contribution: ${Math.round(seller * 100)}/100.`,
      `Retailer reliability: ${Math.round(reliability * 100)}/100.`,
    ];
    let value =
      0.28 * priceScore +
      0.16 * discount +
      0.14 * historyScore +
      0.2 * confidence +
      0.12 * seller +
      0.1 * reliability;
    if (offer.isSimulated) {
      value *= 0.85;
      reasons.push(
        "Score reduced because this price is simulated demonstration data, not a live retailer observation."
      );
    }
    if (confidence < 0.75) {
      value *= 0.9;
      reasons.push("Score reduced because the product match is not high-confidence.");
    }
    return {
      listingId: offer.listingId,
      retailerName: offer.retailerName,
      currentPrice: offer.currentPrice,
      discountPercent: offer.discountPercent ?? 0,
      availability: offer.availability,
      matchConfidence: offer.matchConfidence,
      sellerRating: offer.sellerRating ?? 3,
      reliabilityScore: offer.reliabilityScore,
      isSimulated: offer.isSimulated,
      historicalMin: offer.historicalMin,
      historicalAvg: offer.historicalAvg,
      valueScore: Math.round(value * 1000) / 1000,
      reasons,
    };
  });

  ranked.sort((a, b) => b.valueScore - a.valueScore);
  const confident = ranked.filter((offer) => offer.matchConfidence >= 70);
  const pricePool = confident.length ? confident : ranked;
  const bestCurrentPrice = [...pricePool].sort((a, b) => a.currentPrice - b.currentPrice)[0] ?? null;
  const bestOverallValue = ranked[0] ?? null;
  const specPool = ranked.filter((offer) => offer.matchConfidence >= 80 && !offer.isSimulated);
  const specSource = specPool.length ? specPool : ranked;
  const bestSpecificationValue = [...specSource].sort(
    (a, b) =>
      (b.matchConfidence * b.reliabilityScore) / b.currentPrice -
      (a.matchConfidence * a.reliabilityScore) / a.currentPrice
  )[0] ?? null;
  const historical = ranked.filter((offer) => offer.historicalMin !== undefined);
  const bestHistoricalDeal = historical.length
    ? [...historical].sort(
        (a, b) => a.currentPrice - (a.historicalMin ?? a.currentPrice) - (b.currentPrice - (b.historicalMin ?? b.currentPrice))
      )[0] ?? null
    : null;

  return {
    bestCurrentPrice,
    bestOverallValue,
    bestSpecificationValue,
    bestHistoricalDeal,
    explanations: [
      "Recommendations use a weighted rule model. The lowest price is selected only when match confidence and availability are acceptable.",
      "A machine-learning ranker is not used until verified purchase outcomes exist.",
    ],
  };
}

export async function getVariantRecommendations(productIdOrSlug: string, variantId?: string) {
  const product = await Product.findOne(
    mongoose.isValidObjectId(productIdOrSlug)
      ? { _id: productIdOrSlug, status: "active" }
      : { slug: productIdOrSlug.toLowerCase(), status: "active" }
  ).lean();
  if (!product) throw ApiError.notFound("Product not found");

  const variants = await ProductVariant.find({ productId: product._id }).lean();
  const variant = variantId
    ? variants.find((item) => item._id.toString() === variantId)
    : variants[0];
  if (!variant) throw ApiError.notFound("Product variant not found");

  const listings = await RetailerListing.find({ variantId: variant._id })
    .populate("retailerId", "name reliabilityScore")
    .lean();

  const history = await PriceHistory.find({ variantId: variant._id }).select("retailerId price").lean();
  const historyByRetailer = new Map<string, number[]>();
  for (const point of history) {
    const key = point.retailerId.toString();
    const bucket = historyByRetailer.get(key) ?? [];
    bucket.push(point.price);
    historyByRetailer.set(key, bucket);
  }

  const offers = listings.map((listing) => {
    const retailer = listing.retailerId as unknown as {
      _id?: mongoose.Types.ObjectId;
      name?: string;
      reliabilityScore?: number;
    };
    const series = historyByRetailer.get(String(retailer?._id ?? listing.retailerId)) ?? [];
    return {
      listingId: listing._id.toString(),
      retailerName: retailer?.name ?? "Unknown retailer",
      currentPrice: listing.currentPrice,
      discountPercent: listing.discountPercent ?? null,
      availability: listing.availability,
      matchStatus: listing.matchStatus,
      matchConfidence: listing.matchConfidence,
      sellerRating: listing.sellerRating ?? null,
      reliabilityScore: retailer?.reliabilityScore ?? 0.8,
      isSimulated: listing.isSimulated,
      historicalMin: series.length ? Math.min(...series) : undefined,
      historicalAvg: series.length
        ? series.reduce((sum, price) => sum + price, 0) / series.length
        : undefined,
    };
  });

  const alternatives = await Product.find({
    _id: { $ne: product._id },
    category: product.category,
    status: "active",
  })
    .select("name slug brand category primaryImage")
    .limit(4)
    .lean();

  return {
    productId: product._id.toString(),
    variantId: variant._id.toString(),
    ...scoreOffers(offers),
    alternatives: alternatives.map((item) => ({
      id: item._id.toString(),
      name: item.name,
      slug: item.slug,
      brand: item.brand,
      category: item.category,
      primaryImage: item.primaryImage,
    })),
  };
}
