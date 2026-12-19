import { cryptoService } from "./crypto.service.js";
import { storageService } from "./storage.service.js";

const REQUIRED_CRYPTO_FIELDS = [
  "iv",
  "authTag",
  "encryptedKey",
  "keyIv",
  "keyAuthTag",
];

// Indicates that a stored file failed decryption or SHA-256 verification.
export class FileIntegrityError extends Error {
  constructor(reason, options) {
    super("File integrity verification failed", options);
    this.name = "FileIntegrityError";
    this.reason = reason;
  }
}

// Checks that a file record contains all envelope encryption metadata fields.
function hasEncryptionMetadata(file) {
  if (
    !file ||
    !file.isEncrypted ||
    typeof file.storagePath !== "string" ||
    file.storagePath.length === 0
  ) {
    return false;
  }
  return REQUIRED_CRYPTO_FIELDS.every(
    (field) => typeof file[field] === "string" && file[field].length > 0,
  );
}

// Fetches ciphertext from storage, decrypts it, and verifies its SHA-256 digest.
export async function fetchAndVerifyFile(file) {
  if (!hasEncryptionMetadata(file)) {
    throw new FileIntegrityError("missing_encryption_metadata");
  }

  const ciphertext = await storageService.getObject(file.storagePath);

  let plaintext;
  try {
    plaintext = cryptoService.decryptFile(ciphertext, file);
  } catch (err) {
    throw new FileIntegrityError("decryption_failed", { cause: err });
  }

  if (!cryptoService.verifySha256(plaintext, file.sha256)) {
    throw new FileIntegrityError("sha256_mismatch");
  }

  return { plaintext, sha256: file.sha256 };
}

export const fileContentService = {
  fetchAndVerifyFile,
};
