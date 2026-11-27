import mongoose from "mongoose";
import { PriceAlert, Product, ProductVariant } from "../models/index.js";
import { ApiError } from "../utils/apiError.js";

export async function listAlerts(userId: string) {
  const alerts = await PriceAlert.find({ userId }).sort({ createdAt: -1 }).lean();
  return Promise.all(
    alerts.map(async (alert) => {
      const variant = await ProductVariant.findById(alert.variantId).select("skuName productId").lean();
      const product = variant
        ? await Product.findById(variant.productId).select("name slug brand").lean()
        : null;
      return {
        id: alert._id.toString(),
        variantId: alert.variantId.toString(),
        targetPrice: alert.targetPrice,
        notifyEmail: alert.notifyEmail,
        status: alert.status,
        lastTriggeredPrice: alert.lastTriggeredPrice ?? null,
        lastTriggeredAt: alert.lastTriggeredAt ?? null,
        createdAt: alert.createdAt,
        variantName: variant?.skuName,
        product: product
          ? {
              id: product._id.toString(),
              name: product.name,
              slug: product.slug,
              brand: product.brand,
            }
          : null,
      };
    })
  );
}

export async function createAlert(
  userId: string,
  input: { variantId: string; targetPrice: number; notifyEmail?: boolean }
) {
  if (!mongoose.isValidObjectId(input.variantId)) {
    throw ApiError.badRequest("Invalid variant id");
  }
  if (!Number.isFinite(input.targetPrice) || input.targetPrice <= 0) {
    throw ApiError.badRequest("Target price must be greater than 0");
  }
  const variant = await ProductVariant.findById(input.variantId).lean();
  if (!variant) throw ApiError.notFound("Product variant not found");

  const existing = await PriceAlert.findOne({ userId, variantId: input.variantId });
  if (existing) {
    existing.targetPrice = input.targetPrice;
    existing.notifyEmail = input.notifyEmail ?? existing.notifyEmail;
    existing.status = "active";
    await existing.save();
    return existing.toObject();
  }

  const alert = await PriceAlert.create({
    userId,
    variantId: input.variantId,
    targetPrice: input.targetPrice,
    notifyEmail: input.notifyEmail ?? false,
    status: "active",
  });
  return alert.toObject();
}

export async function updateAlert(
  userId: string,
  alertId: string,
  input: { targetPrice?: number; notifyEmail?: boolean; status?: "active" | "paused" }
) {
  if (!mongoose.isValidObjectId(alertId)) throw ApiError.badRequest("Invalid alert id");
  if (input.targetPrice !== undefined && input.targetPrice <= 0) {
    throw ApiError.badRequest("Target price must be greater than 0");
  }
  const alert = await PriceAlert.findOne({ _id: alertId, userId });
  if (!alert) throw ApiError.notFound("Price alert not found");
  if (input.targetPrice !== undefined) alert.targetPrice = input.targetPrice;
  if (input.notifyEmail !== undefined) alert.notifyEmail = input.notifyEmail;
  if (input.status) alert.status = input.status;
  await alert.save();
  return alert.toObject();
}

export async function deleteAlert(userId: string, alertId: string) {
  if (!mongoose.isValidObjectId(alertId)) throw ApiError.badRequest("Invalid alert id");
  const deleted = await PriceAlert.findOneAndDelete({ _id: alertId, userId });
  if (!deleted) throw ApiError.notFound("Price alert not found");
  return { id: deleted._id.toString() };
}
