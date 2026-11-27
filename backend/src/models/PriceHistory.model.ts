import mongoose, { Document, Schema, Types } from "mongoose";
import { RetailerSourceType } from "./Retailer.model.js";
import { ListingAvailability } from "./RetailerListing.model.js";

export type VerificationStatus = "verified" | "unverified" | "simulated";

export interface IPriceHistory extends Document {
  variantId: Types.ObjectId;
  retailerId: Types.ObjectId;
  listingId: Types.ObjectId;
  price: number;
  originalPrice?: number | null;
  availability: ListingAvailability;
  dataSource: RetailerSourceType;
  verificationStatus: VerificationStatus;
  recordedAt: Date;
  createdAt: Date;
}

const priceHistorySchema = new Schema<IPriceHistory>(
  {
    variantId: {
      type: Schema.Types.ObjectId,
      ref: "ProductVariants",
      required: [true, "variantId is required"],
    },
    retailerId: {
      type: Schema.Types.ObjectId,
      ref: "Retailers",
      required: [true, "retailerId is required"],
    },
    listingId: {
      type: Schema.Types.ObjectId,
      ref: "RetailerListings",
      required: [true, "listingId is required"],
    },
    price: {
      type: Number,
      required: [true, "Observed price is required"],
      min: [0, "Price cannot be negative"],
    },
    originalPrice: {
      type: Number,
      min: [0, "Original price cannot be negative"],
      default: null,
    },
    availability: {
      type: String,
      enum: ["in_stock", "out_of_stock", "limited", "unknown", "unavailable"],
      required: true,
    },
    dataSource: {
      type: String,
      enum: ["official_api", "affiliate_feed", "permitted_scrape", "aggregator_api", "mock"],
      required: true,
    },
    verificationStatus: {
      type: String,
      enum: ["verified", "unverified", "simulated"],
      required: true,
      default: "verified",
    },
    recordedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: "priceHistory",
  }
);

priceHistorySchema.index({ variantId: 1, recordedAt: -1 });
priceHistorySchema.index({ variantId: 1, retailerId: 1, recordedAt: -1 });
priceHistorySchema.index({ listingId: 1, recordedAt: -1 });

export const PriceHistory = mongoose.model<IPriceHistory>(
  "PriceHistory",
  priceHistorySchema
);
