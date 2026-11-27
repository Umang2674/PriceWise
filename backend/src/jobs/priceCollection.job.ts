/**
 * Scheduled price collection.
 *
 * Each enabled retailer is collected independently. Listings are accepted only
 * after the matcher agrees they are the same variant. Incompatible storage,
 * RAM, or brand conflicts are discarded so a bad source cannot overwrite a
 * verified catalog row. Prices are recorded only when the value or stock
 * status changes.
 */

import crypto from "node:crypto";
import cron from "node-cron";
import mongoose from "mongoose";
import { env } from "../config/env.js";
import {
  CollectionJob,
  PriceHistory,
  ProductVariant,
  Retailer,
  RetailerListing,
  type IRetailer,
} from "../models/index.js";
import { providerRegistry } from "../providers/ProviderRegistry.js";
import type { ProviderListing } from "../providers/IRetailerProvider.js";
import { matchListings, type MatchDecision } from "../services/matching.service.js";
import { appCache } from "../utils/cache.js";

export interface CollectionStats {
  variantsProcessed: number;
  listingsUpserted: number;
  priceObservationsAdded: number;
  rejectedMatches: number;
  providerErrors: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function externalIdFor(listing: ProviderListing): string {
  const hash = crypto.createHash("sha1").update(listing.url).digest("hex").slice(0, 16);
  return `${listing.retailerCode}:${hash}`;
}

function deliveryInfo(listing: ProviderListing) {
  if (!listing.deliveryInfo) return undefined;
  return {
    estimatedDays: listing.deliveryInfo,
    freeDelivery: /free/i.test(listing.deliveryInfo),
  };
}

async function priceChanged(
  variantId: mongoose.Types.ObjectId,
  retailerId: mongoose.Types.ObjectId,
  price: number | null,
  availability: string
): Promise<boolean> {
  const last = await PriceHistory.findOne({ variantId, retailerId })
    .sort({ recordedAt: -1 })
    .select("price availability")
    .lean();
  if (!last) return price !== null;
  return last.price !== price || last.availability !== availability;
}

async function refreshVariantPriceRange(variantId: mongoose.Types.ObjectId): Promise<void> {
  const listings = await RetailerListing.find({
    variantId,
    matchStatus: { $ne: "rejected" },
    currentPrice: { $ne: null },
    availability: { $in: ["in_stock", "limited"] },
  })
    .select("currentPrice")
    .lean();

  const prices = listings
    .map((listing) => listing.currentPrice)
    .filter((price): price is number => typeof price === "number");

  await ProductVariant.findByIdAndUpdate(variantId, {
    lowestCurrentPrice: prices.length ? Math.min(...prices) : undefined,
    highestCurrentPrice: prices.length ? Math.max(...prices) : undefined,
    lastUpdatedAt: new Date(),
  });
}

async function upsertMatchedListing(
  variantId: mongoose.Types.ObjectId,
  retailerId: mongoose.Types.ObjectId,
  listing: ProviderListing,
  decision: MatchDecision,
  jobId: mongoose.Types.ObjectId
): Promise<"upserted" | "history" | "skipped"> {
  const externalProductId = externalIdFor(listing);
  const existing = await RetailerListing.findOne({ retailerId, externalProductId });

  if (
    existing &&
    existing.variantId.toString() !== variantId.toString() &&
    (existing.matchStatus === "admin_approved" || existing.matchStatus === "auto_verified")
  ) {
    return "skipped";
  }

  const matchStatus = decision.decision === "auto" ? "auto_verified" : "pending_review";
  const saved = await RetailerListing.findOneAndUpdate(
    { retailerId, externalProductId },
    {
      $set: {
        variantId,
        retailerId,
        externalProductId,
        title: listing.title,
        url: listing.url,
        imageUrl: listing.imageUrl,
        currentPrice: listing.currentPrice,
        originalPrice: listing.originalPrice ?? null,
        discountPercent: listing.discountPercentage ?? undefined,
        currency: "INR",
        sellerName: listing.sellerName,
        deliveryInfo: deliveryInfo(listing),
        availability: listing.availability === "unknown" ? "unavailable" : listing.availability,
        matchConfidence: decision.confidence,
        matchStatus,
        isSimulated: listing.isSimulated,
        lastVerifiedAt: new Date(listing.fetchedAt),
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  if (decision.decision === "review") {
    const { ProductMatchReview } = await import("../models/index.js");
    const openReview = await ProductMatchReview.findOne({
      listingId: saved._id,
      reviewStatus: "pending",
    });
    if (!openReview) {
      await ProductMatchReview.create({
        listingId: saved._id,
        candidateVariantId: variantId,
        confidenceScore: decision.confidence,
        signalBreakdown: decision.signals,
        reviewStatus: "pending",
      });
    }
  }

  let wroteHistory = false;
  const availability = listing.availability === "unknown" ? "unavailable" : listing.availability;
  if (
    listing.currentPrice !== null &&
    (await priceChanged(variantId, retailerId, listing.currentPrice, availability))
  ) {
    await PriceHistory.create({
      variantId,
      retailerId,
      listingId: saved._id,
      price: listing.currentPrice,
      originalPrice: listing.originalPrice ?? null,
      availability,
      dataSource: listing.dataSource,
      verificationStatus: listing.isSimulated ? "simulated" : "verified",
      recordedAt: new Date(listing.fetchedAt),
    });
    wroteHistory = true;
  }

  void jobId;
  return wroteHistory ? "history" : "upserted";
}

export async function runPriceCollection(): Promise<CollectionStats> {
  const stats: CollectionStats = {
    variantsProcessed: 0,
    listingsUpserted: 0,
    priceObservationsAdded: 0,
    rejectedMatches: 0,
    providerErrors: 0,
  };

  const retailers = await Retailer.find({ isEnabled: true }).lean<IRetailer[]>();
  const activeRetailers = retailers.filter((retailer) => providerRegistry.get(retailer.code));

  const variants = await ProductVariant.find()
    .populate("productId", "name brand modelNumber")
    .limit(50)
    .lean();

  for (const retailer of activeRetailers) {
    const provider = providerRegistry.get(retailer.code);
    if (!provider) continue;

    const started = Date.now();
    const job = await CollectionJob.create({
      retailerId: retailer._id,
      jobType: "scheduled_sync",
      queryOrTarget: "tracked-catalog",
      status: "running",
      startedAt: new Date(),
      attemptCount: 1,
    });

    let itemsFetched = 0;
    let itemsUpdated = 0;
    let errorMessage: string | undefined;

    try {
      for (const variant of variants) {
        stats.variantsProcessed += 1;
        const product = variant.productId as unknown as {
          name?: string;
          brand?: string;
          modelNumber?: string;
        } | null;
        const query = [product?.brand, product?.name, variant.skuName, product?.modelNumber]
          .filter(Boolean)
          .join(" ")
          .slice(0, 200);

        const result = await provider.fetchListings(query, 5);
        if (!result.success) {
          stats.providerErrors += 1;
          errorMessage = result.error ?? "Provider returned an unsuccessful result";
          await Retailer.findByIdAndUpdate(retailer._id, {
            healthStatus: "degraded",
            lastCheckedAt: new Date(),
          });
          continue;
        }

        itemsFetched += result.listings.length;
        const decisions = await matchListings(
          {
            id: String(variant._id),
            name: product?.name ?? variant.skuName,
            brand: product?.brand,
            skuName: variant.skuName,
            modelNumber: product?.modelNumber,
            attributes: {
              ram: variant.attributes?.ram,
              storage: variant.attributes?.storage,
              color: variant.attributes?.color,
            },
          },
          result.listings.map((listing, index) => ({
            id: `${retailer.code}-${index}`,
            title: listing.title,
          }))
        );

        for (let index = 0; index < result.listings.length; index += 1) {
          const listing = result.listings[index]!;
          const decision = decisions[index] ?? {
            confidence: 0,
            decision: "reject" as const,
            signals: {
              tfidfScore: 0,
              embeddingScore: 0,
              attributeScore: 0,
              matchedAttrs: [],
              mismatchedAttrs: ["matcher"],
            },
            source: "local-fallback" as const,
          };
          if (decision.decision === "reject") {
            stats.rejectedMatches += 1;
            continue;
          }
          const outcome = await upsertMatchedListing(
            variant._id as mongoose.Types.ObjectId,
            retailer._id as mongoose.Types.ObjectId,
            listing,
            decision,
            job._id as mongoose.Types.ObjectId
          );
          if (outcome === "skipped") continue;
          itemsUpdated += 1;
          stats.listingsUpserted += 1;
          if (outcome === "history") stats.priceObservationsAdded += 1;
        }

        await refreshVariantPriceRange(variant._id as mongoose.Types.ObjectId);
        if (env.NODE_ENV !== "test") {
          await sleep(Math.min(250, Math.ceil(60000 / Math.max(retailer.rateLimitPerMin, 1))));
        }
      }

      await Retailer.findByIdAndUpdate(retailer._id, {
        healthStatus: errorMessage ? "degraded" : "healthy",
        lastCheckedAt: new Date(),
      });
      await CollectionJob.findByIdAndUpdate(job._id, {
        status: errorMessage ? "partial" : "completed",
        itemsFetched,
        itemsUpdated,
        finishedAt: new Date(),
        durationMs: Date.now() - started,
        errorMessage,
      });
    } catch (err) {
      stats.providerErrors += 1;
      await CollectionJob.findByIdAndUpdate(job._id, {
        status: "failed",
        itemsFetched,
        itemsUpdated,
        finishedAt: new Date(),
        durationMs: Date.now() - started,
        errorMessage: err instanceof Error ? err.message : String(err),
      });
      await Retailer.findByIdAndUpdate(retailer._id, {
        healthStatus: "unavailable",
        lastCheckedAt: new Date(),
      });
    }
  }

  appCache.flushAll();
  return stats;
}

let collectionTask: cron.ScheduledTask | null = null;

export function startPriceCollectionJob(): void {
  if (collectionTask) return;
  const schedule = env.COLLECTION_CRON_SCHEDULE;
  collectionTask = cron.schedule(schedule, async () => {
    try {
      const stats = await runPriceCollection();
      console.log("[priceCollection] completed", stats);
    } catch (err) {
      console.error("[priceCollection] failed", err);
    }
  });
  console.log(`[priceCollection] scheduled "${schedule}"`);
}

export function stopPriceCollectionJob(): void {
  collectionTask?.stop();
  collectionTask = null;
}
