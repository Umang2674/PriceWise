import mongoose from "mongoose";
import { Notification } from "../models/index.js";
import { ApiError } from "../utils/apiError.js";

export async function listNotifications(userId: string) {
  const items = await Notification.find({ userId }).sort({ createdAt: -1 }).limit(50).lean();
  return items.map((item) => ({
    id: item._id.toString(),
    type: item.type,
    title: item.title,
    message: item.message,
    isRead: item.isRead,
    variantId: item.variantId?.toString(),
    alertId: item.alertId?.toString(),
    createdAt: item.createdAt,
  }));
}

export async function markNotificationRead(userId: string, notificationId: string) {
  if (!mongoose.isValidObjectId(notificationId)) {
    throw ApiError.badRequest("Invalid notification id");
  }
  const item = await Notification.findOneAndUpdate(
    { _id: notificationId, userId },
    { isRead: true },
    { new: true }
  ).lean();
  if (!item) throw ApiError.notFound("Notification not found");
  return { id: item._id.toString(), isRead: item.isRead };
}

export async function markAllNotificationsRead(userId: string) {
  const result = await Notification.updateMany({ userId, isRead: false }, { isRead: true });
  return { modifiedCount: result.modifiedCount };
}
