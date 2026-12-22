import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { SHARE_PERMISSIONS, fileShares, files, user } from "../db/schema.js";
import { accessService } from "../services/access.service.js";
import { logEvent } from "../services/audit.service.js";

const SHARE_PERMISSION_SET = new Set(SHARE_PERMISSIONS);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_LENGTH = 254;

export const GENERIC_SHARE_MESSAGE =
  "If an account exists for that email, access has been granted.";

// Normalizes and validates a recipient email address.
function normalizeEmail(raw) {
  if (typeof raw !== "string") return null;
  const normalized = raw.trim().toLowerCase();
  if (
    !normalized ||
    normalized.length > MAX_EMAIL_LENGTH ||
    !EMAIL_RE.test(normalized)
  ) {
    return null;
  }
  return normalized;
}

// Validates that a share permission is one of the allowed enum values.
function parseSharePermission(raw) {
  if (typeof raw !== "string" || !SHARE_PERMISSION_SET.has(raw)) {
    return null;
  }
  return raw;
}

// Validates an optional ISO-8601 expiration timestamp that must be in the future.
function parseExpiresAt(raw) {
  if (raw === undefined) return { valid: true, value: undefined };
  if (raw === null) return { valid: true, value: null };
  if (typeof raw !== "string" || raw.trim() === "") {
    return { valid: false, error: "Invalid expiration date" };
  }

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return { valid: false, error: "Invalid expiration date" };
  }
  if (parsed.getTime() <= Date.now()) {
    return { valid: false, error: "Expiration date must be in the future" };
  }
  return { valid: true, value: parsed };
}

// Projects a share record down to the public fields exposed to clients.
function toPublicShare(share) {
  return {
    id: share.id,
    fileId: share.fileId,
    permission: share.permission,
    expiresAt: share.expiresAt,
    revokedAt: share.revokedAt,
    createdAt: share.createdAt,
  };
}

// Audits unauthorized access to an existing resource and returns a uniform 404.
async function denyResourceAccess(
  req,
  res,
  resourceType,
  resourceId,
  exists,
  reason = "not_authorized",
) {
  if (exists) {
    await logEvent(req, "ACCESS_DENIED", {
      resourceType,
      resourceId,
      success: false,
      details: { reason },
    });
  }
  return res.status(404).json({ error: "Not found" });
}

// Loads a share row together with its owning file's ownerId.
async function findShareWithOwner(shareId) {
  const [row] = await db
    .select({
      id: fileShares.id,
      fileId: fileShares.fileId,
      sharedWithUserId: fileShares.sharedWithUserId,
      permission: fileShares.permission,
      expiresAt: fileShares.expiresAt,
      revokedAt: fileShares.revokedAt,
      createdAt: fileShares.createdAt,
      ownerId: files.ownerId,
      fileName: files.originalName,
    })
    .from(fileShares)
    .innerJoin(files, eq(fileShares.fileId, files.id))
    .where(eq(fileShares.id, shareId))
    .limit(1);

  return row ?? null;
}

// Lists all shares for a file owned by the authenticated user.
export async function listFileShares(req, res) {
  const { file, permission, exists } = await accessService.getAuthorizedFile(
    req.user.id,
    req.params.id,
  );

  if (!file || permission !== "owner") {
    return denyResourceAccess(req, res, "file", req.params.id, exists);
  }

  const shares = await db
    .select({
      id: fileShares.id,
      fileId: fileShares.fileId,
      permission: fileShares.permission,
      expiresAt: fileShares.expiresAt,
      revokedAt: fileShares.revokedAt,
      createdAt: fileShares.createdAt,
      recipient: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
    })
    .from(fileShares)
    .innerJoin(user, eq(fileShares.sharedWithUserId, user.id))
    .where(eq(fileShares.fileId, file.id))
    .orderBy(desc(fileShares.createdAt));

  return res.status(200).json({ shares });
}

// Grants or updates a file share by email while returning a generic anti-enumeration response.
export async function createOrUpdateShare(req, res) {
  const {
    file,
    permission: callerPermission,
    exists,
  } = await accessService.getAuthorizedFile(req.user.id, req.params.id);

  if (!file || callerPermission !== "owner") {
    return denyResourceAccess(req, res, "file", req.params.id, exists);
  }

  const { email, permission, expiresAt } = req.body ?? {};
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail) {
    return res.status(400).json({ error: "Valid email is required" });
  }

  const validPermission = parseSharePermission(permission);
  if (!validPermission) {
    return res.status(400).json({ error: "Invalid permission" });
  }

  const parsedExpiry = parseExpiresAt(expiresAt);
  if (!parsedExpiry.valid) {
    return res.status(400).json({ error: parsedExpiry.error });
  }
  const resolvedExpiresAt =
    parsedExpiry.value === undefined ? null : parsedExpiry.value;

  const callerEmail =
    typeof req.user.email === "string"
      ? req.user.email.trim().toLowerCase()
      : null;
  if (callerEmail && normalizedEmail === callerEmail) {
    return res.status(400).json({ error: "Cannot share a file with yourself" });
  }

  const [recipient] = await db
    .select({ id: user.id, email: user.email })
    .from(user)
    .where(sql`lower(${user.email}) = ${normalizedEmail}`)
    .limit(1);

  if (!recipient) {
    return res.status(200).json({ message: GENERIC_SHARE_MESSAGE });
  }

  if (recipient.id === req.user.id) {
    return res.status(400).json({ error: "Cannot share a file with yourself" });
  }

  const [share] = await db
    .insert(fileShares)
    .values({
      fileId: file.id,
      sharedWithUserId: recipient.id,
      sharedByUserId: req.user.id,
      permission: validPermission,
      expiresAt: resolvedExpiresAt,
      revokedAt: null,
    })
    .onConflictDoUpdate({
      target: [fileShares.fileId, fileShares.sharedWithUserId],
      set: {
        permission: validPermission,
        expiresAt: resolvedExpiresAt,
        sharedByUserId: req.user.id,
        revokedAt: null,
        updatedAt: new Date(),
      },
    })
    .returning({
      id: fileShares.id,
      fileId: fileShares.fileId,
      sharedWithUserId: fileShares.sharedWithUserId,
      permission: fileShares.permission,
      expiresAt: fileShares.expiresAt,
      revokedAt: fileShares.revokedAt,
      createdAt: fileShares.createdAt,
    });

  await logEvent(req, "SHARE_CREATE", {
    resourceType: "share",
    resourceId: share.id,
    success: true,
    details: {
      fileId: file.id,
      fileName: file.originalName,
      sharedWithUserId: recipient.id,
      permission: share.permission,
      expiresAt: share.expiresAt,
    },
  });

  return res.status(200).json({ message: GENERIC_SHARE_MESSAGE });
}

// Updates an active share's permission and/or expiration for the file owner.
export async function updateShare(req, res) {
  const { permission, expiresAt } = req.body ?? {};
  if (permission === undefined && expiresAt === undefined) {
    return res.status(400).json({ error: "Nothing to update" });
  }

  const updates = { updatedAt: new Date() };
  if (permission !== undefined) {
    const validPermission = parseSharePermission(permission);
    if (!validPermission) {
      return res.status(400).json({ error: "Invalid permission" });
    }
    updates.permission = validPermission;
  }

  if (expiresAt !== undefined) {
    const parsedExpiry = parseExpiresAt(expiresAt);
    if (!parsedExpiry.valid) {
      return res.status(400).json({ error: parsedExpiry.error });
    }
    updates.expiresAt = parsedExpiry.value;
  }

  const existing = await findShareWithOwner(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: "Not found" });
  }

  if (existing.ownerId !== req.user.id) {
    return denyResourceAccess(req, res, "share", existing.id, true);
  }

  if (existing.revokedAt !== null) {
    return res.status(404).json({ error: "Not found" });
  }

  const [updated] = await db
    .update(fileShares)
    .set(updates)
    .where(and(eq(fileShares.id, existing.id), isNull(fileShares.revokedAt)))
    .returning({
      id: fileShares.id,
      fileId: fileShares.fileId,
      sharedWithUserId: fileShares.sharedWithUserId,
      permission: fileShares.permission,
      expiresAt: fileShares.expiresAt,
      revokedAt: fileShares.revokedAt,
      createdAt: fileShares.createdAt,
    });

  if (!updated) {
    return res.status(404).json({ error: "Not found" });
  }

  await logEvent(req, "SHARE_UPDATE", {
    resourceType: "share",
    resourceId: updated.id,
    success: true,
    details: {
      fileId: updated.fileId,
      fileName: existing.fileName,
      sharedWithUserId: updated.sharedWithUserId,
      permission: updated.permission,
      expiresAt: updated.expiresAt,
    },
  });

  return res.status(200).json({ share: toPublicShare(updated) });
}

// Soft-revokes an active share for the file owner so access stops immediately.
export async function revokeShare(req, res) {
  const existing = await findShareWithOwner(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: "Not found" });
  }

  if (existing.ownerId !== req.user.id) {
    return denyResourceAccess(req, res, "share", existing.id, true);
  }

  if (existing.revokedAt !== null) {
    return res.status(404).json({ error: "Not found" });
  }

  const now = new Date();
  const [revoked] = await db
    .update(fileShares)
    .set({ revokedAt: now, updatedAt: now })
    .where(and(eq(fileShares.id, existing.id), isNull(fileShares.revokedAt)))
    .returning({
      id: fileShares.id,
      fileId: fileShares.fileId,
      sharedWithUserId: fileShares.sharedWithUserId,
    });

  if (!revoked) {
    return res.status(404).json({ error: "Not found" });
  }

  await logEvent(req, "SHARE_REVOKE", {
    resourceType: "share",
    resourceId: revoked.id,
    success: true,
    details: {
      fileId: revoked.fileId,
      fileName: existing.fileName,
      sharedWithUserId: revoked.sharedWithUserId,
    },
  });

  return res.status(204).send();
}
