import { Router } from "express";
import { authenticate } from "../middleware/authMiddleware.js";
import { listOwnAuditLogs } from "../controllers/audit.controller.js";

const router = Router();

router.get("/", authenticate, listOwnAuditLogs);

export default router;
