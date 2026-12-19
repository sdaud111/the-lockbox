import { rateLimit } from "express-rate-limit";

const FIFTEEN_MINUTES = 15 * 60 * 1000;

// Better Auth endpoints that accept credentials or trigger account changes.
// Prefix-matched by app.use, so "/api/auth/sign-in" covers /sign-in/email and
// /sign-in/social. Session reads (/get-session) and OAuth callbacks are not
// limited here.
export const AUTH_RATE_LIMITED_PATHS = [
  "/api/auth/sign-in",
  "/api/auth/sign-up",
  "/api/auth/request-password-reset",
  "/api/auth/reset-password",
  "/api/auth/change-password",
  "/api/auth/change-email",
];

// Shared settings: per-IP counters in memory (fine for a single server
// process), IETF RateLimit headers, and a JSON body matching errorHandler.
function createLimiter({ windowMs, limit }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many requests, please try again later." },
  });
}

// Strict limiter against password guessing and sign-up abuse. Counts every
// request (successful ones too), so repeated sign-ups are also limited.
export function createAuthLimiter({
  windowMs = FIFTEEN_MINUTES,
  limit = 20,
} = {}) {
  return createLimiter({ windowMs, limit });
}

// General limiter for the app's own /api routes (files, shares, links...).
export function createApiLimiter({
  windowMs = FIFTEEN_MINUTES,
  limit = 300,
} = {}) {
  return createLimiter({ windowMs, limit });
}

// Dedicated limiter for file uploads to curb storage and CPU abuse.
export function createUploadLimiter({
  windowMs = FIFTEEN_MINUTES,
  limit = 30,
} = {}) {
  return createLimiter({ windowMs, limit });
}

// Strict limiter for public share-link routes to curb token guessing and abuse.
export function createPublicLinkLimiter({
  windowMs = FIFTEEN_MINUTES,
  limit = 30,
} = {}) {
  return createLimiter({ windowMs, limit });
}

// Better Auth reads the client IP (for its rate limiter and session records)
// from X-Forwarded-For, which clients can forge, and falls back to a single
// shared bucket when it is absent. Overwrite it with Express's req.ip, which
// is the socket address unless "trust proxy" is configured, so both limiters
// use the same unspoofable client IP.
export function forwardTrustedClientIp(req, res, next) {
  req.headers["x-forwarded-for"] = req.ip;
  next();
}
