import { describe, it, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../app.js";
import { auth } from "../auth.js";
import { db } from "../db/index.js";
import { auditLogs, fileShares, files } from "../db/schema.js";
import {
  PUBLIC_FILE_COLUMNS,
  buildAttachmentDisposition,
} from "../controllers/files.controller.js";
import { encryptFile, sha256 } from "../services/crypto.service.js";
import { storageService } from "../services/storage.service.js";

const FILE_ID = "550e8400-e29b-41d4-a716-446655440000";
const SAMPLE_PDF = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n");
const HIDDEN_FIELDS = [
  "ownerId",
  "storagePath",
  "iv",
  "authTag",
  "encryptedKey",
  "keyIv",
  "keyAuthTag",
  "updatedAt",
];

function mockSession(user = { id: "user-123", role: "user" }) {
  mock.method(auth.api, "getSession", async () =>
    user ? { user, session: { id: "sess-1" } } : null,
  );
}

function mockAuditInsert() {
  const insertedAudits = [];
  mock.method(db, "insert", (table) => ({
    values: (row) => {
      if (table === auditLogs) {
        insertedAudits.push(row);
        return Promise.resolve();
      }
      throw new Error("Unexpected table");
    },
  }));
  return insertedAudits;
}

function buildFullFileRow(overrides = {}) {
  return {
    id: FILE_ID,
    ownerId: "user-123",
    originalName: "report.pdf",
    mimeType: "application/pdf",
    sizeBytes: 1024,
    storagePath: `user-123/${FILE_ID}.enc`,
    sha256: "a".repeat(64),
    isEncrypted: true,
    iv: "iv-secret",
    authTag: "tag-secret",
    encryptedKey: "key-secret",
    keyIv: "key-iv-secret",
    keyAuthTag: "key-tag-secret",
    createdAt: "2026-12-05T10:00:00.000Z",
    updatedAt: "2026-12-05T10:00:00.000Z",
    ...overrides,
  };
}

function buildEncryptedFileFixture(overrides = {}) {
  const plaintext = overrides.plaintext ?? SAMPLE_PDF;
  const encrypted = encryptFile(plaintext);
  const row = buildFullFileRow({
    sizeBytes: plaintext.length,
    sha256: sha256(plaintext),
    isEncrypted: true,
    iv: encrypted.iv,
    authTag: encrypted.authTag,
    encryptedKey: encrypted.encryptedKey,
    keyIv: encrypted.keyIv,
    keyAuthTag: encrypted.keyAuthTag,
    ...overrides,
  });
  return { row, ciphertext: encrypted.ciphertext, plaintext };
}

function mockSelectSingleFile(rows, shareRows = []) {
  return mock.method(db, "select", () => ({
    from: (table) => ({
      where: () => ({
        limit: async () => {
          if (table === files) return rows;
          if (table === fileShares) return shareRows;
          throw new Error("Unexpected table");
        },
      }),
    }),
  }));
}

beforeEach(() => {
  mock.method(console, "error", () => {});
});

afterEach(() => {
  mock.restoreAll();
});

describe("GET /api/files", () => {
  it("returns 401 when unauthenticated without querying DB", async () => {
    mockSession(null);
    const select = mock.method(db, "select", () => {
      throw new Error("should not query DB");
    });

    const res = await request(app).get("/api/files");

    assert.equal(res.status, 401);
    assert.equal(select.mock.callCount(), 0);
  });

  it("returns public file metadata and the latest active sharing date", async () => {
    mockSession({ id: "user-123", role: "user" });
    let capturedSelection;
    const rows = [
      {
        id: FILE_ID,
        originalName: "report.pdf",
        mimeType: "application/pdf",
        sizeBytes: 1024,
        sha256: "a".repeat(64),
        isEncrypted: true,
        createdAt: "2026-12-05T10:00:00.000Z",
        lastSharedAt: "2026-12-06T10:00:00.000Z",
      },
    ];

    mock.method(db, "select", (selection) => {
      capturedSelection = selection;
      return {
        from: () => ({
          where: () => ({
            orderBy: async () => rows,
          }),
        }),
      };
    });

    const res = await request(app).get("/api/files");

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { files: rows });
    assert.deepEqual(Object.keys(capturedSelection), [
      ...Object.keys(PUBLIC_FILE_COLUMNS),
      "lastSharedAt",
    ]);
    for (const hidden of HIDDEN_FIELDS) {
      assert.equal(hidden in capturedSelection, false);
    }
  });

  it("returns an empty array when the user owns no files", async () => {
    mockSession({ id: "user-123", role: "user" });
    mock.method(db, "select", () => ({
      from: () => ({
        where: () => ({
          orderBy: async () => [],
        }),
      }),
    }));

    const res = await request(app).get("/api/files");

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { files: [] });
  });
});

describe("GET /api/files/:id", () => {
  it("returns 401 when unauthenticated without querying DB", async () => {
    mockSession(null);
    const select = mock.method(db, "select", () => {
      throw new Error("should not query DB");
    });

    const res = await request(app).get(`/api/files/${FILE_ID}`);

    assert.equal(res.status, 401);
    assert.equal(select.mock.callCount(), 0);
  });

  it("returns 400 for an invalid UUID without querying DB", async () => {
    mockSession();
    const select = mock.method(db, "select", () => {
      throw new Error("should not query DB");
    });

    const res = await request(app).get("/api/files/not-a-uuid");

    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: "Invalid file ID" });
    assert.equal(select.mock.callCount(), 0);
  });

  it("returns 404 without logging ACCESS_DENIED when the file does not exist", async () => {
    mockSession();
    const insertedAudits = mockAuditInsert();
    mock.method(db, "select", () => ({
      from: () => ({
        where: () => ({
          limit: async () => [],
        }),
      }),
    }));

    const res = await request(app).get(`/api/files/${FILE_ID}`);

    assert.equal(res.status, 404);
    assert.deepEqual(res.body, { error: "Not found" });
    assert.equal(insertedAudits.length, 0);
  });

  it("returns 404 and logs ACCESS_DENIED when a non-owner requests an existing file", async () => {
    mockSession({ id: "attacker-999", role: "user" });
    const insertedAudits = mockAuditInsert();
    mockSelectSingleFile([buildFullFileRow({ ownerId: "owner-123" })]);

    const res = await request(app).get(`/api/files/${FILE_ID}`);

    assert.equal(res.status, 404);
    assert.deepEqual(res.body, { error: "Not found" });
    assert.equal(insertedAudits.length, 1);
    assert.equal(insertedAudits[0].action, "ACCESS_DENIED");
    assert.equal(insertedAudits[0].actorUserId, "attacker-999");
    assert.equal(insertedAudits[0].resourceType, "file");
    assert.equal(insertedAudits[0].resourceId, FILE_ID);
    assert.equal(insertedAudits[0].success, false);
  });

  it("returns 200 with sanitized metadata and owner permission for the file owner", async () => {
    mockSession({ id: "user-123", role: "user" });
    const fullRow = buildFullFileRow({ ownerId: "user-123" });
    mockSelectSingleFile([fullRow]);

    const res = await request(app).get(`/api/files/${FILE_ID}`);

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, {
      file: {
        id: fullRow.id,
        originalName: fullRow.originalName,
        mimeType: fullRow.mimeType,
        sizeBytes: fullRow.sizeBytes,
        sha256: fullRow.sha256,
        isEncrypted: fullRow.isEncrypted,
        createdAt: fullRow.createdAt,
      },
      permission: "owner",
    });
    for (const hidden of HIDDEN_FIELDS) {
      assert.equal(hidden in res.body.file, false);
    }
  });
});

describe("buildAttachmentDisposition", () => {
  it("builds ASCII fallback and RFC 5987 UTF-8 filename parameters", () => {
    const header = buildAttachmentDisposition("quarterly report (2026).pdf");
    assert.equal(
      header,
      "attachment; filename=\"quarterly report (2026).pdf\"; filename*=UTF-8''quarterly%20report%20%282026%29.pdf",
    );
  });

  it("sanitizes quotes, backslashes, newlines, and non-ASCII characters in the fallback", () => {
    const header = buildAttachmentDisposition('bad"\r\n\\résumé.pdf');
    assert.ok(header.startsWith('attachment; filename="bad____r_sum_.pdf"; '));
    assert.ok(
      header.includes("filename*=UTF-8''bad%22%0D%0A%5Cr%C3%A9sum%C3%A9.pdf"),
    );
  });
});

describe("GET /api/files/:id/download", () => {
  it("returns 401 when unauthenticated without touching DB or storage", async () => {
    mockSession(null);
    const select = mock.method(db, "select", () => {
      throw new Error("should not query DB");
    });
    const getObject = mock.method(storageService, "getObject", async () => {
      throw new Error("should not call storage");
    });

    const res = await request(app).get(`/api/files/${FILE_ID}/download`);

    assert.equal(res.status, 401);
    assert.equal(select.mock.callCount(), 0);
    assert.equal(getObject.mock.callCount(), 0);
  });

  it("returns 400 for an invalid UUID without touching DB or storage", async () => {
    mockSession();
    const select = mock.method(db, "select", () => {
      throw new Error("should not query DB");
    });
    const getObject = mock.method(storageService, "getObject", async () => {
      throw new Error("should not call storage");
    });

    const res = await request(app).get("/api/files/not-a-uuid/download");

    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: "Invalid file ID" });
    assert.equal(select.mock.callCount(), 0);
    assert.equal(getObject.mock.callCount(), 0);
  });

  it("returns 404 without logging ACCESS_DENIED when file does not exist", async () => {
    mockSession();
    const insertedAudits = mockAuditInsert();
    mockSelectSingleFile([]);

    const res = await request(app).get(`/api/files/${FILE_ID}/download`);

    assert.equal(res.status, 404);
    assert.deepEqual(res.body, { error: "Not found" });
    assert.equal(insertedAudits.length, 0);
  });

  it("returns 404, logs ACCESS_DENIED, and never calls storage for non-owners", async () => {
    mockSession({ id: "other-user", role: "user" });
    const insertedAudits = mockAuditInsert();
    mockSelectSingleFile([buildFullFileRow({ ownerId: "owner-123" })]);
    const getObject = mock.method(storageService, "getObject", async () => {
      throw new Error("should not call storage");
    });

    const res = await request(app).get(`/api/files/${FILE_ID}/download`);

    assert.equal(res.status, 404);
    assert.deepEqual(res.body, { error: "Not found" });
    assert.equal(getObject.mock.callCount(), 0);
    assert.equal(insertedAudits.length, 1);
    assert.equal(insertedAudits[0].action, "ACCESS_DENIED");
    assert.equal(insertedAudits[0].resourceId, FILE_ID);
    assert.equal(insertedAudits[0].success, false);
  });

  it("decrypts, verifies, sets safe download headers, and audits FILE_DOWNLOAD for the owner", async () => {
    mockSession({ id: "user-123", role: "user" });
    const insertedAudits = mockAuditInsert();
    const { row, ciphertext, plaintext } = buildEncryptedFileFixture({
      ownerId: "user-123",
      originalName: "quarterly report.pdf",
      mimeType: "application/pdf",
    });
    mockSelectSingleFile([row]);
    mock.method(storageService, "getObject", async () => ciphertext);

    const res = await request(app)
      .get(`/api/files/${FILE_ID}/download`)
      .buffer(true);

    assert.equal(res.status, 200);
    assert.ok(Buffer.isBuffer(res.body));
    assert.ok(res.body.equals(plaintext));
    assert.equal(res.headers["content-type"], "application/pdf");
    assert.equal(
      res.headers["content-disposition"],
      "attachment; filename=\"quarterly report.pdf\"; filename*=UTF-8''quarterly%20report.pdf",
    );
    assert.equal(res.headers["x-content-type-options"], "nosniff");
    assert.equal(res.headers["cache-control"], "no-store");
    assert.equal(res.headers["content-length"], String(plaintext.length));

    assert.equal(insertedAudits.length, 1);
    assert.equal(insertedAudits[0].action, "FILE_DOWNLOAD");
    assert.equal(insertedAudits[0].actorUserId, "user-123");
    assert.equal(insertedAudits[0].resourceId, FILE_ID);
    assert.equal(insertedAudits[0].success, true);
  });

  it("returns 500 and audits INTEGRITY_FAILURE when ciphertext is tampered", async () => {
    mockSession({ id: "user-123", role: "user" });
    const insertedAudits = mockAuditInsert();
    const { row, ciphertext } = buildEncryptedFileFixture({
      ownerId: "user-123",
    });
    const tampered = Buffer.from(ciphertext);
    tampered[0] ^= 0xff;

    mockSelectSingleFile([row]);
    mock.method(storageService, "getObject", async () => tampered);

    const res = await request(app).get(`/api/files/${FILE_ID}/download`);

    assert.equal(res.status, 500);
    assert.deepEqual(res.body, { error: "File integrity verification failed" });
    assert.equal(insertedAudits.length, 1);
    assert.equal(insertedAudits[0].action, "INTEGRITY_FAILURE");
    assert.equal(insertedAudits[0].success, false);
    assert.deepEqual(insertedAudits[0].details, {
      operation: "download",
      reason: "decryption_failed",
    });
  });

  it("returns 500 and audits INTEGRITY_FAILURE when stored sha256 does not match", async () => {
    mockSession({ id: "user-123", role: "user" });
    const insertedAudits = mockAuditInsert();
    const { row, ciphertext } = buildEncryptedFileFixture({
      ownerId: "user-123",
    });
    mockSelectSingleFile([{ ...row, sha256: "0".repeat(64) }]);
    mock.method(storageService, "getObject", async () => ciphertext);

    const res = await request(app).get(`/api/files/${FILE_ID}/download`);

    assert.equal(res.status, 500);
    assert.deepEqual(res.body, { error: "File integrity verification failed" });
    assert.equal(insertedAudits.length, 1);
    assert.equal(insertedAudits[0].action, "INTEGRITY_FAILURE");
    assert.equal(insertedAudits[0].success, false);
    assert.deepEqual(insertedAudits[0].details, {
      operation: "download",
      reason: "sha256_mismatch",
    });
  });

  it("returns generic 500 without INTEGRITY_FAILURE audit when storage download fails", async () => {
    mockSession({ id: "user-123", role: "user" });
    const insertedAudits = mockAuditInsert();
    const { row } = buildEncryptedFileFixture({ ownerId: "user-123" });
    mockSelectSingleFile([row]);
    mock.method(storageService, "getObject", async () => {
      throw new Error("Storage download failed: timeout");
    });

    const res = await request(app).get(`/api/files/${FILE_ID}/download`);

    assert.equal(res.status, 500);
    assert.deepEqual(res.body, { error: "Internal server error" });
    assert.equal(insertedAudits.length, 0);
  });
});

describe("POST /api/files/:id/verify", () => {
  it("returns 401 when unauthenticated", async () => {
    mockSession(null);

    const res = await request(app).post(`/api/files/${FILE_ID}/verify`);

    assert.equal(res.status, 401);
  });

  it("returns 400 for an invalid UUID", async () => {
    mockSession();

    const res = await request(app).post("/api/files/bad-uuid/verify");

    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: "Invalid file ID" });
  });

  it("returns 404 without ACCESS_DENIED when file does not exist", async () => {
    mockSession();
    const insertedAudits = mockAuditInsert();
    mockSelectSingleFile([]);

    const res = await request(app).post(`/api/files/${FILE_ID}/verify`);

    assert.equal(res.status, 404);
    assert.deepEqual(res.body, { error: "Not found" });
    assert.equal(insertedAudits.length, 0);
  });

  it("returns 404 and logs ACCESS_DENIED for non-owners", async () => {
    mockSession({ id: "other-user", role: "user" });
    const insertedAudits = mockAuditInsert();
    mockSelectSingleFile([buildFullFileRow({ ownerId: "owner-123" })]);

    const res = await request(app).post(`/api/files/${FILE_ID}/verify`);

    assert.equal(res.status, 404);
    assert.deepEqual(res.body, { error: "Not found" });
    assert.equal(insertedAudits.length, 1);
    assert.equal(insertedAudits[0].action, "ACCESS_DENIED");
  });

  it("returns 200 with verified=true and sha256 for intact file", async () => {
    mockSession({ id: "user-123", role: "user" });
    const { row, ciphertext } = buildEncryptedFileFixture({
      ownerId: "user-123",
    });
    mockSelectSingleFile([row]);
    mock.method(storageService, "getObject", async () => ciphertext);

    const res = await request(app).post(`/api/files/${FILE_ID}/verify`);

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { verified: true, sha256: row.sha256 });
  });

  it("returns 500 and audits INTEGRITY_FAILURE when ciphertext is tampered", async () => {
    mockSession({ id: "user-123", role: "user" });
    const insertedAudits = mockAuditInsert();
    const { row, ciphertext } = buildEncryptedFileFixture({
      ownerId: "user-123",
    });
    const tampered = Buffer.from(ciphertext);
    tampered[0] ^= 0xff;

    mockSelectSingleFile([row]);
    mock.method(storageService, "getObject", async () => tampered);

    const res = await request(app).post(`/api/files/${FILE_ID}/verify`);

    assert.equal(res.status, 500);
    assert.deepEqual(res.body, { error: "File integrity verification failed" });
    assert.equal(insertedAudits.length, 1);
    assert.equal(insertedAudits[0].action, "INTEGRITY_FAILURE");
    assert.deepEqual(insertedAudits[0].details, {
      operation: "verify",
      reason: "decryption_failed",
    });
  });

  it("returns 500 and audits INTEGRITY_FAILURE when stored sha256 is altered", async () => {
    mockSession({ id: "user-123", role: "user" });
    const insertedAudits = mockAuditInsert();
    const { row, ciphertext } = buildEncryptedFileFixture({
      ownerId: "user-123",
    });
    mockSelectSingleFile([{ ...row, sha256: "f".repeat(64) }]);
    mock.method(storageService, "getObject", async () => ciphertext);

    const res = await request(app).post(`/api/files/${FILE_ID}/verify`);

    assert.equal(res.status, 500);
    assert.deepEqual(res.body, { error: "File integrity verification failed" });
    assert.equal(insertedAudits.length, 1);
    assert.equal(insertedAudits[0].action, "INTEGRITY_FAILURE");
    assert.deepEqual(insertedAudits[0].details, {
      operation: "verify",
      reason: "sha256_mismatch",
    });
  });
});

describe("DELETE /api/files/:id", () => {
  it("returns 401 when unauthenticated", async () => {
    mockSession(null);

    const res = await request(app).delete(`/api/files/${FILE_ID}`);

    assert.equal(res.status, 401);
  });

  it("returns 400 for an invalid UUID", async () => {
    mockSession();

    const res = await request(app).delete("/api/files/bad-uuid");

    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: "Invalid file ID" });
  });

  it("returns 404 without deleting storage or DB when file does not exist", async () => {
    mockSession();
    const insertedAudits = mockAuditInsert();
    mockSelectSingleFile([]);
    const delObj = mock.method(storageService, "deleteObject", async () => {
      throw new Error("should not delete storage");
    });
    const delDb = mock.method(db, "delete", () => {
      throw new Error("should not delete DB");
    });

    const res = await request(app).delete(`/api/files/${FILE_ID}`);

    assert.equal(res.status, 404);
    assert.equal(insertedAudits.length, 0);
    assert.equal(delObj.mock.callCount(), 0);
    assert.equal(delDb.mock.callCount(), 0);
  });

  it("returns 404 and logs ACCESS_DENIED without deleting for non-owners", async () => {
    mockSession({ id: "other-user", role: "user" });
    const insertedAudits = mockAuditInsert();
    mockSelectSingleFile([buildFullFileRow({ ownerId: "owner-123" })]);
    const delObj = mock.method(storageService, "deleteObject", async () => {
      throw new Error("should not delete storage");
    });
    const delDb = mock.method(db, "delete", () => {
      throw new Error("should not delete DB");
    });

    const res = await request(app).delete(`/api/files/${FILE_ID}`);

    assert.equal(res.status, 404);
    assert.equal(delObj.mock.callCount(), 0);
    assert.equal(delDb.mock.callCount(), 0);
    assert.equal(insertedAudits.length, 1);
    assert.equal(insertedAudits[0].action, "ACCESS_DENIED");
  });

  it("deletes storage object before DB row, audits FILE_DELETE, and returns 204", async () => {
    mockSession({ id: "user-123", role: "user" });
    const insertedAudits = mockAuditInsert();
    const row = buildFullFileRow({ ownerId: "user-123" });
    mockSelectSingleFile([row]);

    const order = [];
    mock.method(storageService, "deleteObject", async (storagePath) => {
      order.push(`storage:${storagePath}`);
    });
    mock.method(db, "delete", (table) => {
      assert.equal(table, files);
      return {
        where: async () => {
          order.push("db:delete");
        },
      };
    });

    const res = await request(app).delete(`/api/files/${FILE_ID}`);

    assert.equal(res.status, 204);
    assert.equal(res.text, "");
    assert.deepEqual(order, [`storage:${row.storagePath}`, "db:delete"]);
    assert.equal(insertedAudits.length, 1);
    assert.equal(insertedAudits[0].action, "FILE_DELETE");
    assert.equal(insertedAudits[0].actorUserId, "user-123");
    assert.equal(insertedAudits[0].resourceId, FILE_ID);
    assert.equal(insertedAudits[0].success, true);
  });

  it("leaves DB row intact and skips FILE_DELETE audit when storage deletion fails", async () => {
    mockSession({ id: "user-123", role: "user" });
    const insertedAudits = mockAuditInsert();
    const row = buildFullFileRow({ ownerId: "user-123" });
    mockSelectSingleFile([row]);

    mock.method(storageService, "deleteObject", async () => {
      throw new Error("Storage delete failed: service unavailable");
    });
    const delDb = mock.method(db, "delete", () => {
      throw new Error("should not delete DB row");
    });

    const res = await request(app).delete(`/api/files/${FILE_ID}`);

    assert.equal(res.status, 500);
    assert.deepEqual(res.body, { error: "Internal server error" });
    assert.equal(delDb.mock.callCount(), 0);
    assert.equal(insertedAudits.length, 0);
  });
});
