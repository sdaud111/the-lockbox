import { env } from "./config/env.js";
import { betterAuth } from "better-auth/minimal";
import { createAuthMiddleware } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "./db/index.js";
import { admin } from "better-auth/plugins";
import {
  handleAuthAfterHook,
  handleAuthBeforeHook,
} from "./services/authAudit.hooks.js";

// Separate production sites (e.g. Vercel and Render) need cross-site cookies.
const crossOriginProduction =
  env.NODE_ENV === "production" && env.CLIENT_URL !== env.BETTER_AUTH_URL;

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: env.CLIENT_ORIGINS,
  advanced: {
    defaultCookieAttributes: {
      sameSite: crossOriginProduction ? "none" : "lax",
      httpOnly: true,
    },
  },
  database: drizzleAdapter(db, {
    provider: "pg",
  }),
  emailAndPassword: {
    enabled: true,
  },
  socialProviders: {
    google: {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
    },
  },
  // Better Auth's own limiter is off by default outside production; enable
  // it everywhere so development behaves like production. Built-in rules are
  // stricter for /sign-in, /sign-up, /change-password and /change-email
  // (3 requests / 10 s). It identifies clients via X-Forwarded-For, so the
  // express-rate-limit layer in app.js (socket IP) remains the main defence.
  rateLimit: {
    enabled: true,
  },
  plugins: [
    admin({
      // Explicit defaults: new users get "user"; only "admin" is privileged.
      defaultRole: "user",
      adminRoles: ["admin"],
    }),
  ],
  hooks: {
    before: createAuthMiddleware(handleAuthBeforeHook),
    after: createAuthMiddleware(handleAuthAfterHook),
  },
});
