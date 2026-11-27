import { z } from "zod";

export const objectIdSchema = z.string().regex(/^[a-fA-F0-9]{24}$/, "Expected a MongoDB id");

export const wishlistCreateSchema = z.object({
  variantId: objectIdSchema,
  notes: z.string().trim().max(500).optional(),
});

export const alertCreateSchema = z.object({
  variantId: objectIdSchema,
  targetPrice: z.coerce.number().positive("Target price must be greater than 0"),
  notifyEmail: z.boolean().optional(),
});

export const alertUpdateSchema = z
  .object({
    targetPrice: z.coerce.number().positive("Target price must be greater than 0").optional(),
    notifyEmail: z.boolean().optional(),
    status: z.enum(["active", "paused"]).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update");

export const priceRangeQuerySchema = z.object({
  range: z.enum(["7d", "30d", "90d", "180d", "365d"]).default("30d"),
  variantId: z.string().trim().optional(),
});

export const matchReviewUpdateSchema = z.object({
  action: z.enum(["approve", "reject", "reassign"]),
  variantId: objectIdSchema.optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const adminUserUpdateSchema = z.object({
  role: z.enum(["user", "admin"]).optional(),
  isActive: z.boolean().optional(),
});
