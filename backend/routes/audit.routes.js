import { Router } from "express";
import { authenticate } from "../middleware/authMiddleware.js";
import {
  listAccountActivity,
  listOwnAuditLogs,
} from "../controllers/audit.controller.js";

const router = Router();

router.get("/", authenticate, listOwnAuditLogs);
router.get("/activity", authenticate, listAccountActivity);

export default router;
