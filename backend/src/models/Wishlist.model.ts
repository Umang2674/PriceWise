import mongoose, { Document, Schema, Types } from "mongoose";

export interface IWishlist extends Document {
  userId: Types.ObjectId;
  variantId: Types.ObjectId;
  notes?: string;
  addedPrice?: number;
  createdAt: Date;
  updatedAt: Date;
}

const wishlistSchema = new Schema<IWishlist>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "Users",
      required: [true, "userId is required"],
    },
    variantId: {
      type: Schema.Types.ObjectId,
      ref: "ProductVariants",
      required: [true, "variantId is required"],
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    addedPrice: {
      type: Number,
      min: [0, "addedPrice cannot be negative"],
    },
  },
  {
    timestamps: true,
    collection: "wishlists",
  }
);

wishlistSchema.index({ userId: 1, variantId: 1 }, { unique: true });
wishlistSchema.index({ userId: 1, createdAt: -1 });

export const Wishlist = mongoose.model<IWishlist>("Wishlists", wishlistSchema);
