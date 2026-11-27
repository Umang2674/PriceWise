import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.js";
import { addWishlistItem, listWishlist, removeWishlistItem } from "../services/wishlist.service.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { objectIdSchema, wishlistCreateSchema } from "../validators/commerce.validator.js";
import { z } from "zod";

const router = Router();
router.use(requireAuth);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const items = await listWishlist(req.user!.id);
    sendSuccess(res, { items });
  })
);

router.post(
  "/",
  validate({ body: wishlistCreateSchema }),
  asyncHandler(async (req, res) => {
    const item = await addWishlistItem(req.user!.id, req.body.variantId, req.body.notes);
    sendSuccess(res, { item }, 201, "Added to wishlist");
  })
);

router.delete(
  "/:id",
  validate({ params: z.object({ id: objectIdSchema }) }),
  asyncHandler(async (req, res) => {
    const result = await removeWishlistItem(req.user!.id, String(req.params.id));
    sendSuccess(res, result, 200, "Removed from wishlist");
  })
);

export default router;
