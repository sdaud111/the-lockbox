import { Router } from "express";
import { authenticateAdmin } from "../middleware/authMiddleware.js";
import { listAdminAuditLogs } from "../controllers/audit.controller.js";

const router = Router();

router.get("/audit-logs", authenticateAdmin, listAdminAuditLogs);

export default router;
