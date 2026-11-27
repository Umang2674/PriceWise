import { User } from "./User.model.js";
import { Product } from "./Product.model.js";
import { ProductVariant } from "./ProductVariant.model.js";
import { Retailer } from "./Retailer.model.js";
import { RetailerListing } from "./RetailerListing.model.js";
import { PriceHistory } from "./PriceHistory.model.js";
import { Wishlist } from "./Wishlist.model.js";
import { PriceAlert } from "./PriceAlert.model.js";
import { Notification } from "./Notification.model.js";
import { SearchHistory } from "./SearchHistory.model.js";
import { CollectionJob } from "./CollectionJob.model.js";
import { ProductMatchReview } from "./ProductMatchReview.model.js";
import { ProductReview } from "./ProductReview.model.js";

export {
  User,
  Product,
  ProductVariant,
  Retailer,
  RetailerListing,
  PriceHistory,
  Wishlist,
  PriceAlert,
  Notification,
  SearchHistory,
  CollectionJob,
  ProductMatchReview,
  ProductReview,
};

export * from "./User.model.js";
export * from "./Product.model.js";
export * from "./ProductVariant.model.js";
export * from "./Retailer.model.js";
export * from "./RetailerListing.model.js";
export * from "./PriceHistory.model.js";
export * from "./Wishlist.model.js";
export * from "./PriceAlert.model.js";
export * from "./Notification.model.js";
export * from "./SearchHistory.model.js";
export * from "./CollectionJob.model.js";
export * from "./ProductMatchReview.model.js";
export * from "./ProductReview.model.js";

export async function syncAllIndexes(): Promise<void> {
  await Promise.all([
    User.syncIndexes(),
    Product.syncIndexes(),
    ProductVariant.syncIndexes(),
    Retailer.syncIndexes(),
    RetailerListing.syncIndexes(),
    PriceHistory.syncIndexes(),
    Wishlist.syncIndexes(),
    PriceAlert.syncIndexes(),
    Notification.syncIndexes(),
    SearchHistory.syncIndexes(),
    CollectionJob.syncIndexes(),
    ProductMatchReview.syncIndexes(),
    ProductReview.syncIndexes(),
  ]);
}
