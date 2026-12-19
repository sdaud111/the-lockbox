import { Router } from "express";
import { authenticate } from "../middleware/authMiddleware.js";
import { validateUuidParam } from "../middleware/validateParams.js";
import { revokeLink } from "../controllers/links.controller.js";

const router = Router();

const validateLinkId = validateUuidParam("id", "Invalid link ID");

router.delete("/:id", authenticate, validateLinkId, revokeLink);

export default router;
