import { randomUUID } from "node:crypto";
import { desc, eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { files } from "../db/schema.js";
import { accessService } from "../services/access.service.js";
import { cryptoService } from "../services/crypto.service.js";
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

// Projects a file record down to the safe metadata fields exposed to clients.
function toPublicFile(file) {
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
    .select(PUBLIC_FILE_COLUMNS)
    .from(files)
    .where(eq(files.ownerId, req.user.id))
    .orderBy(desc(files.createdAt));

  return res.status(200).json({ files: ownedFiles });
}

// Returns sanitized metadata for a single file the caller is authorized to view.
export async function getFileById(req, res) {
  const { file, exists } = await accessService.getAuthorizedFile(
    req.user.id,
    req.params.id,
  );

  if (!file) {
    if (exists) {
      await logEvent(req, "ACCESS_DENIED", {
        resourceType: "file",
        resourceId: req.params.id,
        success: false,
        details: { reason: "not_authorized" },
      });
    }
    return res.status(404).json({ error: "Not found" });
  }

  return res.status(200).json({ file: toPublicFile(file) });
}
