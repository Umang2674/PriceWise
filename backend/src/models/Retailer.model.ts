import mongoose, { Document, Schema } from "mongoose";

export type RetailerSourceType =
  | "official_api"
  | "affiliate_feed"
  | "permitted_scrape"
  | "aggregator_api"
  | "mock";

export type RetailerHealthStatus = "healthy" | "degraded" | "unavailable";

export interface IRetailer extends Document {
  code: string;
  name: string;
  baseUrl: string;
  sourceType: RetailerSourceType;
  reliabilityScore: number;
  isEnabled: boolean;
  healthStatus: RetailerHealthStatus;
  lastCheckedAt?: Date;
  rateLimitPerMin: number;
  createdAt: Date;
  updatedAt: Date;
}

const retailerSchema = new Schema<IRetailer>(
  {
    code: {
      type: String,
      required: [true, "Retailer code is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: [true, "Retailer name is required"],
      trim: true,
    },
    baseUrl: {
      type: String,
      required: [true, "Retailer baseUrl is required"],
      trim: true,
    },
    sourceType: {
      type: String,
      enum: ["official_api", "affiliate_feed", "permitted_scrape", "aggregator_api", "mock"],
      required: true,
    },
    reliabilityScore: {
      type: Number,
      min: 0,
      max: 1,
      default: 0.85,
    },
    isEnabled: {
      type: Boolean,
      default: true,
    },
    healthStatus: {
      type: String,
      enum: ["healthy", "degraded", "unavailable"],
      default: "healthy",
    },
    lastCheckedAt: {
      type: Date,
    },
    rateLimitPerMin: {
      type: Number,
      min: 1,
      default: 30,
    },
  },
  {
    timestamps: true,
    collection: "retailers",
  }
);

retailerSchema.index({ isEnabled: 1, healthStatus: 1 });

export const Retailer = mongoose.model<IRetailer>("Retailers", retailerSchema);
