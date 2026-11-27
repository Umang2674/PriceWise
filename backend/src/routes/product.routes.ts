import { Router } from "express";
import * as productController from "../controllers/product.controller.js";
import { optionalAuth, requireAuth } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.js";
import { priceRangeQuerySchema } from "../validators/commerce.validator.js";
import {
  comparisonQuerySchema,
  liveSearchBodySchema,
  productIdParamSchema,
  productSearchQuerySchema,
  suggestionsQuerySchema,
} from "../validators/product.validator.js";

const router = Router();

router.get(
  "/",
  optionalAuth,
  validate({ query: productSearchQuerySchema }),
  productController.listOrSearchProducts
);
router.get(
  "/search",
  optionalAuth,
  validate({ query: productSearchQuerySchema }),
  productController.listOrSearchProducts
);
router.get("/providers-status", productController.getProvidersStatus);
router.post(
  "/live-search",
  optionalAuth,
  validate({ body: liveSearchBodySchema }),
  productController.triggerLiveSearch
);
router.get(
  "/suggestions",
  validate({ query: suggestionsQuerySchema }),
  productController.getSuggestions
);
router.get("/recent-searches", requireAuth, productController.getRecentSearches);

router.get(
  "/:id",
  validate({ params: productIdParamSchema, query: comparisonQuerySchema }),
  productController.getProductById
);
router.get(
  "/:id/comparison",
  validate({ params: productIdParamSchema, query: comparisonQuerySchema }),
  productController.getProductComparison
);
router.get(
  "/:id/price-history",
  validate({ params: productIdParamSchema, query: priceRangeQuerySchema }),
  productController.getProductPriceHistory
);
router.get(
  "/:id/price-summary",
  validate({ params: productIdParamSchema, query: comparisonQuerySchema }),
  productController.getProductPriceSummary
);
router.get(
  "/:id/recommendations",
  validate({ params: productIdParamSchema, query: comparisonQuerySchema }),
  productController.getProductRecommendations
);
router.get(
  "/:id/review-comparison",
  validate({ params: productIdParamSchema, query: comparisonQuerySchema }),
  productController.getProductReviewComparison
);

export default router;
