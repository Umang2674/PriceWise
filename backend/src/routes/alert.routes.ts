import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.js";
import { createAlert, deleteAlert, listAlerts, updateAlert } from "../services/alert.service.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { alertCreateSchema, alertUpdateSchema, objectIdSchema } from "../validators/commerce.validator.js";

const router = Router();
router.use(requireAuth);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const alerts = await listAlerts(req.user!.id);
    sendSuccess(res, { alerts });
  })
);

router.post(
  "/",
  validate({ body: alertCreateSchema }),
  asyncHandler(async (req, res) => {
    const alert = await createAlert(req.user!.id, req.body);
    sendSuccess(
      res,
      {
        alert: {
          id: String(alert._id),
          variantId: String(alert.variantId),
          targetPrice: alert.targetPrice,
          notifyEmail: alert.notifyEmail,
          status: alert.status,
        },
      },
      201,
      "Price alert saved"
    );
  })
);

router.patch(
  "/:id",
  validate({ params: z.object({ id: objectIdSchema }), body: alertUpdateSchema }),
  asyncHandler(async (req, res) => {
    const alert = await updateAlert(req.user!.id, String(req.params.id), req.body);
    sendSuccess(res, { alert });
  })
);

router.delete(
  "/:id",
  validate({ params: z.object({ id: objectIdSchema }) }),
  asyncHandler(async (req, res) => {
    const result = await deleteAlert(req.user!.id, String(req.params.id));
    sendSuccess(res, result, 200, "Price alert removed");
  })
);

export default router;
