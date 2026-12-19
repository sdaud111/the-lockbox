import { describe, it, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../app.js";
import { auth } from "../auth.js";
import { db } from "../db/index.js";
import { auditLogs, fileShares, files } from "../db/schema.js";
import { encryptFile, sha256 } from "../services/crypto.service.js";
import { storageService } from "../services/storage.service.js";

const FILE_ID = "550e8400-e29b-41d4-a716-446655440000";
const SHARE_ID = "660e8400-e29b-41d4-a716-446655440001";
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

function mockSession(user = { id: "recipient-1", role: "user" }) {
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

function buildEncryptedFileFixture(overrides = {}) {
  const plaintext = overrides.plaintext ?? SAMPLE_PDF;
  const encrypted = encryptFile(plaintext);
  const row = {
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
    ...overrides,
  };
  return { row, ciphertext: encrypted.ciphertext, plaintext };
}

function mockFileAndShareSelect({ fileRows = [], shareRows = [] } = {}) {
  return mock.method(db, "select", () => ({
    from: (table) => ({
      where: () => ({
        limit: async () => {
          if (table === files) return fileRows;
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

describe("GET /api/files/shared-with-me", () => {
  it("returns 401 when unauthenticated without querying DB", async () => {
    mockSession(null);
    const select = mock.method(db, "select", () => {
      throw new Error("should not query DB");
    });

    const res = await request(app).get("/api/files/shared-with-me");

    assert.equal(res.status, 401);
    assert.equal(select.mock.callCount(), 0);
  });

  it("returns actively shared files with safe metadata and owner info", async () => {
    mockSession({ id: "recipient-1", role: "user" });
    let capturedSelection;
    const rows = [
      {
        id: FILE_ID,
        originalName: "report.pdf",
        mimeType: "application/pdf",
        sizeBytes: 2048,
        sha256: "a".repeat(64),
        isEncrypted: true,
        createdAt: "2026-12-05T10:00:00.000Z",
        shareId: SHARE_ID,
        permission: "view",
        expiresAt: null,
        sharedAt: "2026-12-06T12:00:00.000Z",
        owner: {
          id: "owner-123",
          name: "Ada Lovelace",
          email: "ada@example.com",
        },
      },
    ];

    mock.method(db, "select", (selection) => {
      capturedSelection = selection;
      return {
        from: (table) => {
          assert.equal(table, fileShares);
          return {
            innerJoin: () => ({
              innerJoin: () => ({
                where: () => ({
                  orderBy: async () => rows,
                }),
              }),
            }),
          };
        },
      };
    });

    const res = await request(app).get("/api/files/shared-with-me");

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { files: rows });
    for (const hidden of HIDDEN_FIELDS) {
      assert.equal(hidden in capturedSelection, false);
    }
  });

  it("returns an empty array when no files are shared with the user", async () => {
    mockSession({ id: "recipient-1", role: "user" });
    mock.method(db, "select", () => ({
      from: () => ({
        innerJoin: () => ({
          innerJoin: () => ({
            where: () => ({
              orderBy: async () => [],
            }),
          }),
        }),
      }),
    }));

    const res = await request(app).get("/api/files/shared-with-me");

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { files: [] });
  });
});

describe("shared-user permissions on existing file routes", () => {
  it("returns 200 with permission='view' on GET /api/files/:id for an active view share", async () => {
    mockSession({ id: "recipient-1", role: "user" });
    const { row } = buildEncryptedFileFixture();
    mockFileAndShareSelect({
      fileRows: [row],
      shareRows: [{ permission: "view" }],
    });

    const res = await request(app).get(`/api/files/${FILE_ID}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.permission, "view");
    assert.equal(res.body.file.id, FILE_ID);
    for (const hidden of HIDDEN_FIELDS) {
      assert.equal(hidden in res.body.file, false);
    }
  });

  it("returns 200 with permission='download' on GET /api/files/:id for an active download share", async () => {
    mockSession({ id: "recipient-1", role: "user" });
    const { row } = buildEncryptedFileFixture();
    mockFileAndShareSelect({
      fileRows: [row],
      shareRows: [{ permission: "download" }],
    });

    const res = await request(app).get(`/api/files/${FILE_ID}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.permission, "download");
  });

  it("blocks download with 404 and ACCESS_DENIED for a view-only share", async () => {
    mockSession({ id: "recipient-1", role: "user" });
    const insertedAudits = mockAuditInsert();
    const { row } = buildEncryptedFileFixture();
    mockFileAndShareSelect({
      fileRows: [row],
      shareRows: [{ permission: "view" }],
    });
    const getObject = mock.method(storageService, "getObject", async () => {
      throw new Error("should not call storage");
    });

    const res = await request(app).get(`/api/files/${FILE_ID}/download`);

    assert.equal(res.status, 404);
    assert.deepEqual(res.body, { error: "Not found" });
    assert.equal(getObject.mock.callCount(), 0);
    assert.equal(insertedAudits.length, 1);
    assert.equal(insertedAudits[0].action, "ACCESS_DENIED");
    assert.deepEqual(insertedAudits[0].details, {
      reason: "insufficient_permission",
    });
  });

  it("allows download and audits FILE_DOWNLOAD for an active download share", async () => {
    mockSession({ id: "recipient-1", role: "user" });
    const insertedAudits = mockAuditInsert();
    const { row, ciphertext, plaintext } = buildEncryptedFileFixture();
    mockFileAndShareSelect({
      fileRows: [row],
      shareRows: [{ permission: "download" }],
    });
    mock.method(storageService, "getObject", async () => ciphertext);

    const res = await request(app)
      .get(`/api/files/${FILE_ID}/download`)
      .buffer(true);

    assert.equal(res.status, 200);
    assert.ok(res.body.equals(plaintext));
    assert.equal(insertedAudits.length, 1);
    assert.equal(insertedAudits[0].action, "FILE_DOWNLOAD");
    assert.equal(insertedAudits[0].actorUserId, "recipient-1");
  });

  it("keeps verify and delete owner-only even for active download shares", async () => {
    mockSession({ id: "recipient-1", role: "user" });
    const insertedAudits = mockAuditInsert();
    const { row } = buildEncryptedFileFixture();
    mockFileAndShareSelect({
      fileRows: [row],
      shareRows: [{ permission: "download" }],
    });
    const getObject = mock.method(storageService, "getObject", async () => {
      throw new Error("should not call storage");
    });
    const delObject = mock.method(storageService, "deleteObject", async () => {
      throw new Error("should not delete storage");
    });

    const verifyRes = await request(app).post(`/api/files/${FILE_ID}/verify`);
    const deleteRes = await request(app).delete(`/api/files/${FILE_ID}`);

    assert.equal(verifyRes.status, 404);
    assert.equal(deleteRes.status, 404);
    assert.equal(getObject.mock.callCount(), 0);
    assert.equal(delObject.mock.callCount(), 0);
    assert.equal(insertedAudits.length, 2);
    assert.equal(insertedAudits[0].action, "ACCESS_DENIED");
    assert.equal(insertedAudits[1].action, "ACCESS_DENIED");
  });
});

describe("GET /api/files/:id/preview", () => {
  it("returns 401 when unauthenticated without touching DB or storage", async () => {
    mockSession(null);
    const select = mock.method(db, "select", () => {
      throw new Error("should not query DB");
    });

    const res = await request(app).get(`/api/files/${FILE_ID}/preview`);

    assert.equal(res.status, 401);
    assert.equal(select.mock.callCount(), 0);
  });

  it("returns 400 for an invalid UUID", async () => {
    mockSession();

    const res = await request(app).get("/api/files/not-a-uuid/preview");

    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: "Invalid file ID" });
  });

  it("returns 404 without ACCESS_DENIED when file does not exist", async () => {
    mockSession();
    const insertedAudits = mockAuditInsert();
    mockFileAndShareSelect({ fileRows: [] });

    const res = await request(app).get(`/api/files/${FILE_ID}/preview`);

    assert.equal(res.status, 404);
    assert.equal(insertedAudits.length, 0);
  });

  it("returns 404 and audits ACCESS_DENIED when caller has no active share", async () => {
    mockSession({ id: "stranger-1", role: "user" });
    const insertedAudits = mockAuditInsert();
    const { row } = buildEncryptedFileFixture();
    mockFileAndShareSelect({ fileRows: [row], shareRows: [] });

    const res = await request(app).get(`/api/files/${FILE_ID}/preview`);

    assert.equal(res.status, 404);
    assert.equal(insertedAudits.length, 1);
    assert.equal(insertedAudits[0].action, "ACCESS_DENIED");
  });

  it("serves inline preview with sandbox CSP and audits FILE_PREVIEW for view shares", async () => {
    mockSession({ id: "recipient-1", role: "user" });
    const insertedAudits = mockAuditInsert();
    const { row, ciphertext, plaintext } = buildEncryptedFileFixture({
      originalName: "quarterly report.pdf",
      mimeType: "application/pdf",
    });
    mockFileAndShareSelect({
      fileRows: [row],
      shareRows: [{ permission: "view" }],
    });
    mock.method(storageService, "getObject", async () => ciphertext);

    const res = await request(app)
      .get(`/api/files/${FILE_ID}/preview`)
      .buffer(true);

    assert.equal(res.status, 200);
    assert.ok(res.body.equals(plaintext));
    assert.equal(res.headers["content-type"], "application/pdf");
    assert.equal(
      res.headers["content-disposition"],
      "inline; filename=\"quarterly report.pdf\"; filename*=UTF-8''quarterly%20report.pdf",
    );
    assert.equal(res.headers["x-content-type-options"], "nosniff");
    assert.equal(res.headers["cache-control"], "no-store");
    assert.equal(
      res.headers["content-security-policy"],
      "default-src 'none'; sandbox",
    );
    assert.equal(res.headers["content-length"], String(plaintext.length));
    assert.equal(insertedAudits.length, 1);
    assert.equal(insertedAudits[0].action, "FILE_PREVIEW");
    assert.equal(insertedAudits[0].actorUserId, "recipient-1");
    assert.equal(insertedAudits[0].resourceId, FILE_ID);
  });

  it("serves modern Office (DOCX) and UTF-8 CSV previews for owners and download shares", async () => {
    const docxMime =
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    mockSession({ id: "owner-123", role: "user" });
    mockAuditInsert();
    const docxFixture = buildEncryptedFileFixture({
      originalName: "notes.docx",
      mimeType: docxMime,
      plaintext: Buffer.from("PK\x03\x04mock-docx-bytes"),
    });
    mockFileAndShareSelect({ fileRows: [docxFixture.row] });
    mock.method(
      storageService,
      "getObject",
      async () => docxFixture.ciphertext,
    );

    const docxRes = await request(app)
      .get(`/api/files/${FILE_ID}/preview`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => cb(null, Buffer.concat(chunks)));
      });

    assert.equal(docxRes.status, 200);
    assert.equal(docxRes.headers["content-type"], docxMime);
    assert.ok(Buffer.isBuffer(docxRes.body));
    assert.ok(docxRes.body.equals(docxFixture.plaintext));

    mock.restoreAll();
    mock.method(console, "error", () => {});
    mockSession({ id: "recipient-1", role: "user" });
    mockAuditInsert();
    const csvFixture = buildEncryptedFileFixture({
      originalName: "data.csv",
      mimeType: "text/csv",
      plaintext: Buffer.from("name,score\nAda,100\n", "utf8"),
    });
    mockFileAndShareSelect({
      fileRows: [csvFixture.row],
      shareRows: [{ permission: "download" }],
    });
    mock.method(storageService, "getObject", async () => csvFixture.ciphertext);

    const csvRes = await request(app)
      .get(`/api/files/${FILE_ID}/preview`)
      .buffer(true);

    assert.equal(csvRes.status, 200);
    assert.equal(csvRes.headers["content-type"], "text/csv; charset=utf-8");
    assert.equal(csvRes.text, "name,score\nAda,100\n");
  });

  it("returns 415 without touching storage for legacy Office and active web MIME types", async () => {
    const unsupportedTypes = [
      "application/msword",
      "application/vnd.ms-excel",
      "application/vnd.ms-powerpoint",
      "text/html",
      "image/svg+xml",
    ];

    for (const mimeType of unsupportedTypes) {
      mock.restoreAll();
      mock.method(console, "error", () => {});
      mockSession({ id: "owner-123", role: "user" });
      const { row } = buildEncryptedFileFixture({ mimeType });
      mockFileAndShareSelect({ fileRows: [row] });
      const getObject = mock.method(storageService, "getObject", async () => {
        throw new Error("should not call storage");
      });

      const res = await request(app).get(`/api/files/${FILE_ID}/preview`);

      assert.equal(res.status, 415, `expected 415 for ${mimeType}`);
      assert.deepEqual(res.body, {
        error: "Preview is not supported for this file type",
      });
      assert.equal(getObject.mock.callCount(), 0);
    }
  });

  it("returns 500 and audits INTEGRITY_FAILURE when ciphertext or sha256 fails on preview", async () => {
    mockSession({ id: "owner-123", role: "user" });
    const insertedAudits = mockAuditInsert();
    const { row, ciphertext } = buildEncryptedFileFixture();
    const tampered = Buffer.from(ciphertext);
    tampered[0] ^= 0xff;
    mockFileAndShareSelect({ fileRows: [row] });
    mock.method(storageService, "getObject", async () => tampered);

    const res = await request(app).get(`/api/files/${FILE_ID}/preview`);

    assert.equal(res.status, 500);
    assert.deepEqual(res.body, { error: "File integrity verification failed" });
    assert.equal(insertedAudits.length, 1);
    assert.equal(insertedAudits[0].action, "INTEGRITY_FAILURE");
    assert.deepEqual(insertedAudits[0].details, {
      operation: "preview",
      reason: "decryption_failed",
    });
  });
});
