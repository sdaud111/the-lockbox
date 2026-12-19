import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { env } from "../config/env.js";

const ALGORITHM = "aes-256-gcm";
const KEY_BYTES = 32;
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;
const SHARE_TOKEN_BYTES = 32;
const SHA256_HEX_RE = /^[0-9a-f]{64}$/i;

function getMasterKey() {
  const kek = Buffer.from(env.FILE_ENCRYPTION_KEY, "base64");
  if (kek.length !== KEY_BYTES) {
    throw new Error("Master encryption key must be 32 bytes");
  }
  return kek;
}

function assertMasterKey(kek) {
  if (!Buffer.isBuffer(kek) || kek.length !== KEY_BYTES) {
    throw new Error("Master encryption key must be a 32-byte Buffer");
  }
}

function decodeBase64Fixed(value, expectedBytes, label) {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing ${label}`);
  }
  const buf = Buffer.from(value, "base64");
  if (buf.length !== expectedBytes) {
    throw new Error(`Invalid ${label} length`);
  }
  return buf;
}

/**
 * Computes the SHA-256 hex digest of a Buffer.
 */
export function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

/**
 * Constant-time comparison between `buffer`'s SHA-256 digest and a 64-char hex
 * digest stored in the database.
 */
export function verifySha256(buffer, expectedHex) {
  if (typeof expectedHex !== "string" || !SHA256_HEX_RE.test(expectedHex)) {
    return false;
  }
  const actual = createHash("sha256").update(buffer).digest();
  const expected = Buffer.from(expectedHex, "hex");
  return timingSafeEqual(actual, expected);
}

// Generates a cryptographically random 32-byte base64url share link token.
export function generateShareToken() {
  return randomBytes(SHARE_TOKEN_BYTES).toString("base64url");
}

/**
 * Computes the SHA-256 hex digest of a share link token (stored instead of the
 * raw token).
 */
export function hashToken(token) {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/**
 * Encrypts `plaintext` with AES-256-GCM envelope encryption:
 * 1. Generate a fresh 32-byte data encryption key (DEK) and 12-byte IV.
 * 2. Encrypt the file bytes with the DEK.
 * 3. Wrap (encrypt) the DEK with the master key (KEK) and a fresh 12-byte IV.
 */
export function encryptFile(plaintext, kek = getMasterKey()) {
  if (!Buffer.isBuffer(plaintext)) {
    throw new TypeError("Plaintext must be a Buffer");
  }
  assertMasterKey(kek);

  const dek = randomBytes(KEY_BYTES);
  const iv = randomBytes(IV_BYTES);
  const keyIv = randomBytes(IV_BYTES);

  try {
    const fileCipher = createCipheriv(ALGORITHM, dek, iv, {
      authTagLength: AUTH_TAG_BYTES,
    });
    const ciphertext = Buffer.concat([
      fileCipher.update(plaintext),
      fileCipher.final(),
    ]);
    const authTag = fileCipher.getAuthTag();

    const keyCipher = createCipheriv(ALGORITHM, kek, keyIv, {
      authTagLength: AUTH_TAG_BYTES,
    });
    const encryptedKey = Buffer.concat([
      keyCipher.update(dek),
      keyCipher.final(),
    ]);
    const keyAuthTag = keyCipher.getAuthTag();

    return {
      ciphertext,
      iv: iv.toString("base64"),
      authTag: authTag.toString("base64"),
      encryptedKey: encryptedKey.toString("base64"),
      keyIv: keyIv.toString("base64"),
      keyAuthTag: keyAuthTag.toString("base64"),
    };
  } finally {
    dek.fill(0);
  }
}

/**
 * Unwraps the per-file DEK using the master key (KEK) and decrypts
 * `ciphertext`. Throws if authentication tags fail (tampering or wrong key).
 */
export function decryptFile(ciphertext, meta, kek = getMasterKey()) {
  if (!Buffer.isBuffer(ciphertext)) {
    throw new TypeError("Ciphertext must be a Buffer");
  }
  assertMasterKey(kek);

  const iv = decodeBase64Fixed(meta?.iv, IV_BYTES, "iv");
  const authTag = decodeBase64Fixed(meta?.authTag, AUTH_TAG_BYTES, "authTag");
  const keyIv = decodeBase64Fixed(meta?.keyIv, IV_BYTES, "keyIv");
  const keyAuthTag = decodeBase64Fixed(
    meta?.keyAuthTag,
    AUTH_TAG_BYTES,
    "keyAuthTag",
  );
  const encryptedKey = decodeBase64Fixed(
    meta?.encryptedKey,
    KEY_BYTES,
    "encryptedKey",
  );

  const keyDecipher = createDecipheriv(ALGORITHM, kek, keyIv, {
    authTagLength: AUTH_TAG_BYTES,
  });
  keyDecipher.setAuthTag(keyAuthTag);
  const dek = Buffer.concat([
    keyDecipher.update(encryptedKey),
    keyDecipher.final(),
  ]);

  try {
    const fileDecipher = createDecipheriv(ALGORITHM, dek, iv, {
      authTagLength: AUTH_TAG_BYTES,
    });
    fileDecipher.setAuthTag(authTag);
    return Buffer.concat([
      fileDecipher.update(ciphertext),
      fileDecipher.final(),
    ]);
  } finally {
    dek.fill(0);
  }
}

export const cryptoService = {
  encryptFile,
  decryptFile,
  sha256,
  verifySha256,
  generateShareToken,
  hashToken,
};
