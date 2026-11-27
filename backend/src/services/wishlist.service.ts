import mongoose from "mongoose";
import { Product, ProductVariant, RetailerListing, Wishlist } from "../models/index.js";
import { ApiError } from "../utils/apiError.js";

async function variantSnapshot(variantId: mongoose.Types.ObjectId) {
  const variant = await ProductVariant.findById(variantId).lean();
  if (!variant) return null;
  const product = await Product.findById(variant.productId)
    .select("name slug brand category primaryImage")
    .lean();
  const listing = await RetailerListing.findOne({
    variantId,
    matchStatus: { $ne: "rejected" },
    currentPrice: { $ne: null },
    availability: { $in: ["in_stock", "limited"] },
  })
    .sort({ currentPrice: 1 })
    .select("currentPrice isSimulated lastVerifiedAt")
    .lean();

  return {
    variantId: variantId.toString(),
    skuName: variant.skuName,
    product: product
      ? {
          id: product._id.toString(),
          name: product.name,
          slug: product.slug,
          brand: product.brand,
          category: product.category,
          primaryImage: product.primaryImage,
        }
      : null,
    currentPrice: listing?.currentPrice ?? variant.lowestCurrentPrice ?? null,
    isSimulated: listing?.isSimulated ?? false,
    lastVerifiedAt: listing?.lastVerifiedAt,
  };
}

export async function listWishlist(userId: string) {
  const items = await Wishlist.find({ userId }).sort({ createdAt: -1 }).lean();
  const detailed = await Promise.all(
    items.map(async (item) => ({
      id: item._id.toString(),
      notes: item.notes,
      addedPrice: item.addedPrice ?? null,
      createdAt: item.createdAt,
      ...(await variantSnapshot(item.variantId)),
    }))
  );
  return detailed;
}

export async function addWishlistItem(userId: string, variantId: string, notes?: string) {
  if (!mongoose.isValidObjectId(variantId)) throw ApiError.badRequest("Invalid variant id");
  const variant = await ProductVariant.findById(variantId).lean();
  if (!variant) throw ApiError.notFound("Product variant not found");

  const existing = await Wishlist.findOne({ userId, variantId }).lean();
  if (existing) throw ApiError.conflict("This product is already on your wishlist");

  const snapshot = await variantSnapshot(variant._id);
  const item = await Wishlist.create({
    userId,
    variantId,
    notes,
    addedPrice: snapshot?.currentPrice ?? undefined,
  });

  return {
    id: item._id.toString(),
    notes: item.notes,
    addedPrice: item.addedPrice ?? null,
    createdAt: item.createdAt,
    ...snapshot,
  };
}

export async function removeWishlistItem(userId: string, wishlistId: string) {
  if (!mongoose.isValidObjectId(wishlistId)) throw ApiError.badRequest("Invalid wishlist id");
  const deleted = await Wishlist.findOneAndDelete({ _id: wishlistId, userId });
  if (!deleted) throw ApiError.notFound("Wishlist item not found");
  return { id: deleted._id.toString() };
}
