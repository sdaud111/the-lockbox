import { describe, it, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../app.js";
import { auth } from "../auth.js";
import { db } from "../db/index.js";
import { auditLogs, files, shareLinks } from "../db/schema.js";
import {
  encryptFile,
  generateShareToken,
  hashToken,
  sha256,
} from "../services/crypto.service.js";
import { storageService } from "../services/storage.service.js";

const FILE_ID = "550e8400-e29b-41d4-a716-446655440000";
const LINK_ID = "770e8400-e29b-41d4-a716-446655440002";
const VALID_TOKEN = generateShareToken();
const SAMPLE_PDF = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n");
const SAMPLE_TXT = Buffer.from("Hello from Lockbox public preview!\n", "utf8");
const FUTURE_ISO = new Date(Date.now() + 60 * 60 * 1000).toISOString();
const PAST_ISO = new Date(Date.now() - 60 * 1000).toISOString();
const HIDDEN_FILE_FIELDS = [
  "ownerId",
  "storagePath",
  "iv",
  "authTag",
  "encryptedKey",
  "keyIv",
  "keyAuthTag",
  "updatedAt",
  "tokenHash",
];

function buildEncryptedFixture(fileOverrides = {}, linkOverrides = {}) {
  const plaintext = fileOverrides.plaintext ?? SAMPLE_PDF;
  const encrypted = encryptFile(plaintext);
  const file = {
    id: FILE_ID,
    ownerId: "owner-123",
    originalName: "report.pdf",
    mimeType: "application/pdf",
    sizeBytes: plaintext.length,
    storagePath: `owner-123/${FILE_ID}.enc`,
    sha256: sha256(plaintext),
    isEncrypted: true,
    iv: encrypted.iv,
    authTag: encrypted.authTag,
    encryptedKey: encrypted.encryptedKey,
    keyIv: encrypted.keyIv,
    keyAuthTag: encrypted.keyAuthTag,
    createdAt: "2026-12-05T10:00:00.000Z",
    updatedAt: "2026-12-05T10:00:00.000Z",
    ...fileOverrides,
  };
  delete file.plaintext;

  const link = {
    id: LINK_ID,
    fileId: FILE_ID,
    permission: "download",
    expiresAt: FUTURE_ISO,
    revokedAt: null,
    ...linkOverrides,
  };

  return { row: { link, file }, ciphertext: encrypted.ciphertext, plaintext };
}

function mockPublicSelect(rows = []) {
  return mock.method(db, "select", () => ({
    from: (table) => {
      assert.equal(table, shareLinks);
      return {
        innerJoin: (joinedTable) => {
          assert.equal(joinedTable, files);
          return {
            where: () => ({
              limit: async () => rows,
            }),
          };
        },
      };
    },
  }));
}

function mockAccessCountUpdate(result = [{ id: LINK_ID, accessCount: 1 }]) {
  return mock.method(db, "update", (table) => {
    assert.equal(table, shareLinks);
    return {
      set: () => ({
        where: () => ({
          returning: async () => result,
        }),
      }),
    };
  });
}

function mockAuditInsert() {
  const insertedAudits = [];
  mock.method(db, "insert", (table) => ({
    values: (row) => {
      if (table === auditLogs) {
        insertedAudits.push(row);
        return Promise.resolve();
      }
      throw new Error("Unexpected table insert");
    },
  }));
  return insertedAudits;
}

beforeEach(() => {
  mock.method(console, "error", () => {});
});

afterEach(() => {
  mock.restoreAll();
});

describe("GET /api/public/links/:token", () => {
  it("returns 404 without querying DB or calling getSession for malformed tokens", async () => {
    const getSession = mock.method(auth.api, "getSession", () => {
      throw new Error("public route must not require auth session");
    });
    const select = mock.method(db, "select", () => {
      throw new Error("should not query DB for malformed token");
    });

    const shortRes = await request(app).get("/api/public/links/too-short");
    const badCharsRes = await request(app).get(
      `/api/public/links/${"!".repeat(43)}`,
    );

    assert.equal(shortRes.status, 404);
    assert.deepEqual(shortRes.body, { error: "Not found" });
    assert.equal(badCharsRes.status, 404);
    assert.equal(getSession.mock.callCount(), 0);
    assert.equal(select.mock.callCount(), 0);
  });

  it("returns 404 when token does not exist, is expired, or is revoked", async () => {
    const expired = buildEncryptedFixture({}, { expiresAt: PAST_ISO });
    const revoked = buildEncryptedFixture({}, { revokedAt: PAST_ISO });

    for (const rows of [[], [expired.row], [revoked.row]]) {
      mock.restoreAll();
      mock.method(console, "error", () => {});
      mockPublicSelect(rows);

      const res = await request(app).get(`/api/public/links/${VALID_TOKEN}`);
      assert.equal(res.status, 404);
      assert.deepEqual(res.body, { error: "Not found" });
    }
  });

  it("returns sanitized metadata without auth, sets no-store + strict RateLimit-Policy, and audits LINK_ACCESS", async () => {
    const getSession = mock.method(auth.api, "getSession", () => {
      throw new Error("public route must not require auth session");
    });
    const { row } = buildEncryptedFixture({}, { permission: "view" });
    mockPublicSelect([row]);
    const audits = mockAuditInsert();

    const res = await request(app).get(`/api/public/links/${VALID_TOKEN}`);

    assert.equal(res.status, 200);
    assert.equal(getSession.mock.callCount(), 0);
    assert.equal(res.headers["cache-control"], "no-store");
    assert.match(res.headers["ratelimit-policy"], /q=30/);
    assert.deepEqual(res.body.link, {
      permission: "view",
      expiresAt: FUTURE_ISO,
    });
    assert.equal(res.body.file.id, FILE_ID);
    assert.equal(res.body.file.originalName, "report.pdf");
    for (const field of HIDDEN_FILE_FIELDS) {
      assert.equal(field in res.body.file, false, `must not expose ${field}`);
    }

    assert.equal(audits.length, 1);
    assert.equal(audits[0].actorUserId, null);
    assert.equal(audits[0].action, "LINK_ACCESS");
    assert.equal(audits[0].resourceType, "link");
    assert.equal(audits[0].resourceId, LINK_ID);
    assert.equal(audits[0].success, true);
    assert.deepEqual(audits[0].details, {
      fileId: FILE_ID,
      permission: "view",
      operation: "metadata",
    });
    const detailsJson = JSON.stringify(audits[0].details);
    assert.equal(detailsJson.includes(VALID_TOKEN), false);
    assert.equal(detailsJson.includes(hashToken(VALID_TOKEN)), false);
  });
});

describe("GET /api/public/links/:token/download", () => {
  it("returns 404 without touching storage for expired or revoked links", async () => {
    const expired = buildEncryptedFixture({}, { expiresAt: PAST_ISO });
    const revoked = buildEncryptedFixture({}, { revokedAt: PAST_ISO });

    for (const rows of [[expired.row], [revoked.row]]) {
      mock.restoreAll();
      mock.method(console, "error", () => {});
      mockPublicSelect(rows);
      const getObject = mock.method(storageService, "getObject", () => {
        throw new Error("should not fetch storage");
      });

      const res = await request(app).get(
        `/api/public/links/${VALID_TOKEN}/download`,
      );
      assert.equal(res.status, 404);
      assert.equal(getObject.mock.callCount(), 0);
    }
  });

  it("returns 404 and logs ACCESS_DENIED for view-only links without fetching storage", async () => {
    const { row } = buildEncryptedFixture({}, { permission: "view" });
    mockPublicSelect([row]);
    const audits = mockAuditInsert();
    const getObject = mock.method(storageService, "getObject", () => {
      throw new Error("should not fetch storage");
    });
    const update = mock.method(db, "update", () => {
      throw new Error("should not increment accessCount");
    });

    const res = await request(app).get(
      `/api/public/links/${VALID_TOKEN}/download`,
    );

    assert.equal(res.status, 404);
    assert.deepEqual(res.body, { error: "Not found" });
    assert.equal(getObject.mock.callCount(), 0);
    assert.equal(update.mock.callCount(), 0);
    assert.equal(audits.length, 1);
    assert.equal(audits[0].action, "ACCESS_DENIED");
    assert.equal(audits[0].resourceType, "link");
    assert.equal(audits[0].resourceId, LINK_ID);
    assert.equal(audits[0].success, false);
    assert.deepEqual(audits[0].details, {
      fileId: FILE_ID,
      reason: "insufficient_permission",
    });
  });

  it("decrypts, verifies, increments accessCount, audits LINK_ACCESS, and streams attachment", async () => {
    const { row, ciphertext, plaintext } = buildEncryptedFixture(
      {},
      { permission: "download" },
    );
    mockPublicSelect([row]);
    const update = mockAccessCountUpdate([{ id: LINK_ID, accessCount: 1 }]);
    const audits = mockAuditInsert();
    mock.method(storageService, "getObject", async () => ciphertext);

    const res = await request(app)
      .get(`/api/public/links/${VALID_TOKEN}/download`)
      .buffer(true)
      .parse((resStream, cb) => {
        const chunks = [];
        resStream.on("data", (c) => chunks.push(c));
        resStream.on("end", () => cb(null, Buffer.concat(chunks)));
      });

    assert.equal(res.status, 200);
    assert.ok(Buffer.isBuffer(res.body));
    assert.ok(res.body.equals(plaintext));
    assert.equal(res.headers["content-type"], "application/pdf");
    assert.match(
      res.headers["content-disposition"],
      /^attachment; filename="report\.pdf"/,
    );
    assert.equal(res.headers["x-content-type-options"], "nosniff");
    assert.equal(res.headers["cache-control"], "no-store");
    assert.equal(res.headers["content-length"], String(plaintext.length));
    assert.equal(update.mock.callCount(), 1);

    assert.equal(audits.length, 1);
    assert.equal(audits[0].actorUserId, null);
    assert.equal(audits[0].action, "LINK_ACCESS");
    assert.equal(audits[0].resourceType, "link");
    assert.equal(audits[0].resourceId, LINK_ID);
    assert.equal(audits[0].success, true);
    assert.deepEqual(audits[0].details, {
      fileId: FILE_ID,
      permission: "download",
      operation: "download",
      sizeBytes: plaintext.length,
    });
  });

  it("returns 500 and audits INTEGRITY_FAILURE without incrementing accessCount on tampered ciphertext", async () => {
    const { row, ciphertext } = buildEncryptedFixture(
      {},
      { permission: "download" },
    );
    const tampered = Buffer.from(ciphertext);
    tampered[0] ^= 0xff;

    mockPublicSelect([row]);
    const update = mock.method(db, "update", () => {
      throw new Error("should not increment accessCount on integrity failure");
    });
    const audits = mockAuditInsert();
    mock.method(storageService, "getObject", async () => tampered);

    const res = await request(app).get(
      `/api/public/links/${VALID_TOKEN}/download`,
    );

    assert.equal(res.status, 500);
    assert.deepEqual(res.body, { error: "File integrity verification failed" });
    assert.equal(update.mock.callCount(), 0);
    assert.equal(audits.length, 1);
    assert.equal(audits[0].action, "INTEGRITY_FAILURE");
    assert.equal(audits[0].resourceType, "file");
    assert.equal(audits[0].resourceId, FILE_ID);
    assert.equal(audits[0].success, false);
    assert.equal(audits[0].details.operation, "public_download");
    assert.equal(audits[0].details.linkId, LINK_ID);
  });

  it("returns 404 without auditing LINK_ACCESS if link is concurrently revoked before increment", async () => {
    const { row, ciphertext } = buildEncryptedFixture(
      {},
      { permission: "download" },
    );
    mockPublicSelect([row]);
    mockAccessCountUpdate([]);
    const audits = mockAuditInsert();
    mock.method(storageService, "getObject", async () => ciphertext);

    const res = await request(app).get(
      `/api/public/links/${VALID_TOKEN}/download`,
    );

    assert.equal(res.status, 404);
    assert.deepEqual(res.body, { error: "Not found" });
    assert.equal(audits.length, 0);
  });
});

describe("GET /api/public/links/:token/preview", () => {
  it("serves allowlisted PDF inline with sandbox CSP for view-only links and audits LINK_ACCESS", async () => {
    const { row, ciphertext, plaintext } = buildEncryptedFixture(
      {},
      { permission: "view" },
    );
    mockPublicSelect([row]);
    const update = mockAccessCountUpdate([{ id: LINK_ID, accessCount: 1 }]);
    const audits = mockAuditInsert();
    mock.method(storageService, "getObject", async () => ciphertext);

    const res = await request(app)
      .get(`/api/public/links/${VALID_TOKEN}/preview`)
      .buffer(true)
      .parse((resStream, cb) => {
        const chunks = [];
        resStream.on("data", (c) => chunks.push(c));
        resStream.on("end", () => cb(null, Buffer.concat(chunks)));
      });

    assert.equal(res.status, 200);
    assert.ok(res.body.equals(plaintext));
    assert.equal(res.headers["content-type"], "application/pdf");
    assert.match(
      res.headers["content-disposition"],
      /^inline; filename="report\.pdf"/,
    );
    assert.equal(res.headers["x-content-type-options"], "nosniff");
    assert.equal(res.headers["cache-control"], "no-store");
    assert.equal(
      res.headers["content-security-policy"],
      "default-src 'none'; sandbox",
    );
    assert.equal(res.headers["content-length"], String(plaintext.length));
    assert.equal(update.mock.callCount(), 1);
    assert.equal(audits.length, 1);
    assert.equal(audits[0].action, "LINK_ACCESS");
    assert.equal(audits[0].details.operation, "preview");
  });

  it("appends charset=utf-8 for text/plain previews on download links", async () => {
    const { row, ciphertext, plaintext } = buildEncryptedFixture(
      {
        plaintext: SAMPLE_TXT,
        originalName: "notes.txt",
        mimeType: "text/plain",
      },
      { permission: "download" },
    );
    mockPublicSelect([row]);
    mockAccessCountUpdate([{ id: LINK_ID, accessCount: 2 }]);
    mockAuditInsert();
    mock.method(storageService, "getObject", async () => ciphertext);

    const res = await request(app).get(
      `/api/public/links/${VALID_TOKEN}/preview`,
    );

    assert.equal(res.status, 200);
    assert.equal(res.text, plaintext.toString("utf8"));
    assert.equal(res.headers["content-type"], "text/plain; charset=utf-8");
    assert.equal(
      res.headers["content-security-policy"],
      "default-src 'none'; sandbox",
    );
  });

  it("returns 415 for non-previewable MIME types without touching storage or incrementing accessCount", async () => {
    const { row } = buildEncryptedFixture(
      {
        originalName: "legacy.doc",
        mimeType: "application/msword",
      },
      { permission: "view" },
    );
    mockPublicSelect([row]);
    const getObject = mock.method(storageService, "getObject", () => {
      throw new Error("should not fetch storage");
    });
    const update = mock.method(db, "update", () => {
      throw new Error("should not increment accessCount");
    });

    const res = await request(app).get(
      `/api/public/links/${VALID_TOKEN}/preview`,
    );

    assert.equal(res.status, 415);
    assert.deepEqual(res.body, {
      error: "Preview is not supported for this file type",
    });
    assert.equal(getObject.mock.callCount(), 0);
    assert.equal(update.mock.callCount(), 0);
  });

  it("returns 404 for expired or revoked links", async () => {
    const expired = buildEncryptedFixture({}, { expiresAt: PAST_ISO });
    mockPublicSelect([expired.row]);

    const res = await request(app).get(
      `/api/public/links/${VALID_TOKEN}/preview`,
    );

    assert.equal(res.status, 404);
    assert.deepEqual(res.body, { error: "Not found" });
  });

  it("returns 500 and audits INTEGRITY_FAILURE without incrementing accessCount on tampered ciphertext", async () => {
    const { row, ciphertext } = buildEncryptedFixture(
      {},
      { permission: "view" },
    );
    const tampered = Buffer.from(ciphertext);
    tampered[0] ^= 0xff;

    mockPublicSelect([row]);
    const update = mock.method(db, "update", () => {
      throw new Error("should not increment accessCount on integrity failure");
    });
    const audits = mockAuditInsert();
    mock.method(storageService, "getObject", async () => tampered);

    const res = await request(app).get(
      `/api/public/links/${VALID_TOKEN}/preview`,
    );

    assert.equal(res.status, 500);
    assert.deepEqual(res.body, { error: "File integrity verification failed" });
    assert.equal(update.mock.callCount(), 0);
    assert.equal(audits.length, 1);
    assert.equal(audits[0].action, "INTEGRITY_FAILURE");
    assert.equal(audits[0].details.operation, "public_preview");
  });
});

describe("public share-link rate limit burst", () => {
  it("returns 429 JSON with Retry-After once the 30-request public window is exceeded", async () => {
    let blocked = null;
    for (let i = 0; i < 31; i++) {
      const res = await request(app).get("/api/public/links/not-a-valid-token");
      if (res.status === 429) {
        blocked = res;
        break;
      }
    }

    assert.ok(blocked, "expected 429 within 31 requests");
    assert.equal(blocked.status, 429);
    assert.deepEqual(blocked.body, {
      error: "Too many requests, please try again later.",
    });
    assert.ok(blocked.headers["retry-after"]);
  });
});
