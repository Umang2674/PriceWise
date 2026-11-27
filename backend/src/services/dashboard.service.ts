import mongoose from "mongoose";
import {
  CollectionJob,
  Notification,
  PriceAlert,
  PriceHistory,
  Product,
  ProductMatchReview,
  ProductVariant,
  RetailerListing,
  SearchHistory,
  User,
  Wishlist,
} from "../models/index.js";

export async function getDashboardOverview(userId: string) {
  const userObjectId = new mongoose.Types.ObjectId(userId);
  const [wishlistCount, activeAlerts, unreadNotifications, recentSearches, wishlist, alerts] =
    await Promise.all([
      Wishlist.countDocuments({ userId }),
      PriceAlert.countDocuments({ userId, status: "active" }),
      Notification.countDocuments({ userId, isRead: false }),
      SearchHistory.find({ userId }).sort({ createdAt: -1 }).limit(6).lean(),
      Wishlist.find({ userId }).lean(),
      PriceAlert.find({ userId }).select("variantId").lean(),
    ]);

  const trackedIds = new Set<string>([
    ...wishlist.map((item) => item.variantId.toString()),
    ...alerts.map((item) => item.variantId.toString()),
  ]);

  const drops = [];
  for (const item of wishlist) {
    const history = await PriceHistory.find({ variantId: item.variantId })
      .sort({ recordedAt: -1 })
      .limit(2)
      .lean();
    if (history.length < 2) continue;
    const latest = history[0]!;
    const previous = history[1]!;
    if (latest.price < previous.price) {
      const variant = await ProductVariant.findById(item.variantId).lean();
      const product = variant ? await Product.findById(variant.productId).select("name slug").lean() : null;
      drops.push({
        variantId: item.variantId.toString(),
        productName: product?.name,
        slug: product?.slug,
        previousPrice: previous.price,
        currentPrice: latest.price,
        changePercent: Math.round(((latest.price - previous.price) / previous.price) * 1000) / 10,
        simulated: latest.verificationStatus === "simulated",
      });
    }
  }

  const deals = await RetailerListing.find({
    matchStatus: { $ne: "rejected" },
    availability: { $in: ["in_stock", "limited"] },
    currentPrice: { $ne: null },
    discountPercent: { $gte: 5 },
  })
    .sort({ discountPercent: -1 })
    .limit(4)
    .populate("variantId", "skuName productId")
    .populate("retailerId", "name")
    .lean();

  return {
    trackedProducts: trackedIds.size,
    wishlistCount,
    activeAlerts,
    unreadNotifications,
    recentSearches: recentSearches.map((search) => ({
      query: search.query,
      resultCount: search.resultCount,
      createdAt: search.createdAt,
    })),
    priceDrops: drops.slice(0, 6),
    featuredDeals: deals.map((deal) => {
      const variant = deal.variantId as unknown as { skuName?: string; productId?: mongoose.Types.ObjectId };
      const retailer = deal.retailerId as unknown as { name?: string };
      return {
        listingId: deal._id.toString(),
        title: deal.title,
        currentPrice: deal.currentPrice,
        discountPercent: deal.discountPercent ?? null,
        retailerName: retailer?.name ?? "Retailer",
        variantName: variant?.skuName,
        productId: variant?.productId?.toString(),
        isSimulated: deal.isSimulated,
      };
    }),
    userId: userObjectId.toString(),
  };
}

export async function getAdminAnalytics() {
  const [users, products, listings, failedJobs, pendingReviews, simulatedListings] = await Promise.all([
    User.countDocuments(),
    Product.countDocuments({ status: "active" }),
    RetailerListing.countDocuments(),
    CollectionJob.countDocuments({ status: "failed" }),
    ProductMatchReview.countDocuments({ reviewStatus: "pending" }),
    RetailerListing.countDocuments({ isSimulated: true }),
  ]);

  return {
    users,
    activeProducts: products,
    listings,
    failedJobs,
    pendingReviews,
    simulatedListings,
    simulatedShare: listings === 0 ? 0 : Math.round((simulatedListings / listings) * 100),
  };
}
