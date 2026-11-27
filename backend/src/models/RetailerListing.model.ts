import mongoose, { Document, Schema, Types } from "mongoose";

export type ListingAvailability =
  | "in_stock"
  | "out_of_stock"
  | "limited"
  | "unknown"
  | "unavailable";

export type MatchStatus =
  | "auto_verified"
  | "pending_review"
  | "admin_approved"
  | "rejected";

export interface IDeliveryInfo {
  cost?: number;
  estimatedDays?: string;
  freeDelivery: boolean;
}

export interface IRetailerListing extends Document {
  variantId: Types.ObjectId;
  retailerId: Types.ObjectId;
  externalProductId: string;
  title: string;
  url: string;
  imageUrl?: string;
  currentPrice: number | null;
  originalPrice?: number | null;
  discountPercent?: number;
  currency: string;
  sellerName?: string;
  sellerRating?: number;
  productRating?: number | null;
  productRatingCount?: number | null;
  ratingSource?: string | null;
  deliveryInfo?: IDeliveryInfo;
  availability: ListingAvailability;
  matchConfidence: number;
  matchStatus: MatchStatus;
  isSimulated: boolean;
  lastVerifiedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const retailerListingSchema = new Schema<IRetailerListing>(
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
    externalProductId: {
      type: String,
      required: [true, "externalProductId is required"],
      trim: true,
    },
    title: {
      type: String,
      required: [true, "Listing title is required"],
      trim: true,
    },
    url: {
      type: String,
      required: [true, "Listing URL is required"],
      trim: true,
    },
    imageUrl: {
      type: String,
      trim: true,
    },
    currentPrice: {
      type: Number,
      min: [0, "currentPrice cannot be negative"],
      default: null,
    },
    originalPrice: {
      type: Number,
      min: [0, "originalPrice cannot be negative"],
      default: null,
    },
    discountPercent: {
      type: Number,
      min: 0,
      max: 100,
    },
    currency: {
      type: String,
      default: "INR",
      uppercase: true,
      trim: true,
    },
    sellerName: {
      type: String,
      trim: true,
    },
    sellerRating: {
      type: Number,
      min: 0,
      max: 5,
    },
    productRating: {
      type: Number,
      min: 0,
      max: 5,
      default: null,
    },
    productRatingCount: {
      type: Number,
      min: 0,
      default: null,
    },
    ratingSource: {
      type: String,
      trim: true,
      default: null,
    },
    deliveryInfo: {
      cost: { type: Number, min: 0 },
      estimatedDays: { type: String, trim: true },
      freeDelivery: { type: Boolean, default: false },
    },
    availability: {
      type: String,
      enum: ["in_stock", "out_of_stock", "limited", "unknown", "unavailable"],
      required: true,
      default: "in_stock",
    },
    matchConfidence: {
      type: Number,
      min: 0,
      max: 100,
      default: 100,
    },
    matchStatus: {
      type: String,
      enum: ["auto_verified", "pending_review", "admin_approved", "rejected"],
      default: "auto_verified",
      index: true,
    },
    isSimulated: {
      type: Boolean,
      default: false,
    },
    lastVerifiedAt: {
      type: Date,
      required: [true, "lastVerifiedAt is required"],
      default: Date.now,
    },
  },
  {
    timestamps: true,
    collection: "retailerListings",
  }
);

retailerListingSchema.index({ retailerId: 1, externalProductId: 1 }, { unique: true });
retailerListingSchema.index({ variantId: 1, availability: 1, currentPrice: 1 });

export const RetailerListing = mongoose.model<IRetailerListing>(
  "RetailerListings",
  retailerListingSchema
);
