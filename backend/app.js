import { CLIENT_URL, env } from "./config/env.js";
import express from "express";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./auth.js";
import cors from "cors";
import helmet from "helmet";
import {
  AUTH_RATE_LIMITED_PATHS,
  createApiLimiter,
  createAuthLimiter,
  forwardTrustedClientIp,
} from "./middleware/rateLimit.js";
import { errorHandler, notFound } from "./middleware/errorHandler.js";
import filesRouter from "./routes/files.routes.js";
import sharesRouter from "./routes/shares.routes.js";
import linksRouter, { publicLinksRouter } from "./routes/links.routes.js";
import auditRouter from "./routes/audit.routes.js";
import adminRouter from "./routes/admin.routes.js";

const app = express();

// Trust a fixed number of reverse-proxy hops when configured so req.ip
// reflects the real client IP for rate limiters, Better Auth, and audits.
if (env.TRUST_PROXY > 0) {
  app.set("trust proxy", env.TRUST_PROXY);
}

// Order matters:
// 1. helmet: security headers on every response, including errors and 429s.
// 2. cors: before limiters so the browser can read 429 responses.
// 3. auth limiter → trusted client IP for Better Auth → Better Auth handler
//    (handles /api/auth/* itself).
// 4. API limiter and JSON body parsing (after Better Auth, which reads the
//    raw body itself) for the app's own routes.
// 5. 404, then the central error handler last.
app.use(helmet());

app.use(
  cors({
    origin: CLIENT_URL,
    credentials: true,
    exposedHeaders: ["Content-Disposition"],
  }),
);

app.use(AUTH_RATE_LIMITED_PATHS, createAuthLimiter());
app.use("/api/auth", forwardTrustedClientIp);

app.all("/api/auth/{*any}", toNodeHandler(auth));

app.use("/api", createApiLimiter());

// Prevent browsers and proxies from caching private app API responses.
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

// Mount body-parsing middleware after the Better Auth handler.
app.use(express.json({ limit: "100kb" }));

// Application API routers.
app.use("/api/files", filesRouter);
app.use("/api/shares", sharesRouter);
app.use("/api/links", linksRouter);
app.use("/api/public/links", publicLinksRouter);
app.use("/api/audit-logs", auditRouter);
app.use("/api/admin", adminRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
