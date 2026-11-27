import { z } from "zod";
import { PRODUCT_CATEGORIES } from "../models/Product.model.js";

export const productSearchQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  category: z.enum(PRODUCT_CATEGORIES).optional(),
  brand: z.string().trim().max(80).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  sort: z.enum(["relevance", "price_asc", "price_desc", "newest"]).default("relevance"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export const suggestionsQuerySchema = z.object({
  q: z.string().trim().min(1).max(100),
  limit: z.coerce.number().int().min(1).max(15).default(6),
});

export const productIdParamSchema = z.object({
  id: z.string().trim().min(1, "Product identifier is required"),
});

export const comparisonQuerySchema = z.object({
  variantId: z.string().trim().optional(),
});

export const liveSearchBodySchema = z.object({
  query: z.string().trim().min(2, "Search query must be at least 2 characters").max(120),
  includeSimulated: z.boolean().optional().default(false),
  includeReviews: z.boolean().optional().default(false),
});

export const adminCreateProductSchema = z.object({
  name: z.string().trim().min(2).max(250),
  brand: z.string().trim().min(1).max(100),
  category: z.enum(PRODUCT_CATEGORIES).default("Other"),
  modelNumber: z.string().trim().max(80).optional(),
  primaryImage: z.string().trim().url().optional().or(z.literal("")),
  description: z.string().trim().max(3000).optional(),
  skuName: z.string().trim().min(1).max(120).default("Standard Edition"),
  offers: z
    .array(
      z.object({
        retailerName: z.string().trim().min(1).max(80),
        title: z.string().trim().min(2).max(250).optional(),
        url: z.string().trim().url(),
        currentPrice: z.coerce.number().min(0),
        originalPrice: z.coerce.number().min(0).optional(),
        sellerName: z.string().trim().max(100).optional(),
        availability: z
          .enum(["in_stock", "out_of_stock", "limited", "unknown", "unavailable"])
          .default("in_stock"),
        isSimulated: z.boolean().default(false),
      })
    )
    .min(1, "Add at least one retailer offer"),
});
