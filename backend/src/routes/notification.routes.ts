import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.js";
import { listNotifications, markAllNotificationsRead, markNotificationRead } from "../services/notification.service.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { objectIdSchema } from "../validators/commerce.validator.js";

const router = Router();
router.use(requireAuth);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const notifications = await listNotifications(req.user!.id);
    sendSuccess(res, { notifications });
  })
);

router.patch(
  "/read-all",
  asyncHandler(async (req, res) => {
    const result = await markAllNotificationsRead(req.user!.id);
    sendSuccess(res, result, 200, "All notifications marked read");
  })
);

router.patch(
  "/:id/read",
  validate({ params: z.object({ id: objectIdSchema }) }),
  asyncHandler(async (req, res) => {
    const notification = await markNotificationRead(req.user!.id, String(req.params.id));
    sendSuccess(res, { notification });
  })
);

export default router;
