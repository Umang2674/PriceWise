import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import { RetailerListing } from "../models/index.js";
import { getDashboardOverview } from "../services/dashboard.service.js";
import { scoreOffers } from "../services/recommendation.service.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();

router.get(
  "/overview",
  requireAuth,
  asyncHandler(async (req, res) => {
    const overview = await getDashboardOverview(req.user!.id);
    sendSuccess(res, overview);
  })
);

router.get(
  "/recommendations",
  requireAuth,
  asyncHandler(async (_req, res) => {
    const listings = await RetailerListing.find({
      matchStatus: { $in: ["auto_verified", "admin_approved"] },
      availability: { $in: ["in_stock", "limited"] },
      currentPrice: { $ne: null },
    })
      .sort({ discountPercent: -1 })
      .limit(8)
      .populate("retailerId", "name reliabilityScore")
      .lean();

    const offers = listings.map((listing) => {
      const retailer = listing.retailerId as unknown as { name?: string; reliabilityScore?: number };
      return {
        listingId: listing._id.toString(),
        retailerName: retailer?.name ?? "Retailer",
        currentPrice: listing.currentPrice,
        discountPercent: listing.discountPercent ?? null,
        availability: listing.availability,
        matchStatus: listing.matchStatus,
        matchConfidence: listing.matchConfidence,
        sellerRating: listing.sellerRating ?? null,
        reliabilityScore: retailer?.reliabilityScore ?? 0.8,
        isSimulated: listing.isSimulated,
      };
    });

    sendSuccess(res, {
      ...scoreOffers(offers),
      offers: offers.map((offer) => ({
        listingId: offer.listingId,
        title: listings.find((listing) => listing._id.toString() === offer.listingId)?.title,
        retailerName: offer.retailerName,
        currentPrice: offer.currentPrice,
        isSimulated: offer.isSimulated,
      })),
    });
  })
);

export default router;
