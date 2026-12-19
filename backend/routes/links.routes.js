import { Router } from "express";
import { authenticate } from "../middleware/authMiddleware.js";
import { createPublicLinkLimiter } from "../middleware/rateLimit.js";
import { validateUuidParam } from "../middleware/validateParams.js";
import {
  downloadPublicLink,
  getPublicLink,
  previewPublicLink,
  revokeLink,
} from "../controllers/links.controller.js";

const router = Router();

const validateLinkId = validateUuidParam("id", "Invalid link ID");

router.delete("/:id", authenticate, validateLinkId, revokeLink);

export const publicLinksRouter = Router();

publicLinksRouter.use(createPublicLinkLimiter());
publicLinksRouter.get("/:token", getPublicLink);
publicLinksRouter.get("/:token/download", downloadPublicLink);
publicLinksRouter.get("/:token/preview", previewPublicLink);

export default router;
