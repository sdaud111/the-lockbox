import path from "node:path";
import { fileTypeFromBuffer } from "file-type";

export const MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_FILENAME_LENGTH = 255;

export const ALLOWED_TYPES = Object.freeze({
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xls": "application/vnd.ms-excel",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".ppt": "application/vnd.ms-powerpoint",
  ".pptx":
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".txt": "text/plain",
  ".csv": "text/csv",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
});

export const ALLOWED_EXTENSIONS = Object.freeze(Object.keys(ALLOWED_TYPES));

const LEGACY_OFFICE_EXTENSIONS = new Set([".doc", ".xls", ".ppt"]);
const TEXT_EXTENSIONS = new Set([".txt", ".csv"]);
const CONTROL_CHARS_RE = /[\x00-\x1f\x7f]/g;
const utf8Decoder = new TextDecoder("utf-8", { fatal: true });

function fail(status, reason, error) {
  return { valid: false, status, reason, error };
}

/**
 * Strips directory components and control characters, rejecting empty or
 * dot-only names. Truncates overly long names while keeping the extension.
 */
export function sanitizeFilename(rawName) {
  if (typeof rawName !== "string") return null;

  const base = path.posix
    .basename(rawName.replaceAll("\\", "/"))
    .replace(CONTROL_CHARS_RE, "")
    .trim();

  if (!base || base === "." || base === "..") return null;
  if (base.length <= MAX_FILENAME_LENGTH) return base;

  const ext = path.posix.extname(base);
  const stem = base.slice(0, base.length - ext.length);
  const maxStem = MAX_FILENAME_LENGTH - ext.length;
  if (maxStem <= 0) return base.slice(0, MAX_FILENAME_LENGTH);
  return `${stem.slice(0, maxStem)}${ext}`;
}

/**
 * Validates size, filename, extension allowlist, and magic-byte / UTF-8
 * content for an uploaded Multer file object.
 */
export async function validateUploadedFile(
  file,
  { maxSizeBytes = MAX_UPLOAD_SIZE_BYTES } = {},
) {
  if (!file || !Buffer.isBuffer(file.buffer)) {
    return fail(400, "missing_file", "No file uploaded");
  }

  if (file.buffer.length === 0) {
    return fail(400, "empty_file", "Uploaded file is empty");
  }

  if (file.buffer.length > maxSizeBytes) {
    return fail(413, "file_too_large", "File exceeds the 10 MB size limit");
  }

  const originalName = sanitizeFilename(file.originalname);
  if (!originalName) {
    return fail(400, "invalid_filename", "Invalid file name");
  }

  const ext = path.posix.extname(originalName).toLowerCase();
  const expectedMime = ALLOWED_TYPES[ext];
  if (!expectedMime) {
    return fail(400, "unsupported_extension", "Unsupported file type");
  }

  const detected = await fileTypeFromBuffer(file.buffer);

  if (TEXT_EXTENSIONS.has(ext)) {
    if (detected) {
      return fail(
        400,
        "mime_mismatch",
        "File content does not match its extension",
      );
    }
    if (file.buffer.includes(0)) {
      return fail(
        400,
        "invalid_text_content",
        "Text file contains binary data",
      );
    }
    try {
      utf8Decoder.decode(file.buffer);
    } catch {
      return fail(400, "invalid_utf8", "Text file must be valid UTF-8");
    }
  } else if (LEGACY_OFFICE_EXTENSIONS.has(ext)) {
    if (
      !detected ||
      (detected.mime !== "application/x-cfb" && detected.mime !== expectedMime)
    ) {
      return fail(
        400,
        "mime_mismatch",
        "File content does not match its extension",
      );
    }
  } else if (!detected || detected.mime !== expectedMime) {
    return fail(
      400,
      "mime_mismatch",
      "File content does not match its extension",
    );
  }

  return {
    valid: true,
    originalName,
    mimeType: expectedMime,
    sizeBytes: file.buffer.length,
  };
}
