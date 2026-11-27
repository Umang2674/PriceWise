import mongoose, { Document, Schema, Types } from "mongoose";

export interface IProductReview extends Document {
  variantId: Types.ObjectId;
  reviewText: string;
  rating: number;
  source: string;
  reviewedAt?: Date;
  contentHash: string;
  createdAt: Date;
  updatedAt: Date;
}

const productReviewSchema = new Schema<IProductReview>(
  {
    variantId: {
      type: Schema.Types.ObjectId,
      ref: "ProductVariants",
      required: true,
      index: true,
    },
    reviewText: {
      type: String,
      required: true,
      trim: true,
      maxlength: 3000,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    source: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    reviewedAt: {
      type: Date,
    },
    contentHash: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },
  },
  {
    timestamps: true,
    collection: "productReviews",
  }
);

productReviewSchema.index({ variantId: 1, reviewedAt: -1 });

export const ProductReview = mongoose.model<IProductReview>(
  "ProductReviews",
  productReviewSchema
);
