import { randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  decryptFile,
  encryptFile,
  generateShareToken,
  hashToken,
  sha256,
  verifySha256,
} from "../services/crypto.service.js";

function flipFirstByteBase64(b64) {
  const buf = Buffer.from(b64, "base64");
  buf[0] ^= 0xff;
  return buf.toString("base64");
}

describe("crypto.service", () => {
  it("encrypts and decrypts binary and empty buffers back to exact plaintext", () => {
    for (const plaintext of [
      Buffer.from("Confidential Lockbox payload", "utf8"),
      Buffer.from([0x00, 0xff, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]),
      Buffer.alloc(0),
    ]) {
      const encrypted = encryptFile(plaintext);
      if (plaintext.length > 0) {
        assert.equal(encrypted.ciphertext.equals(plaintext), false);
      }
      const decrypted = decryptFile(encrypted.ciphertext, encrypted);
      assert.ok(decrypted.equals(plaintext));
    }
  });

  it("uses fresh DEKs and IVs on every encryption call", () => {
    const plaintext = Buffer.from("same content every time");
    const first = encryptFile(plaintext);
    const second = encryptFile(plaintext);

    assert.equal(first.ciphertext.equals(second.ciphertext), false);
    assert.notEqual(first.iv, second.iv);
    assert.notEqual(first.encryptedKey, second.encryptedKey);
    assert.notEqual(first.keyIv, second.keyIv);
  });

  it("rejects tampering with ciphertext or any AES-GCM metadata field", () => {
    const plaintext = Buffer.from("tamper sensitive data");
    const encrypted = encryptFile(plaintext);

    const badCiphertext = Buffer.from(encrypted.ciphertext);
    badCiphertext[0] ^= 0xff;
    assert.throws(() => decryptFile(badCiphertext, encrypted));

    for (const field of [
      "iv",
      "authTag",
      "encryptedKey",
      "keyIv",
      "keyAuthTag",
    ]) {
      assert.throws(
        () =>
          decryptFile(encrypted.ciphertext, {
            ...encrypted,
            [field]: flipFirstByteBase64(encrypted[field]),
          }),
        `expected failure when ${field} is tampered`,
      );
    }
  });

  it("fails to decrypt with a different master key (KEK)", () => {
    const kekA = randomBytes(32);
    const kekB = randomBytes(32);
    const encrypted = encryptFile(Buffer.from("secret"), kekA);

    assert.throws(() => decryptFile(encrypted.ciphertext, encrypted, kekB));
  });

  it("computes and verifies SHA-256 digests in constant time", () => {
    const data = Buffer.from("integrity check bytes");
    const digest = sha256(data);

    assert.match(digest, /^[0-9a-f]{64}$/);
    assert.equal(verifySha256(data, digest), true);
    assert.equal(verifySha256(data, digest.toUpperCase()), true);
    assert.equal(verifySha256(Buffer.from("modified"), digest), false);
    assert.equal(verifySha256(data, "not-a-hex-digest"), false);
  });

  it("hashes share tokens consistently to 64-char hex", () => {
    const a = hashToken("token-1");
    const b = hashToken("token-2");
    assert.match(a, /^[0-9a-f]{64}$/);
    assert.equal(a, hashToken("token-1"));
    assert.notEqual(a, b);
  });

  it("generates unique 43-char base64url share tokens that hash cleanly", () => {
    const first = generateShareToken();
    const second = generateShareToken();
    assert.match(first, /^[A-Za-z0-9_-]{43}$/);
    assert.match(second, /^[A-Za-z0-9_-]{43}$/);
    assert.notEqual(first, second);
    assert.match(hashToken(first), /^[0-9a-f]{64}$/);
  });
});
