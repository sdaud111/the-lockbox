import { describe, it, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { encryptFile, sha256 } from "../services/crypto.service.js";
import { storageService } from "../services/storage.service.js";
import {
  FileIntegrityError,
  fetchAndVerifyFile,
} from "../services/fileContent.service.js";

const SAMPLE_BYTES = Buffer.from("Confidential Lockbox payload\n", "utf8");

function buildEncryptedFixture(plaintext = SAMPLE_BYTES) {
  const encrypted = encryptFile(plaintext);
  const fileRecord = {
    id: "550e8400-e29b-41d4-a716-446655440000",
    storagePath: "user-1/550e8400-e29b-41d4-a716-446655440000.enc",
    sha256: sha256(plaintext),
    isEncrypted: true,
    iv: encrypted.iv,
    authTag: encrypted.authTag,
    encryptedKey: encrypted.encryptedKey,
    keyIv: encrypted.keyIv,
    keyAuthTag: encrypted.keyAuthTag,
  };
  return { fileRecord, ciphertext: encrypted.ciphertext };
}

afterEach(() => {
  mock.restoreAll();
});

describe("fileContent.service", () => {
  it("fetches, decrypts, and verifies a valid encrypted file", async () => {
    const { fileRecord, ciphertext } = buildEncryptedFixture();
    const getObject = mock.method(
      storageService,
      "getObject",
      async () => ciphertext,
    );

    const result = await fetchAndVerifyFile(fileRecord);

    assert.equal(getObject.mock.callCount(), 1);
    assert.equal(getObject.mock.calls[0].arguments[0], fileRecord.storagePath);
    assert.ok(result.plaintext.equals(SAMPLE_BYTES));
    assert.equal(result.sha256, fileRecord.sha256);
  });

  it("throws FileIntegrityError without calling storage when encryption metadata is missing", async () => {
    const getObject = mock.method(storageService, "getObject", async () => {
      throw new Error("should not call storage");
    });

    const { fileRecord } = buildEncryptedFixture();

    await assert.rejects(
      fetchAndVerifyFile({ ...fileRecord, isEncrypted: false }),
      (err) =>
        err instanceof FileIntegrityError &&
        err.reason === "missing_encryption_metadata",
    );

    for (const field of [
      "iv",
      "authTag",
      "encryptedKey",
      "keyIv",
      "keyAuthTag",
    ]) {
      await assert.rejects(
        fetchAndVerifyFile({ ...fileRecord, [field]: null }),
        (err) =>
          err instanceof FileIntegrityError &&
          err.reason === "missing_encryption_metadata",
      );
    }

    assert.equal(getObject.mock.callCount(), 0);
  });

  it("throws FileIntegrityError with decryption_failed when ciphertext is tampered", async () => {
    const { fileRecord, ciphertext } = buildEncryptedFixture();
    const tampered = Buffer.from(ciphertext);
    tampered[0] ^= 0xff;

    mock.method(storageService, "getObject", async () => tampered);

    await assert.rejects(
      fetchAndVerifyFile(fileRecord),
      (err) =>
        err instanceof FileIntegrityError && err.reason === "decryption_failed",
    );
  });

  it("throws FileIntegrityError with decryption_failed when authTag is altered", async () => {
    const { fileRecord, ciphertext } = buildEncryptedFixture();
    const badTag = Buffer.from(fileRecord.authTag, "base64");
    badTag[0] ^= 0xff;

    mock.method(storageService, "getObject", async () => ciphertext);

    await assert.rejects(
      fetchAndVerifyFile({
        ...fileRecord,
        authTag: badTag.toString("base64"),
      }),
      (err) =>
        err instanceof FileIntegrityError && err.reason === "decryption_failed",
    );
  });

  it("throws FileIntegrityError with sha256_mismatch when stored digest does not match plaintext", async () => {
    const { fileRecord, ciphertext } = buildEncryptedFixture();
    const wrongHash = "0".repeat(64);

    mock.method(storageService, "getObject", async () => ciphertext);

    await assert.rejects(
      fetchAndVerifyFile({ ...fileRecord, sha256: wrongHash }),
      (err) =>
        err instanceof FileIntegrityError && err.reason === "sha256_mismatch",
    );
  });

  it("propagates storage transport errors without wrapping them as FileIntegrityError", async () => {
    const { fileRecord } = buildEncryptedFixture();
    const storageErr = new Error("Storage download failed: network timeout");

    mock.method(storageService, "getObject", async () => {
      throw storageErr;
    });

    await assert.rejects(
      fetchAndVerifyFile(fileRecord),
      (err) => err === storageErr && !(err instanceof FileIntegrityError),
    );
  });
});
