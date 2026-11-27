import mongoose, { Document, Schema, Types } from "mongoose";

export type MatchReviewStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "reassigned";

export interface IMatchSignalBreakdown {
  tfidfScore: number;
  embeddingScore: number;
  attributeScore: number;
  matchedAttrs: string[];
  mismatchedAttrs: string[];
}

export interface IProductMatchReview extends Document {
  listingId: Types.ObjectId;
  candidateVariantId: Types.ObjectId;
  confidenceScore: number;
  signalBreakdown: IMatchSignalBreakdown;
  reviewStatus: MatchReviewStatus;
  reassignedVariantId?: Types.ObjectId;
  reviewedBy?: Types.ObjectId;
  reviewedAt?: Date;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const productMatchReviewSchema = new Schema<IProductMatchReview>(
  {
    listingId: {
      type: Schema.Types.ObjectId,
      ref: "RetailerListings",
      required: [true, "listingId is required"],
    },
    candidateVariantId: {
      type: Schema.Types.ObjectId,
      ref: "ProductVariants",
      required: [true, "candidateVariantId is required"],
    },
    confidenceScore: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    signalBreakdown: {
      tfidfScore: { type: Number, min: 0, max: 1, default: 0 },
      embeddingScore: { type: Number, min: 0, max: 1, default: 0 },
      attributeScore: { type: Number, min: 0, max: 1, default: 0 },
      matchedAttrs: { type: [String], default: [] },
      mismatchedAttrs: { type: [String], default: [] },
    },
    reviewStatus: {
      type: String,
      enum: ["pending", "approved", "rejected", "reassigned"],
      default: "pending",
    },
    reassignedVariantId: {
      type: Schema.Types.ObjectId,
      ref: "ProductVariants",
    },
    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: "Users",
    },
    reviewedAt: {
      type: Date,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
  },
  {
    timestamps: true,
    collection: "productMatchReviews",
  }
);

productMatchReviewSchema.index({ reviewStatus: 1, confidenceScore: 1 });
productMatchReviewSchema.index({ listingId: 1 });

export const ProductMatchReview = mongoose.model<IProductMatchReview>(
  "ProductMatchReviews",
  productMatchReviewSchema
);
