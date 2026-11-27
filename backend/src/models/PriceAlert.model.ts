import mongoose, { Document, Schema, Types } from "mongoose";

export type PriceAlertStatus = "active" | "triggered" | "paused" | "expired";

export interface IPriceAlert extends Document {
  userId: Types.ObjectId;
  variantId: Types.ObjectId;
  targetPrice: number;
  notifyEmail: boolean;
  status: PriceAlertStatus;
  lastTriggeredPrice?: number;
  lastTriggeredAt?: Date;
  lastTriggeredListingId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const priceAlertSchema = new Schema<IPriceAlert>(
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
    targetPrice: {
      type: Number,
      required: [true, "targetPrice is required"],
      validate: {
        validator: (val: number) => typeof val === "number" && val > 0,
        message: "targetPrice must be greater than 0",
      },
    },
    notifyEmail: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ["active", "triggered", "paused", "expired"],
      default: "active",
    },
    lastTriggeredPrice: {
      type: Number,
      min: 0,
    },
    lastTriggeredAt: {
      type: Date,
    },
    lastTriggeredListingId: {
      type: Schema.Types.ObjectId,
      ref: "RetailerListings",
    },
  },
  {
    timestamps: true,
    collection: "priceAlerts",
  }
);

priceAlertSchema.index({ userId: 1, status: 1 });
priceAlertSchema.index({ variantId: 1, status: 1, targetPrice: 1 });
priceAlertSchema.index({ userId: 1, variantId: 1 }, { unique: true });

export const PriceAlert = mongoose.model<IPriceAlert>("PriceAlerts", priceAlertSchema);
