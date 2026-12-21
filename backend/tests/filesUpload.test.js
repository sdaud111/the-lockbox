import { createHash } from "node:crypto";
import { describe, it, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../app.js";
import { auth } from "../auth.js";
import { db } from "../db/index.js";
import { auditLogs, files } from "../db/schema.js";
import { decryptFile } from "../services/crypto.service.js";
import { storageService } from "../services/storage.service.js";
import { MAX_UPLOAD_SIZE_BYTES } from "../services/fileValidation.service.js";

const PDF_BYTES = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n");
const PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49,
  0x48, 0x44, 0x52,
]);

function mockSession(user = { id: "user-123", role: "user" }) {
  mock.method(auth.api, "getSession", async () =>
    user ? { user, session: { id: "sess-1" } } : null,
  );
}

function mockDbInsert({ failFilesInsert } = {}) {
  const insertedFiles = [];
  const insertedAudits = [];

  mock.method(db, "insert", (table) => ({
    values: (row) => {
      if (table === files) {
        return {
          returning: async (selection) => {
            if (failFilesInsert) throw failFilesInsert;
            insertedFiles.push(row);
            const result = {};
            for (const key of Object.keys(selection)) {
              result[key] =
                key === "createdAt"
                  ? new Date("2026-12-05T10:00:00Z")
                  : row[key];
            }
            return [result];
          },
        };
      }
      if (table === auditLogs) {
        insertedAudits.push(row);
        return Promise.resolve();
      }
      throw new Error("Unexpected table");
    },
  }));

  return { insertedFiles, insertedAudits };
}

let consoleError;
beforeEach(() => {
  consoleError = mock.method(console, "error", () => {});
});
afterEach(() => {
  mock.restoreAll();
});

describe("POST /api/files", () => {
  it("returns 401 when unauthenticated without calling storage or DB", async () => {
    mockSession(null);
    const put = mock.method(storageService, "putObject", async () => {});
    const insert = mock.method(db, "insert", () => {
      throw new Error("should not insert");
    });

    const res = await request(app)
      .post("/api/files")
      .attach("file", PDF_BYTES, "report.pdf");

    assert.equal(res.status, 401);
    assert.equal(put.mock.callCount(), 0);
    assert.equal(insert.mock.callCount(), 0);
  });

  it("returns 400 and logs FILE_UPLOAD_REJECTED when no file is attached", async () => {
    mockSession();
    const { insertedAudits } = mockDbInsert();
    const put = mock.method(storageService, "putObject", async () => {});

    const res = await request(app).post("/api/files");

    assert.equal(res.status, 400);
    assert.equal(res.body.error, "No file uploaded");
    assert.equal(put.mock.callCount(), 0);
    assert.equal(insertedAudits.length, 1);
    assert.equal(insertedAudits[0].action, "FILE_UPLOAD_REJECTED");
    assert.equal(insertedAudits[0].success, false);
  });

  it("returns 400 and logs FILE_UPLOAD_REJECTED for spoofed magic bytes", async () => {
    mockSession();
    const { insertedFiles, insertedAudits } = mockDbInsert();
    const put = mock.method(storageService, "putObject", async () => {});

    const res = await request(app)
      .post("/api/files")
      .attach("file", PNG_BYTES, "fake.pdf");

    assert.equal(res.status, 400);
    assert.equal(res.body.error, "File content does not match its extension");
    assert.equal(put.mock.callCount(), 0);
    assert.equal(insertedFiles.length, 0);
    assert.equal(insertedAudits[0].action, "FILE_UPLOAD_REJECTED");
    assert.equal(insertedAudits[0].details.reason, "mime_mismatch");
  });

  it("returns 413 and logs FILE_UPLOAD_REJECTED when file exceeds 10 MB", async () => {
    mockSession();
    const { insertedAudits } = mockDbInsert();
    const put = mock.method(storageService, "putObject", async () => {});
    const oversized = Buffer.alloc(MAX_UPLOAD_SIZE_BYTES + 1, 0x41);

    const res = await request(app)
      .post("/api/files")
      .attach("file", oversized, "big.txt");

    assert.equal(res.status, 413);
    assert.equal(res.body.error, "File exceeds the 10 MB size limit");
    assert.equal(put.mock.callCount(), 0);
    assert.equal(insertedAudits.length, 1);
    assert.equal(insertedAudits[0].action, "FILE_UPLOAD_REJECTED");
    assert.equal(insertedAudits[0].details.reason, "file_too_large");
  });

  it("encrypts valid file, uploads ciphertext to .enc path, stores metadata in Postgres, and hides sensitive fields", async () => {
    mockSession({ id: "user-123", role: "user" });
    const { insertedFiles, insertedAudits } = mockDbInsert();
    const putCalls = [];
    mock.method(storageService, "putObject", async (path, buf, contentType) => {
      putCalls.push({ path, buf, contentType });
    });

    const res = await request(app)
      .post("/api/files")
      .attach("file", PDF_BYTES, "my-report.pdf");

    const expectedSha = createHash("sha256").update(PDF_BYTES).digest("hex");

    assert.equal(res.status, 201);
    assert.equal(putCalls.length, 1);
    assert.match(putCalls[0].path, /^user-123\/[0-9a-f-]{36}\.enc$/);
    assert.equal(putCalls[0].contentType, "application/octet-stream");
    assert.equal(putCalls[0].buf.equals(PDF_BYTES), false);

    assert.equal(insertedFiles.length, 1);
    assert.equal(insertedFiles[0].ownerId, "user-123");
    assert.equal(insertedFiles[0].originalName, "my-report.pdf");
    assert.equal(insertedFiles[0].mimeType, "application/pdf");
    assert.equal(insertedFiles[0].sizeBytes, PDF_BYTES.length);
    assert.equal(insertedFiles[0].storagePath, putCalls[0].path);
    assert.equal(insertedFiles[0].sha256, expectedSha);
    assert.equal(insertedFiles[0].isEncrypted, true);
    for (const field of [
      "iv",
      "authTag",
      "encryptedKey",
      "keyIv",
      "keyAuthTag",
    ]) {
      assert.equal(typeof insertedFiles[0][field], "string");
      assert.ok(insertedFiles[0][field].length > 0);
    }

    const decrypted = decryptFile(putCalls[0].buf, insertedFiles[0]);
    assert.ok(decrypted.equals(PDF_BYTES));

    assert.equal(res.body.file.originalName, "my-report.pdf");
    assert.equal(res.body.file.sha256, expectedSha);
    assert.equal(res.body.file.isEncrypted, true);
    for (const hidden of [
      "storagePath",
      "iv",
      "authTag",
      "encryptedKey",
      "keyIv",
      "keyAuthTag",
    ]) {
      assert.equal(hidden in res.body.file, false);
    }

    assert.equal(insertedAudits.length, 1);
    assert.equal(insertedAudits[0].action, "FILE_UPLOAD");
    assert.equal(insertedAudits[0].actorUserId, "user-123");
    assert.equal(insertedAudits[0].resourceId, insertedFiles[0].id);
    assert.equal(insertedAudits[0].success, true);
  });

  it("cleans up the uploaded Supabase object when DB metadata insert fails", async () => {
    mockSession({ id: "user-123", role: "user" });
    mockDbInsert({ failFilesInsert: new Error("postgres constraint error") });

    const putCalls = [];
    const deleteCalls = [];
    mock.method(storageService, "putObject", async (path) => {
      putCalls.push(path);
    });
    mock.method(storageService, "deleteObject", async (path) => {
      deleteCalls.push(path);
    });

    const res = await request(app)
      .post("/api/files")
      .attach("file", PDF_BYTES, "report.pdf");

    assert.equal(res.status, 500);
    assert.deepEqual(res.body, { error: "Internal server error" });
    assert.equal(putCalls.length, 1);
    assert.deepEqual(deleteCalls, putCalls);
    assert.equal(consoleError.mock.callCount(), 1);
  });

  it("returns 400 and logs FILE_UPLOAD_REJECTED for an oversized non-file field", async () => {
    mockSession();
    const { insertedAudits } = mockDbInsert();
    const put = mock.method(storageService, "putObject", async () => {});

    const res = await request(app)
      .post("/api/files")
      .field("note", "x".repeat(1025))
      .attach("file", PDF_BYTES, "report.pdf");

    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: "Invalid file upload" });
    assert.equal(put.mock.callCount(), 0);
    assert.equal(insertedAudits.length, 1);
    assert.equal(insertedAudits[0].action, "FILE_UPLOAD_REJECTED");
    assert.equal(insertedAudits[0].details.reason, "LIMIT_FIELD_VALUE");
  });

  it("returns 400 and logs FILE_UPLOAD_REJECTED for too many non-file fields", async () => {
    mockSession();
    const { insertedAudits } = mockDbInsert();
    const put = mock.method(storageService, "putObject", async () => {});

    const req = request(app).post("/api/files");
    for (let i = 1; i <= 6; i++) {
      req.field(`field${i}`, "value");
    }
    const res = await req.attach("file", PDF_BYTES, "report.pdf");

    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: "Invalid file upload" });
    assert.equal(put.mock.callCount(), 0);
    assert.equal(insertedAudits.length, 1);
    assert.equal(insertedAudits[0].action, "FILE_UPLOAD_REJECTED");
    assert.equal(insertedAudits[0].details.reason, "LIMIT_FIELD_COUNT");
  });
});
