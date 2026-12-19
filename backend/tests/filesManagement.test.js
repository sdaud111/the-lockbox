import { describe, it, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../app.js";
import { auth } from "../auth.js";
import { db } from "../db/index.js";
import { auditLogs } from "../db/schema.js";
import { PUBLIC_FILE_COLUMNS } from "../controllers/files.controller.js";

const FILE_ID = "550e8400-e29b-41d4-a716-446655440000";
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

  it("returns owned files using only PUBLIC_FILE_COLUMNS", async () => {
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
    assert.deepEqual(
      Object.keys(capturedSelection),
      Object.keys(PUBLIC_FILE_COLUMNS),
    );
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
    mock.method(db, "select", () => ({
      from: () => ({
        where: () => ({
          limit: async () => [buildFullFileRow({ ownerId: "owner-123" })],
        }),
      }),
    }));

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

  it("returns 200 with sanitized metadata for the file owner", async () => {
    mockSession({ id: "user-123", role: "user" });
    const fullRow = buildFullFileRow({ ownerId: "user-123" });
    mock.method(db, "select", () => ({
      from: () => ({
        where: () => ({
          limit: async () => [fullRow],
        }),
      }),
    }));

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
    });
    for (const hidden of HIDDEN_FIELDS) {
      assert.equal(hidden in res.body.file, false);
    }
  });
});
