import mongoose, { Document, Schema, Types } from "mongoose";

export type NotificationType = "price_drop" | "target_reached" | "system";

export interface INotification extends Document {
  userId: Types.ObjectId;
  alertId?: Types.ObjectId;
  variantId?: Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  eventKey?: string;
  isRead: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "Users",
      required: [true, "userId is required"],
    },
    alertId: {
      type: Schema.Types.ObjectId,
      ref: "PriceAlerts",
    },
    variantId: {
      type: Schema.Types.ObjectId,
      ref: "ProductVariants",
    },
    type: {
      type: String,
      enum: ["price_drop", "target_reached", "system"],
      required: true,
    },
    title: {
      type: String,
      required: [true, "Notification title is required"],
      trim: true,
      maxlength: 200,
    },
    message: {
      type: String,
      required: [true, "Notification message is required"],
      trim: true,
      maxlength: 1000,
    },
    eventKey: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
    },
    isRead: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    collection: "notifications",
  }
);

notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });

export const Notification = mongoose.model<INotification>(
  "Notifications",
  notificationSchema
);
