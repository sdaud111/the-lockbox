import multer from "multer";
import { MAX_UPLOAD_SIZE_BYTES } from "../services/fileValidation.service.js";
import { logEvent } from "../services/audit.service.js";

const parseSingleFile = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_SIZE_BYTES,
    files: 1,
    fields: 5,
    fieldSize: 1024,
    parts: 6,
  },
}).single("file");

/**
 * Parses a single multipart file upload into `req.file.buffer` with a 10 MB cap.
 * Maps Multer errors to clean JSON 413/400 responses and records an audit event.
 */
export function uploadSingleFile(req, res, next) {
  parseSingleFile(req, res, async (err) => {
    if (!err) return next();

    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        await logEvent(req, "FILE_UPLOAD_REJECTED", {
          resourceType: "file",
          success: false,
          details: {
            reason: "file_too_large",
            maxBytes: MAX_UPLOAD_SIZE_BYTES,
          },
        });
        return res
          .status(413)
          .json({ error: "File exceeds the 10 MB size limit" });
      }

      await logEvent(req, "FILE_UPLOAD_REJECTED", {
        resourceType: "file",
        success: false,
        details: { reason: err.code },
      });
      return res.status(400).json({ error: "Invalid file upload" });
    }

    return next(err);
  });
}
