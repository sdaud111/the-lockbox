import { Router } from "express";
import { authenticate } from "../middleware/authMiddleware.js";
import { validateUuidParam } from "../middleware/validateParams.js";
import { revokeShare, updateShare } from "../controllers/shares.controller.js";

const router = Router();

const validateShareId = validateUuidParam("id", "Invalid share ID");

router.patch("/:id", authenticate, validateShareId, updateShare);
router.delete("/:id", authenticate, validateShareId, revokeShare);

export default router;
