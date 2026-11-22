import { db } from "../db/index.js";
import { AUDIT_ACTIONS, auditLogs } from "../db/schema.js";

const MAX_USER_AGENT_LENGTH = 512;
const MAX_STRING_LENGTH = 1000;
const MAX_ARRAY_LENGTH = 50;
const MAX_DEPTH = 5;

export const REDACTED = "[REDACTED]";

// Keys are compared after lowercasing and removing "_" / "-", so
// "accessToken", "access_token" and "ACCESS-TOKEN" all match "token".
const SENSITIVE_KEY_PARTS = [
  "password",
  "passwd",
  "secret",
  "token",
  "authorization",
  "cookie",
  "credential",
  "otp",
  "apikey",
  "privatekey",
  "encryptionkey",
  "encryptedkey",
  "signature",
  "content",
];
// Short names that would cause false positives as substrings.
const SENSITIVE_KEYS_EXACT = new Set([
  "key",
  "iv",
  "authtag",
  "keyiv",
  "keyauthtag",
]);

function isSensitiveKey(key) {
  const normalized = key.toLowerCase().replace(/[_-]/g, "");
  return (
    SENSITIVE_KEYS_EXACT.has(normalized) ||
    SENSITIVE_KEY_PARTS.some((part) => normalized.includes(part))
  );
}

function truncate(value, max) {
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

/**
 * Returns a JSON-safe copy of `details` with secrets, binary data and
 * oversized values removed. Exported for tests.
 */
export function sanitizeDetails(value, depth = 0) {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") return truncate(value, MAX_STRING_LENGTH);
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "boolean") return value;
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  // Buffers, typed arrays and ArrayBuffers may hold file contents or keys.
  if (ArrayBuffer.isView(value) || value instanceof ArrayBuffer) {
    return "[BINARY]";
  }
  if (typeof value !== "object") return null; // functions, symbols
  if (depth >= MAX_DEPTH) return "[TRUNCATED]";

  if (Array.isArray(value)) {
    return value
      .slice(0, MAX_ARRAY_LENGTH)
      .map((item) => sanitizeDetails(item, depth + 1));
  }

  const result = {};
  for (const [key, item] of Object.entries(value)) {
    result[key] = isSensitiveKey(key)
      ? REDACTED
      : sanitizeDetails(item, depth + 1);
  }
  return result;
}

/**
 * Records a security-relevant event in `audit_logs` (FR-12).
 *
 * Never throws: an audit failure is logged server-side and must not break
 * the user's request. Resolves to `true` if the row was written.
 *
 * @param {import("express").Request | undefined} req  source of actor, IP and user agent
 * @param {string} action  one of AUDIT_ACTIONS
 * @param {object} [options]
 * @param {string} [options.actorUserId]  overrides req.user.id (e.g. auth hooks)
 * @param {string} [options.resourceType]
 * @param {string} [options.resourceId]
 * @param {boolean} [options.success=true]
 * @param {object} [options.details]  extra context; sensitive keys are redacted
 */
export async function logEvent(req, action, options = {}) {
  try {
    if (!AUDIT_ACTIONS.includes(action)) {
      console.error(`Audit log skipped: unknown action ${String(action)}`);
      return false;
    }

    const {
      actorUserId,
      resourceType,
      resourceId,
      success = true,
      details,
    } = options;

    const userAgent = req?.get?.("user-agent");

    await db.insert(auditLogs).values({
      actorUserId: actorUserId ?? req?.user?.id ?? null,
      action,
      resourceType: resourceType ?? null,
      resourceId: resourceId == null ? null : String(resourceId),
      success: success !== false,
      // req.ip honours Express "trust proxy"; raw X-Forwarded-For is spoofable.
      ipAddress: req?.ip ?? null,
      userAgent: userAgent ? truncate(userAgent, MAX_USER_AGENT_LENGTH) : null,
      details: details == null ? null : sanitizeDetails(details),
    });
    return true;
  } catch (err) {
    // Log only the action and error message: details may be user-supplied.
    console.error(`Audit log write failed for ${action}:`, err?.message ?? err);
    return false;
  }
}
