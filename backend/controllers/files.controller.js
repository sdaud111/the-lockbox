import { randomUUID } from "node:crypto";
import { and, desc, eq, gt, isNull, or, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { fileShares, files, shareLinks, user } from "../db/schema.js";
import { accessService } from "../services/access.service.js";
import { cryptoService } from "../services/crypto.service.js";
import {
  FileIntegrityError,
  fileContentService,
} from "../services/fileContent.service.js";
import { storageService } from "../services/storage.service.js";
import { validateUploadedFile } from "../services/fileValidation.service.js";
import { logEvent } from "../services/audit.service.js";

export const PUBLIC_FILE_COLUMNS = Object.freeze({
  id: files.id,
  originalName: files.originalName,
  mimeType: files.mimeType,
  sizeBytes: files.sizeBytes,
  sha256: files.sha256,
  isEncrypted: files.isEncrypted,
  createdAt: files.createdAt,
});

export const PREVIEWABLE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
  "text/plain",
  "text/csv",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

export const UTF8_TEXT_MIME_TYPES = new Set(["text/plain", "text/csv"]);
export const PREVIEW_SANDBOX_CSP = "default-src 'none'; sandbox";

// Projects a file record down to the safe metadata fields exposed to clients.
export function toPublicFile(file) {
  return {
    id: file.id,
    originalName: file.originalName,
    mimeType: file.mimeType,
    sizeBytes: file.sizeBytes,
    sha256: file.sha256,
    isEncrypted: file.isEncrypted,
    createdAt: file.createdAt,
  };
}

// Builds a safe RFC 6266/5987 Content-Disposition header value.
export function buildContentDisposition(type, filename) {
  const raw = String(filename ?? "download");
  const safeFallback =
    raw
      .replace(/[\r\n"\\]/g, "_")
      .replace(/[^\x20-\x7e]/g, "_")
      .trim() || "download";
  const encoded = encodeURIComponent(raw).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `${type}; filename="${safeFallback}"; filename*=UTF-8''${encoded}`;
}

// Builds a safe RFC 6266/5987 Content-Disposition attachment header value.
export function buildAttachmentDisposition(filename) {
  return buildContentDisposition("attachment", filename);
}

// Audits unauthorized access to an existing file and responds with a uniform 404.
async function denyFileAccess(req, res, exists, reason = "not_authorized") {
  if (exists) {
    await logEvent(req, "ACCESS_DENIED", {
      resourceType: "file",
      resourceId: req.params.id,
      success: false,
      details: { reason },
    });
  }
  return res.status(404).json({ error: "Not found" });
}

/**
 * Handles `POST /api/files`.
 *
 * Flow: validate uploaded buffer (type/magic-bytes/size/filename) -> compute
 * plaintext SHA-256 -> encrypt with AES-256-GCM envelope encryption -> upload
 * ciphertext to private Supabase Storage at `<ownerId>/<fileId>.enc` -> insert
 * metadata + wrapped key params in Postgres (deleting the storage object if DB
 * insert fails) -> record `FILE_UPLOAD` audit event -> return sanitized metadata.
 */
export async function uploadFile(req, res) {
  const validation = await validateUploadedFile(req.file);
  if (!validation.valid) {
    await logEvent(req, "FILE_UPLOAD_REJECTED", {
      resourceType: "file",
      success: false,
      details: {
        reason: validation.reason,
        fileName: req.file?.originalname,
      },
    });
    return res.status(validation.status).json({ error: validation.error });
  }

  const sha256 = cryptoService.sha256(req.file.buffer);
  const encrypted = cryptoService.encryptFile(req.file.buffer);
  const fileId = randomUUID();
  const storagePath = `${req.user.id}/${fileId}.enc`;

  await storageService.putObject(
    storagePath,
    encrypted.ciphertext,
    "application/octet-stream",
  );

  let inserted;
  try {
    [inserted] = await db
      .insert(files)
      .values({
        id: fileId,
        ownerId: req.user.id,
        originalName: validation.originalName,
        mimeType: validation.mimeType,
        sizeBytes: validation.sizeBytes,
        storagePath,
        sha256,
        isEncrypted: true,
        iv: encrypted.iv,
        authTag: encrypted.authTag,
        encryptedKey: encrypted.encryptedKey,
        keyIv: encrypted.keyIv,
        keyAuthTag: encrypted.keyAuthTag,
      })
      .returning(PUBLIC_FILE_COLUMNS);
  } catch (dbErr) {
    // Prevent orphaned objects in Supabase Storage when metadata persistence fails.
    try {
      await storageService.deleteObject(storagePath);
    } catch (cleanupErr) {
      console.error(
        "Failed to clean up orphaned storage object:",
        cleanupErr?.message ?? cleanupErr,
      );
    }
    throw dbErr;
  }

  await logEvent(req, "FILE_UPLOAD", {
    resourceType: "file",
    resourceId: inserted.id,
    success: true,
    details: {
      fileName: inserted.originalName,
      mimeType: inserted.mimeType,
      sizeBytes: inserted.sizeBytes,
      sha256: inserted.sha256,
    },
  });

  return res.status(201).json({ file: inserted });
}

// Lists sanitized metadata for all files owned by the authenticated user.
export async function listFiles(req, res) {
  const ownedFiles = await db
    .select({
      ...PUBLIC_FILE_COLUMNS,
      lastSharedAt: sql`greatest(
        (select max(${fileShares.updatedAt}) from ${fileShares}
         where ${fileShares.fileId} = ${files.id} and ${fileShares.revokedAt} is null
           and (${fileShares.expiresAt} is null or ${fileShares.expiresAt} > current_timestamp)),
        (select max(${shareLinks.createdAt}) from ${shareLinks}
         where ${shareLinks.fileId} = ${files.id} and ${shareLinks.revokedAt} is null
           and ${shareLinks.expiresAt} > current_timestamp)
      )`.mapWith(files.createdAt),
    })
    .from(files)
    .where(eq(files.ownerId, req.user.id))
    .orderBy(desc(files.createdAt));

  return res.status(200).json({ files: ownedFiles });
}

// Lists files actively shared with the authenticated user.
export async function listSharedWithMe(req, res) {
  const now = new Date();
  const sharedFiles = await db
    .select({
      id: files.id,
      originalName: files.originalName,
      mimeType: files.mimeType,
      sizeBytes: files.sizeBytes,
      sha256: files.sha256,
      isEncrypted: files.isEncrypted,
      createdAt: files.createdAt,
      shareId: fileShares.id,
      permission: fileShares.permission,
      expiresAt: fileShares.expiresAt,
      sharedAt: fileShares.createdAt,
      owner: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
    })
    .from(fileShares)
    .innerJoin(files, eq(fileShares.fileId, files.id))
    .innerJoin(user, eq(files.ownerId, user.id))
    .where(
      and(
        eq(fileShares.sharedWithUserId, req.user.id),
        isNull(fileShares.revokedAt),
        or(isNull(fileShares.expiresAt), gt(fileShares.expiresAt, now)),
      ),
    )
    .orderBy(desc(fileShares.createdAt));

  return res.status(200).json({ files: sharedFiles });
}

// Returns sanitized metadata and caller permission for a single authorized file.
export async function getFileById(req, res) {
  const { file, permission, exists } = await accessService.getAuthorizedFile(
    req.user.id,
    req.params.id,
  );

  if (!file) {
    return denyFileAccess(req, res, exists);
  }

  return res.status(200).json({ file: toPublicFile(file), permission });
}

// Decrypts, verifies, and streams a file as an attachment download.
export async function downloadFile(req, res) {
  const { file, permission, exists } = await accessService.getAuthorizedFile(
    req.user.id,
    req.params.id,
  );
  const canDownload = permission === "owner" || permission === "download";

  if (!file || !canDownload) {
    return denyFileAccess(
      req,
      res,
      exists,
      file ? "insufficient_permission" : "not_authorized",
    );
  }

  let plaintext;
  try {
    ({ plaintext } = await fileContentService.fetchAndVerifyFile(file));
  } catch (err) {
    if (err instanceof FileIntegrityError) {
      await logEvent(req, "INTEGRITY_FAILURE", {
        resourceType: "file",
        resourceId: file.id,
        success: false,
        details: { operation: "download", reason: err.reason },
      });
      return res
        .status(500)
        .json({ error: "File integrity verification failed" });
    }
    throw err;
  }

  await logEvent(req, "FILE_DOWNLOAD", {
    resourceType: "file",
    resourceId: file.id,
    success: true,
    details: {
      fileName: file.originalName,
      mimeType: file.mimeType,
      sizeBytes: plaintext.length,
    },
  });

  res.set("Content-Type", file.mimeType);
  res.set("Content-Disposition", buildAttachmentDisposition(file.originalName));
  res.set("X-Content-Type-Options", "nosniff");
  res.set("Cache-Control", "no-store");
  res.set("Content-Length", String(plaintext.length));
  return res.status(200).send(plaintext);
}

// Decrypts, verifies, and serves an allowlisted file inline with a sandbox CSP.
export async function previewFile(req, res) {
  const { file, exists } = await accessService.getAuthorizedFile(
    req.user.id,
    req.params.id,
  );

  if (!file) {
    return denyFileAccess(req, res, exists);
  }

  if (!PREVIEWABLE_MIME_TYPES.has(file.mimeType)) {
    return res
      .status(415)
      .json({ error: "Preview is not supported for this file type" });
  }

  let plaintext;
  try {
    ({ plaintext } = await fileContentService.fetchAndVerifyFile(file));
  } catch (err) {
    if (err instanceof FileIntegrityError) {
      await logEvent(req, "INTEGRITY_FAILURE", {
        resourceType: "file",
        resourceId: file.id,
        success: false,
        details: { operation: "preview", reason: err.reason },
      });
      return res
        .status(500)
        .json({ error: "File integrity verification failed" });
    }
    throw err;
  }

  await logEvent(req, "FILE_PREVIEW", {
    resourceType: "file",
    resourceId: file.id,
    success: true,
    details: {
      fileName: file.originalName,
      mimeType: file.mimeType,
      sizeBytes: plaintext.length,
    },
  });

  const contentType = UTF8_TEXT_MIME_TYPES.has(file.mimeType)
    ? `${file.mimeType}; charset=utf-8`
    : file.mimeType;

  res.set("Content-Type", contentType);
  res.set(
    "Content-Disposition",
    buildContentDisposition("inline", file.originalName),
  );
  res.set("X-Content-Type-Options", "nosniff");
  res.set("Cache-Control", "no-store");
  res.set("Content-Security-Policy", PREVIEW_SANDBOX_CSP);
  res.set("Content-Length", String(plaintext.length));
  return res.status(200).send(plaintext);
}

// Runs owner-only on-demand decryption and SHA-256 integrity verification.
export async function verifyFile(req, res) {
  const { file, permission, exists } = await accessService.getAuthorizedFile(
    req.user.id,
    req.params.id,
  );

  if (!file || permission !== "owner") {
    return denyFileAccess(req, res, exists);
  }

  let sha256;
  try {
    ({ sha256 } = await fileContentService.fetchAndVerifyFile(file));
  } catch (err) {
    if (err instanceof FileIntegrityError) {
      await logEvent(req, "INTEGRITY_FAILURE", {
        resourceType: "file",
        resourceId: file.id,
        success: false,
        details: { operation: "verify", reason: err.reason },
      });
      return res
        .status(500)
        .json({ error: "File integrity verification failed" });
    }
    throw err;
  }

  return res.status(200).json({ verified: true, sha256 });
}

// Deletes a file's encrypted storage object and database record for its owner.
export async function deleteFile(req, res) {
  const { file, permission, exists } = await accessService.getAuthorizedFile(
    req.user.id,
    req.params.id,
  );

  if (!file || permission !== "owner") {
    return denyFileAccess(req, res, exists);
  }

  // Delete storage object first so transient storage failures never leave orphans.
  await storageService.deleteObject(file.storagePath);
  await db
    .delete(files)
    .where(and(eq(files.id, file.id), eq(files.ownerId, req.user.id)));

  await logEvent(req, "FILE_DELETE", {
    resourceType: "file",
    resourceId: file.id,
    success: true,
    details: {
      fileName: file.originalName,
      mimeType: file.mimeType,
      sizeBytes: file.sizeBytes,
    },
  });

  return res.status(204).send();
}
