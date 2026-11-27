import { Request, Response } from "express";
import * as productService from "../services/product.service.js";
import { searchLiveAcrossPlatforms } from "../services/liveSearch.service.js";
import { getPriceHistory, getPriceSummary, type PriceRangeKey } from "../services/priceHistory.service.js";
import { getVariantRecommendations } from "../services/recommendation.service.js";
import {
  getProductReviewComparison as buildProductReviewComparison,
} from "../services/productReview.service.js";
import { providerRegistry } from "../providers/ProviderRegistry.js";
import { sendPaginated, sendSuccess } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const listOrSearchProducts = asyncHandler(async (req: Request, res: Response) => {
  const query = req.query as unknown as productService.ProductSearchParams;
  let result = await productService.searchProducts(query, req.user?.id);

  // If user searched for an item not yet in DB and live API providers are configured,
  // automatically query live platforms and re-run search once.
  if (
    query.q &&
    query.q.trim().length >= 2 &&
    result.items.length === 0 &&
    providerRegistry.getLiveProviders().length > 0
  ) {
    await searchLiveAcrossPlatforms(query.q.trim());
    result = await productService.searchProducts(query, req.user?.id);
  }

  res.status(200).json({
    success: true,
    data: result.items,
    facets: result.facets,
    meta: result.meta,
  });
});

export const getProvidersStatus = asyncHandler(async (_req: Request, res: Response) => {
  sendSuccess(res, providerRegistry.getStatusSummary());
});

export const triggerLiveSearch = asyncHandler(async (req: Request, res: Response) => {
  const { query, includeSimulated, includeReviews } = req.body as {
    query: string;
    includeSimulated?: boolean;
    includeReviews?: boolean;
  };
  const summary = await searchLiveAcrossPlatforms(query, {
    includeSimulated,
    includeReviews,
  });
  sendSuccess(res, summary, 200, summary.message);
});

export const getSuggestions = asyncHandler(async (req: Request, res: Response) => {
  const q = String(req.query.q || "");
  const limit = Number(req.query.limit || 6);
  const suggestions = await productService.getSearchSuggestions(q, limit);
  sendSuccess(res, { suggestions });
});

export const getRecentSearches = asyncHandler(async (req: Request, res: Response) => {
  const searches = await productService.getRecentSearches(req.user!.id);
  sendSuccess(res, { searches });
});

export const getProductById = asyncHandler(async (req: Request, res: Response) => {
  const variantId =
    typeof req.query.variantId === "string" ? req.query.variantId : undefined;
  const details = await productService.getProductDetails(String(req.params.id), variantId);
  sendSuccess(res, details);
});

export const getProductPriceHistory = asyncHandler(async (req: Request, res: Response) => {
  const variantId = typeof req.query.variantId === "string" ? req.query.variantId : undefined;
  const range = (req.query.range as PriceRangeKey) || "30d";
  const history = await getPriceHistory(String(req.params.id), range, variantId);
  sendSuccess(res, history);
});

export const getProductPriceSummary = asyncHandler(async (req: Request, res: Response) => {
  const variantId = typeof req.query.variantId === "string" ? req.query.variantId : undefined;
  const summary = await getPriceSummary(String(req.params.id), variantId);
  sendSuccess(res, summary);
});

export const getProductRecommendations = asyncHandler(async (req: Request, res: Response) => {
  const variantId = typeof req.query.variantId === "string" ? req.query.variantId : undefined;
  const recommendations = await getVariantRecommendations(String(req.params.id), variantId);
  sendSuccess(res, recommendations);
});

export const getProductReviewComparison = asyncHandler(
  async (req: Request, res: Response) => {
    const variantId =
      typeof req.query.variantId === "string" ? req.query.variantId : undefined;
    const comparison = await buildProductReviewComparison(
      String(req.params.id),
      variantId
    );
    sendSuccess(res, comparison);
  }
);

export const getProductComparison = asyncHandler(async (req: Request, res: Response) => {
  const variantId =
    typeof req.query.variantId === "string" ? req.query.variantId : undefined;
  const comparison = await productService.getProductComparison(
    String(req.params.id),
    variantId
  );
  sendSuccess(res, comparison);
});

export { sendPaginated };
