/**
 * liveSearch.service.ts — On-demand multi-platform discovery, AI clustering,
 * and catalog ingestion for arbitrary user search queries (e.g. "nike shoes").
 */

import crypto from "node:crypto";
import mongoose from "mongoose";
import {
  PriceHistory,
  Product,
  type ProductCategory,
  ProductVariant,
  Retailer,
  RetailerListing,
} from "../models/index.js";
import type { ProviderListing } from "../providers/IRetailerProvider.js";
import { ProviderRegistry, providerRegistry } from "../providers/ProviderRegistry.js";
import { matchListingLocal, matchListings, normalizeText } from "./matching.service.js";
import { importReviewsForVariant } from "./productReview.service.js";
import { appCache } from "../utils/cache.js";

const KNOWN_BRANDS: Array<[RegExp, string]> = [
  [/\bnike\b/i, "Nike"],
  [/\badidas\b/i, "Adidas"],
  [/\bpuma\b/i, "Puma"],
  [/\breebok\b/i, "Reebok"],
  [/\bnew balance\b/i, "New Balance"],
  [/\basics\b/i, "ASICS"],
  [/\bskechers\b/i, "Skechers"],
  [/\bsamsung\b/i, "Samsung"],
  [/\bapple\b|\biphone\b|\bmacbook\b|\bipad\b|\bairpods\b/i, "Apple"],
  [/\bsony\b/i, "Sony"],
  [/\blg\b/i, "LG"],
  [/\basus\b|\brog\b/i, "ASUS"],
  [/\bacer\b/i, "Acer"],
  [/\bdell\b/i, "Dell"],
  [/\bhp\b/i, "HP"],
  [/\blenovo\b/i, "Lenovo"],
  [/\boneplus\b/i, "OnePlus"],
  [/\bxiaomi\b|\bredmi\b|\bpoco\b/i, "Xiaomi"],
  [/\bgoogle\b|\bpixel\b/i, "Google"],
  [/\bjbl\b/i, "JBL"],
  [/\bbose\b/i, "Bose"],
  [/\bboat\b/i, "boAt"],
  [/\bdyson\b/i, "Dyson"],
  [/\bphilips\b/i, "Philips"],
  [/\bwhirlpool\b/i, "Whirlpool"],
];

function inferBrand(title: string, hint?: string): string {
  if (hint?.trim()) return hint.trim();
  for (const [pattern, brand] of KNOWN_BRANDS) {
    if (pattern.test(title)) return brand;
  }
  const firstWord = title.trim().split(/\s+/)[0] ?? "Generic";
  return firstWord.replace(/[^a-zA-Z0-9-]/g, "") || "Generic";
}

function inferCategory(title: string): ProductCategory {
  const t = title.toLowerCase();
  if (/\b(iphone|galaxy s|pixel|oneplus|redmi|smartphone|5g phone|mobile)\b/.test(t)) {
    return "Smartphones";
  }
  if (/\b(macbook|laptop|notebook|thinkpad|zenbook|zephyrus|ideapad|vivobook)\b/.test(t)) {
    return "Laptops";
  }
  if (/\b(shoe|shoes|sneaker|running|footwear|hoodie|t-shirt|jacket|jeans|watch|apparel)\b/.test(t)) {
    return "Fashion";
  }
  if (/\b(ac\b|air conditioner|refrigerator|fridge|washing machine|microwave|vacuum|geyser)\b/.test(t)) {
    return "Home Appliances";
  }
  if (/\b(headphone|earbud|airpod|charger|keyboard|mouse|cable|case|backpack|speaker)\b/.test(t)) {
    return "Accessories";
  }
  if (/\b(tv|oled|qled|monitor|camera|console|ps5|playstation|xbox|tablet|ipad)\b/.test(t)) {
    return "Electronics";
  }
  return "Other";
}

function slugifyProduct(text: string): string {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
  return base || "product";
}

function cleanCanonicalTitle(rawTitle: string): string {
  return rawTitle
    .replace(/\[.*?\]/g, "")
    .replace(/\s+—\s+Demo/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

function originUrl(url: string, fallback?: string): string {
  if (fallback) return fallback;
  try {
    return new URL(url).origin;
  } catch {
    return "https://pricewise.local";
  }
}

function externalIdFor(listing: ProviderListing): string {
  const hash = crypto.createHash("sha1").update(listing.url).digest("hex").slice(0, 16);
  return `${listing.retailerCode}:${hash}`;
}

export interface LiveSearchResult {
  query: string;
  liveConfigured: boolean;
  providersQueried: Array<{
    retailerCode: string;
    displayName: string;
    success: boolean;
    count: number;
    reviewSampleCount: number;
    error?: string;
    reviewFetchError?: string;
    isSimulated: boolean;
  }>;
  discoveredProducts: number;
  offersSaved: number;
  reviewsImported: number;
  productSlugs: string[];
  message: string;
}

export async function searchLiveAcrossPlatforms(
  query: string,
  opts?: {
    includeSimulated?: boolean;
    includeReviews?: boolean;
    registry?: ProviderRegistry;
  }
): Promise<LiveSearchResult> {
  const cleanQuery = query.trim();
  const registry = opts?.registry ?? providerRegistry;
  const liveProviders = registry.getLiveProviders();
  const providersToQuery = opts?.includeSimulated
    ? registry.getAll()
    : liveProviders;

  if (providersToQuery.length === 0) {
    return {
      query: cleanQuery,
      liveConfigured: false,
      providersQueried: [],
      discoveredProducts: 0,
      offersSaved: 0,
      reviewsImported: 0,
      productSlugs: [],
      message:
        "No live retailer API keys are configured yet. Add SERPAPI_API_KEY, SEARCHAPI_API_KEY, RAPIDAPI_KEY, FLIPKART_AFFILIATE_TOKEN, or AMAZON_PA_ACCESS_KEY to .env. QuickCommerce also requires an API key and a valid delivery location.",
    };
  }

  const settled = await Promise.all(
    providersToQuery.map(async (provider) => {
      try {
        const res = await provider.fetchListings(cleanQuery, 15, {
          includeReviews: opts?.includeReviews,
        });
        return { provider, res };
      } catch (err) {
        return {
          provider,
          res: {
            success: false,
            error: err instanceof Error ? err.message : String(err),
            listings: [],
            query: cleanQuery,
            fetchedAt: new Date().toISOString(),
            durationMs: 0,
          },
        };
      }
    })
  );

  const providersQueried = settled.map(({ provider, res }) => ({
    retailerCode: provider.retailerCode,
    displayName: provider.displayName,
    success: res.success,
    count: res.listings.length,
    reviewSampleCount: res.reviewSampleCount ?? 0,
    error: res.error,
    reviewFetchError: res.reviewFetchError,
    isSimulated: provider.isSimulated,
  }));

  const allListings: ProviderListing[] = [];
  for (const { res } of settled) {
    if (res.success && res.listings.length > 0) {
      allListings.push(...res.listings);
    }
  }

  if (allListings.length === 0) {
    return {
      query: cleanQuery,
      liveConfigured: liveProviders.length > 0,
      providersQueried,
      discoveredProducts: 0,
      offersSaved: 0,
      reviewsImported: 0,
      productSlugs: [],
      message: "Providers responded, but no matching live listings were returned for this query.",
    };
  }

  // Cluster listings into equivalent product groups using our matcher
  interface Cluster {
    canonicalTitle: string;
    brand: string;
    category: ProductCategory;
    primaryImage?: string;
    listings: Array<{ listing: ProviderListing; confidence: number }>;
  }

  const clusters: Cluster[] = [];
  for (const listing of allListings) {
    const cleanTitle = cleanCanonicalTitle(listing.title);
    const brand = inferBrand(cleanTitle, listing.brand);

    let bestCluster: Cluster | null = null;
    let bestConfidence = 0;

    for (const cluster of clusters) {
      const decision = matchListingLocal(
        { name: cluster.canonicalTitle, brand: cluster.brand },
        { title: cleanTitle }
      );
      if (decision.decision !== "reject" && decision.confidence > bestConfidence) {
        bestConfidence = decision.confidence;
        bestCluster = cluster;
      }
    }

    if (bestCluster && bestConfidence >= 65) {
      bestCluster.listings.push({ listing, confidence: bestConfidence });
      if (!bestCluster.primaryImage && listing.imageUrl) {
        bestCluster.primaryImage = listing.imageUrl;
      }
    } else {
      clusters.push({
        canonicalTitle: cleanTitle,
        brand,
        category: inferCategory(cleanTitle),
        primaryImage: listing.imageUrl,
        listings: [{ listing, confidence: 95 }],
      });
    }
  }

  let discoveredProducts = 0;
  let offersSaved = 0;
  let reviewsImported = 0;
  const productSlugs: string[] = [];
  const touchedVariants = new Set<string>();

  for (const cluster of clusters) {
    // Check if a product with the same normalized matchingKey already exists
    const baseKey = slugifyProduct(`${cluster.brand}-${cluster.canonicalTitle}`);
    const existingProduct = await Product.findOne({
      $or: [{ slug: baseKey }, { matchingKey: baseKey }],
    });

    let productDoc = existingProduct;
    if (!productDoc) {
      // Also check existing active products with strong AI match
      const candidates = await Product.find({
        brand: new RegExp(`^${cluster.brand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
        status: "active",
      })
        .limit(15)
        .lean();

      for (const cand of candidates) {
        const dec = matchListingLocal(
          { name: cand.name, brand: cand.brand, modelNumber: cand.modelNumber },
          { title: cluster.canonicalTitle }
        );
        if (dec.decision === "auto" || normalizeText(cand.name) === normalizeText(cluster.canonicalTitle)) {
          productDoc = await Product.findById(cand._id);
          break;
        }
      }
    }

    if (!productDoc) {
      const uniqueSuffix = crypto
        .createHash("sha1")
        .update(cluster.canonicalTitle)
        .digest("hex")
        .slice(0, 6);
      const slug = `${baseKey}`.slice(0, 80);
      const conflict = await Product.exists({ slug });
      const finalSlug = conflict ? `${slug}-${uniqueSuffix}` : slug;

      productDoc = await Product.create({
        name: cluster.canonicalTitle,
        slug: finalSlug,
        brand: cluster.brand,
        category: cluster.category,
        matchingKey: finalSlug,
        primaryImage: cluster.primaryImage,
        description: `${cluster.brand} ${cluster.canonicalTitle} — discovered via multi-platform live search.`,
        status: "active",
      });
      discoveredProducts += 1;
    } else if (!productDoc.primaryImage && cluster.primaryImage) {
      productDoc.primaryImage = cluster.primaryImage;
      await productDoc.save();
    }

    if (!productSlugs.includes(productDoc.slug)) {
      productSlugs.push(productDoc.slug);
    }

    // Find or create default variant
    let variantDoc = await ProductVariant.findOne({ productId: productDoc._id }).sort({
      createdAt: 1,
    });
    if (!variantDoc) {
      variantDoc = await ProductVariant.create({
        productId: productDoc._id,
        skuName: "Standard Edition",
        attributes: {},
      });
    }

    // Refine confidence with AI service if available
    const decisions = await matchListings(
      {
        id: variantDoc._id.toString(),
        name: productDoc.name,
        brand: productDoc.brand,
        skuName: variantDoc.skuName,
        modelNumber: productDoc.modelNumber,
      },
      cluster.listings.map((entry, idx) => ({
        id: `${idx}`,
        title: cleanCanonicalTitle(entry.listing.title),
      }))
    );

    for (let idx = 0; idx < cluster.listings.length; idx += 1) {
      const { listing, confidence: clusterConf } = cluster.listings[idx]!;
      const aiDec = decisions[idx];
      const finalConfidence = aiDec ? Math.max(aiDec.confidence, clusterConf) : clusterConf;

      const retailerDoc = await Retailer.findOneAndUpdate(
        { code: listing.retailerCode },
        {
          $setOnInsert: {
            code: listing.retailerCode,
            name: listing.retailerName ?? listing.retailerCode,
            baseUrl: originUrl(listing.url, listing.retailerDomain),
            sourceType: listing.dataSource,
            reliabilityScore: listing.isSimulated ? 0.85 : 0.92,
            isEnabled: true,
          },
          $set: {
            healthStatus: "healthy",
            lastCheckedAt: new Date(listing.fetchedAt),
          },
        },
        { upsert: true, new: true }
      );

      const externalProductId = externalIdFor(listing);
      const availability = listing.availability;

      const savedListing = await RetailerListing.findOneAndUpdate(
        { retailerId: retailerDoc._id, externalProductId },
        {
          $set: {
            variantId: variantDoc._id,
            retailerId: retailerDoc._id,
            externalProductId,
            title: listing.title,
            url: listing.url,
            imageUrl: listing.imageUrl,
            currentPrice: listing.currentPrice,
            originalPrice: listing.originalPrice ?? null,
            discountPercent: listing.discountPercentage ?? undefined,
            currency: "INR",
            sellerName: listing.sellerName,
            sellerRating: listing.sellerRating,
            productRating: listing.productRating ?? null,
            productRatingCount: listing.productRatingCount ?? null,
            ratingSource: listing.ratingSource ?? null,
            deliveryInfo: listing.deliveryInfo
              ? {
                  estimatedDays: listing.deliveryInfo,
                  freeDelivery: /free/i.test(listing.deliveryInfo),
                }
              : undefined,
            availability,
            matchConfidence: finalConfidence,
            matchStatus: finalConfidence >= 80 ? "auto_verified" : "pending_review",
            isSimulated: listing.isSimulated,
            lastVerifiedAt: new Date(listing.fetchedAt),
          },
        },
        { upsert: true, new: true }
      );

      offersSaved += 1;
      touchedVariants.add(variantDoc._id.toString());

      if (listing.currentPrice !== null) {
        const lastHist = await PriceHistory.findOne({
          variantId: variantDoc._id,
          retailerId: retailerDoc._id,
        })
          .sort({ recordedAt: -1 })
          .select("price availability")
          .lean();

        if (!lastHist || lastHist.price !== listing.currentPrice || lastHist.availability !== availability) {
          await PriceHistory.create({
            variantId: variantDoc._id,
            retailerId: retailerDoc._id,
            listingId: savedListing._id,
            price: listing.currentPrice,
            originalPrice: listing.originalPrice ?? null,
            availability,
            dataSource: listing.dataSource,
            verificationStatus: listing.isSimulated ? "simulated" : "verified",
            recordedAt: new Date(listing.fetchedAt),
          });
        }
      }
    }

    const reviewSamples = cluster.listings.flatMap(
      ({ listing }) => listing.reviewSamples ?? []
    );
    if (reviewSamples.length > 0) {
      const imported = await importReviewsForVariant(
        variantDoc._id.toString(),
        reviewSamples.map((review) => ({
          reviewText: review.text,
          rating: review.rating,
          source: review.source,
          reviewedAt: review.reviewedAt ? new Date(review.reviewedAt) : undefined,
        }))
      );
      reviewsImported += imported.imported;
    }
  }

  // Recompute min/max price ranges for updated variants
  for (const variantId of touchedVariants) {
    const validListings = await RetailerListing.find({
      variantId: new mongoose.Types.ObjectId(variantId),
      matchStatus: { $ne: "rejected" },
      currentPrice: { $ne: null },
      availability: { $in: ["in_stock", "limited", "unknown"] },
    })
      .select("currentPrice")
      .lean();

    const prices = validListings
      .map((l) => l.currentPrice)
      .filter((p): p is number => typeof p === "number");

    await ProductVariant.findByIdAndUpdate(variantId, {
      lowestCurrentPrice: prices.length > 0 ? Math.min(...prices) : undefined,
      highestCurrentPrice: prices.length > 0 ? Math.max(...prices) : undefined,
      lastUpdatedAt: new Date(),
    });
  }

  appCache.flushAll();

  return {
    query: cleanQuery,
    liveConfigured: liveProviders.length > 0,
    providersQueried,
    discoveredProducts,
    offersSaved,
    reviewsImported,
    productSlugs,
    message:
      offersSaved > 0
        ? `Fetched ${offersSaved} live offers across ${clusters.length} product group(s) and imported ${reviewsImported} new review samples.`
        : "No new offers found.",
  };
}
