import { and, desc, eq, isNull } from "drizzle-orm";
import { CLIENT_URL } from "../config/env.js";
import { db } from "../db/index.js";
import { SHARE_PERMISSIONS, files, shareLinks } from "../db/schema.js";
import { accessService } from "../services/access.service.js";
import { logEvent } from "../services/audit.service.js";
import { cryptoService } from "../services/crypto.service.js";

const SHARE_PERMISSION_SET = new Set(SHARE_PERMISSIONS);

export const LINK_EXPIRY_PRESETS = Object.freeze({
  "1h": 60 * 60 * 1000,
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
});

export const PUBLIC_LINK_COLUMNS = Object.freeze({
  id: shareLinks.id,
  fileId: shareLinks.fileId,
  permission: shareLinks.permission,
  expiresAt: shareLinks.expiresAt,
  revokedAt: shareLinks.revokedAt,
  accessCount: shareLinks.accessCount,
  createdAt: shareLinks.createdAt,
});

// Validates that a link permission is one of the allowed enum values.
function parseSharePermission(raw) {
  if (typeof raw !== "string" || !SHARE_PERMISSION_SET.has(raw)) {
    return null;
  }
  return raw;
}

// Validates that an expiration preset is one of the allowed presets (1h, 24h, 7d).
function parseExpiryPreset(raw) {
  if (typeof raw !== "string" || !Object.hasOwn(LINK_EXPIRY_PRESETS, raw)) {
    return null;
  }
  return { preset: raw, durationMs: LINK_EXPIRY_PRESETS[raw] };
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

// Loads a share link together with its owning file's ownerId.
async function findLinkWithOwner(linkId) {
  const [row] = await db
    .select({
      id: shareLinks.id,
      fileId: shareLinks.fileId,
      revokedAt: shareLinks.revokedAt,
      ownerId: files.ownerId,
    })
    .from(shareLinks)
    .innerJoin(files, eq(shareLinks.fileId, files.id))
    .where(eq(shareLinks.id, linkId))
    .limit(1);

  return row ?? null;
}

// Lists metadata for all share links belonging to an owned file (never returns tokenHash).
export async function listFileLinks(req, res) {
  const { file, permission, exists } = await accessService.getAuthorizedFile(
    req.user.id,
    req.params.id,
  );

  if (!file || permission !== "owner") {
    return denyResourceAccess(req, res, "file", req.params.id, exists);
  }

  const links = await db
    .select(PUBLIC_LINK_COLUMNS)
    .from(shareLinks)
    .where(eq(shareLinks.fileId, file.id))
    .orderBy(desc(shareLinks.createdAt));

  return res.status(200).json({ links });
}

// Creates an expiring share link for an owned file and returns the raw token once.
export async function createFileLink(req, res) {
  const {
    file,
    permission: callerPermission,
    exists,
  } = await accessService.getAuthorizedFile(req.user.id, req.params.id);

  if (!file || callerPermission !== "owner") {
    return denyResourceAccess(req, res, "file", req.params.id, exists);
  }

  const { permission, expiresIn } = req.body ?? {};
  const validPermission = parseSharePermission(permission);
  if (!validPermission) {
    return res.status(400).json({ error: "Invalid permission" });
  }

  const expiry = parseExpiryPreset(expiresIn);
  if (!expiry) {
    return res.status(400).json({ error: "Invalid expiration preset" });
  }

  const token = cryptoService.generateShareToken();
  const tokenHash = cryptoService.hashToken(token);
  const expiresAt = new Date(Date.now() + expiry.durationMs);

  const [link] = await db
    .insert(shareLinks)
    .values({
      fileId: file.id,
      createdBy: req.user.id,
      tokenHash,
      permission: validPermission,
      expiresAt,
    })
    .returning(PUBLIC_LINK_COLUMNS);

  await logEvent(req, "LINK_CREATE", {
    resourceType: "link",
    resourceId: link.id,
    success: true,
    details: {
      fileId: file.id,
      permission: link.permission,
      expiresIn: expiry.preset,
      expiresAt: link.expiresAt,
    },
  });

  res.set("Cache-Control", "no-store");
  return res.status(201).json({
    link,
    token,
    shareUrl: `${CLIENT_URL}/share/${token}`,
  });
}

// Soft-revokes an active share link for the file owner so access stops immediately.
export async function revokeLink(req, res) {
  const existing = await findLinkWithOwner(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: "Not found" });
  }

  if (existing.ownerId !== req.user.id) {
    return denyResourceAccess(req, res, "link", existing.id, true);
  }

  if (existing.revokedAt !== null) {
    return res.status(404).json({ error: "Not found" });
  }

  const [revoked] = await db
    .update(shareLinks)
    .set({ revokedAt: new Date() })
    .where(and(eq(shareLinks.id, existing.id), isNull(shareLinks.revokedAt)))
    .returning({
      id: shareLinks.id,
      fileId: shareLinks.fileId,
    });

  if (!revoked) {
    return res.status(404).json({ error: "Not found" });
  }

  await logEvent(req, "LINK_REVOKE", {
    resourceType: "link",
    resourceId: revoked.id,
    success: true,
    details: {
      fileId: revoked.fileId,
    },
  });

  return res.status(204).send();
}
