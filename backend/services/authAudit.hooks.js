import { getSessionFromCtx, isAPIError } from "better-auth/api";
import { logEvent } from "./audit.service.js";

/**
 * Builds a minimal Express-request-like object from a Better Auth hook context
 * so `logEvent` can extract client IP and User-Agent consistently.
 *
 * `forwardTrustedClientIp` in `app.js` overwrites `x-forwarded-for` with
 * Express's `req.ip` before Better Auth handles the request.
 */
export function reqFromAuthContext(ctx) {
  const rawForwarded = ctx?.headers?.get?.("x-forwarded-for");
  const firstIp =
    typeof rawForwarded === "string" ? rawForwarded.split(",")[0].trim() : "";
  const ip = firstIp || null;

  return {
    ip,
    get(header) {
      return ctx?.headers?.get?.(header) ?? undefined;
    },
  };
}

function extractErrorCode(err) {
  return err?.body?.code ?? err?.status ?? undefined;
}

function extractEmail(ctx, returned) {
  const candidate = returned?.user?.email ?? ctx?.body?.email;
  return typeof candidate === "string" && candidate.trim().length > 0
    ? candidate.trim()
    : undefined;
}

// Returns a trimmed non-empty string, or undefined otherwise.
function extractNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : undefined;
}

// Extracts the target user ID from an admin hook response or request body.
function extractTargetUserId(ctx, returned) {
  const candidate = returned?.user?.id ?? ctx?.body?.userId;
  if (typeof candidate === "string") {
    const trimmed = candidate.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (typeof candidate === "number" && Number.isFinite(candidate)) {
    return String(candidate);
  }
  return null;
}

// Extracts a role value (string or string array joined by comma) for auditing.
function extractRoleValue(ctx, returned) {
  const candidate = returned?.user?.role ?? ctx?.body?.role;
  if (Array.isArray(candidate)) {
    const roles = candidate
      .filter((item) => typeof item === "string")
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
    return roles.length > 0 ? roles.join(",") : undefined;
  }
  return extractNonEmptyString(candidate);
}

/**
 * Better Auth `hooks.before` handler.
 *
 * Populates `ctx.context.session` before `/sign-out` deletes the session row
 * from Postgres, so the after-hook can still attribute `AUTH_SIGN_OUT` to
 * the departing user and session. Always returns `undefined`.
 */
export async function handleAuthBeforeHook(ctx) {
  if (ctx?.path !== "/sign-out") return;

  try {
    await getSessionFromCtx(ctx, { disableRefresh: true });
  } catch {
    // Session lookup failure must never block sign-out.
  }
}

/**
 * Better Auth `hooks.after` handler.
 *
 * Records `AUTH_SIGN_UP`, `AUTH_SIGN_IN`, `AUTH_SIGN_IN_FAILED`, and
 * `AUTH_SIGN_OUT` events via `logEvent`. Never modifies the response and never
 * throws.
 */
export async function handleAuthAfterHook(ctx) {
  const path = ctx?.path;
  if (!path) return;

  const returned = ctx.context?.returned;
  const failed = isAPIError(returned);
  const req = reqFromAuthContext(ctx);

  if (path === "/sign-up/email") {
    const email = extractEmail(ctx, returned);
    if (!failed) {
      const userId =
        ctx.context?.newSession?.user?.id ?? returned?.user?.id ?? null;
      const details = { method: "email", ...(email ? { email } : {}) };
      await logEvent(req, "AUTH_SIGN_UP", {
        actorUserId: userId,
        resourceType: "user",
        resourceId: userId,
        success: true,
        details,
      });
    } else {
      const code = extractErrorCode(returned);
      const details = {
        method: "email",
        ...(email ? { email } : {}),
        ...(code ? { code } : {}),
      };
      await logEvent(req, "AUTH_SIGN_UP", {
        actorUserId: null,
        resourceType: "user",
        success: false,
        details,
      });
    }
    return;
  }

  if (path === "/sign-in/email") {
    const email = extractEmail(ctx, returned);
    if (!failed) {
      const userId =
        ctx.context?.newSession?.user?.id ?? returned?.user?.id ?? null;
      const sessionId = ctx.context?.newSession?.session?.id ?? null;
      const details = { method: "email", ...(email ? { email } : {}) };
      await logEvent(req, "AUTH_SIGN_IN", {
        actorUserId: userId,
        resourceType: "session",
        resourceId: sessionId,
        success: true,
        details,
      });
    } else {
      const code = extractErrorCode(returned);
      const details = {
        method: "email",
        ...(email ? { email } : {}),
        ...(code ? { code } : {}),
      };
      await logEvent(req, "AUTH_SIGN_IN_FAILED", {
        actorUserId: null,
        resourceType: "auth",
        success: false,
        details,
      });
    }
    return;
  }

  if (path === "/callback/:id") {
    const provider = ctx.params?.id ?? "unknown";
    if (!failed && ctx.context?.newSession?.user?.id) {
      const userId = ctx.context.newSession.user.id;
      const sessionId = ctx.context.newSession.session?.id ?? null;
      await logEvent(req, "AUTH_SIGN_IN", {
        actorUserId: userId,
        resourceType: "session",
        resourceId: sessionId,
        success: true,
        details: { method: "oauth", provider },
      });
    } else if (failed) {
      const code = extractErrorCode(returned);
      await logEvent(req, "AUTH_SIGN_IN_FAILED", {
        actorUserId: null,
        resourceType: "auth",
        success: false,
        details: {
          method: "oauth",
          provider,
          ...(code ? { code } : {}),
        },
      });
    }
    return;
  }

  if (path === "/sign-out") {
    const userId = ctx.context?.session?.user?.id ?? null;
    const sessionId = ctx.context?.session?.session?.id ?? null;
    const code = failed ? extractErrorCode(returned) : undefined;
    await logEvent(req, "AUTH_SIGN_OUT", {
      actorUserId: userId,
      resourceType: "session",
      resourceId: sessionId,
      success: !failed,
      details: code ? { code } : null,
    });
    return;
  }

  if (path === "/admin/set-role") {
    const actorUserId = ctx.context?.session?.user?.id ?? null;
    const targetUserId = extractTargetUserId(ctx, returned);
    const role = extractRoleValue(ctx, returned);
    const code = failed ? extractErrorCode(returned) : undefined;
    const details = {
      ...(targetUserId ? { targetUserId } : {}),
      ...(role ? { role } : {}),
      ...(code ? { code } : {}),
    };
    await logEvent(req, "ADMIN_ROLE_CHANGE", {
      actorUserId,
      resourceType: "user",
      resourceId: targetUserId,
      success: !failed,
      details: Object.keys(details).length > 0 ? details : null,
    });
    return;
  }

  if (path === "/admin/ban-user") {
    const actorUserId = ctx.context?.session?.user?.id ?? null;
    const targetUserId = extractTargetUserId(ctx, returned);
    const banReason = extractNonEmptyString(
      returned?.user?.banReason ?? ctx?.body?.banReason,
    );
    const banExpires = returned?.user?.banExpires ?? undefined;
    const banExpiresIn =
      typeof ctx?.body?.banExpiresIn === "number" &&
      Number.isFinite(ctx.body.banExpiresIn)
        ? ctx.body.banExpiresIn
        : undefined;
    const code = failed ? extractErrorCode(returned) : undefined;
    const details = {
      operation: "ban",
      ...(targetUserId ? { targetUserId } : {}),
      ...(banReason ? { banReason } : {}),
      ...(banExpires ? { banExpires } : {}),
      ...(banExpiresIn !== undefined ? { banExpiresIn } : {}),
      ...(code ? { code } : {}),
    };
    await logEvent(req, "ADMIN_BAN_USER", {
      actorUserId,
      resourceType: "user",
      resourceId: targetUserId,
      success: !failed,
      details,
    });
    return;
  }

  if (path === "/admin/unban-user") {
    const actorUserId = ctx.context?.session?.user?.id ?? null;
    const targetUserId = extractTargetUserId(ctx, returned);
    const code = failed ? extractErrorCode(returned) : undefined;
    const details = {
      operation: "unban",
      ...(targetUserId ? { targetUserId } : {}),
      ...(code ? { code } : {}),
    };
    await logEvent(req, "ADMIN_BAN_USER", {
      actorUserId,
      resourceType: "user",
      resourceId: targetUserId,
      success: !failed,
      details,
    });
  }
}
