import { describe, it, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../app.js";
import { auth } from "../auth.js";
import { db } from "../db/index.js";
import { auditLogs, fileShares, files, user } from "../db/schema.js";
import { GENERIC_SHARE_MESSAGE } from "../controllers/shares.controller.js";

const FILE_ID = "550e8400-e29b-41d4-a716-446655440000";
const SHARE_ID = "660e8400-e29b-41d4-a716-446655440001";
const OWNER = { id: "owner-123", email: "owner@example.com", role: "user" };
const RECIPIENT = {
  id: "recipient-456",
  name: "Grace Hopper",
  email: "grace@example.com",
};
const FUTURE_ISO = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
const PAST_ISO = new Date(Date.now() - 60 * 1000).toISOString();

function mockSession(currentUser = OWNER) {
  mock.method(auth.api, "getSession", async () =>
    currentUser ? { user: currentUser, session: { id: "sess-1" } } : null,
  );
}

function buildFileRow(overrides = {}) {
  return {
    id: FILE_ID,
    ownerId: OWNER.id,
    originalName: "report.pdf",
    mimeType: "application/pdf",
    sizeBytes: 1024,
    storagePath: `${OWNER.id}/${FILE_ID}.enc`,
    sha256: "a".repeat(64),
    isEncrypted: true,
    createdAt: "2026-12-05T10:00:00.000Z",
    ...overrides,
  };
}

function buildShareWithOwner(overrides = {}) {
  return {
    id: SHARE_ID,
    fileId: FILE_ID,
    sharedWithUserId: RECIPIENT.id,
    permission: "view",
    expiresAt: null,
    revokedAt: null,
    createdAt: "2026-12-06T10:00:00.000Z",
    ownerId: OWNER.id,
    fileName: "report.pdf",
    ...overrides,
  };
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

function mockSelectTables({
  fileRows = [],
  shareAccessRows = [],
  shareListRows = [],
  userRows = [],
  shareWithOwnerRows = [],
} = {}) {
  return mock.method(db, "select", () => ({
    from: (table) => {
      if (table === files) {
        return {
          where: () => ({
            limit: async () => fileRows,
          }),
        };
      }
      if (table === user) {
        return {
          where: () => ({
            limit: async () => userRows,
          }),
        };
      }
      if (table === fileShares) {
        return {
          where: () => ({
            limit: async () => shareAccessRows,
          }),
          innerJoin: (joinedTable) => {
            if (joinedTable === user) {
              return {
                where: () => ({
                  orderBy: async () => shareListRows,
                }),
              };
            }
            if (joinedTable === files) {
              return {
                where: () => ({
                  limit: async () => shareWithOwnerRows,
                }),
              };
            }
            throw new Error("Unexpected joined table");
          },
        };
      }
      throw new Error("Unexpected table");
    },
  }));
}

beforeEach(() => {
  mock.method(console, "error", () => {});
});

afterEach(() => {
  mock.restoreAll();
});

describe("GET /api/files/:id/shares", () => {
  it("returns 401 when unauthenticated without querying DB", async () => {
    mockSession(null);
    const select = mock.method(db, "select", () => {
      throw new Error("should not query DB");
    });

    const res = await request(app).get(`/api/files/${FILE_ID}/shares`);

    assert.equal(res.status, 401);
    assert.equal(select.mock.callCount(), 0);
  });

  it("returns 400 for an invalid file UUID", async () => {
    mockSession();

    const res = await request(app).get("/api/files/bad-id/shares");

    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: "Invalid file ID" });
  });

  it("returns 404 without ACCESS_DENIED when file does not exist", async () => {
    mockSession();
    const audits = mockAuditInsert();
    mockSelectTables({ fileRows: [] });

    const res = await request(app).get(`/api/files/${FILE_ID}/shares`);

    assert.equal(res.status, 404);
    assert.equal(audits.length, 0);
  });

  it("returns 404 and logs ACCESS_DENIED for non-owners including active download recipients", async () => {
    mockSession({ id: RECIPIENT.id, email: RECIPIENT.email, role: "user" });
    const audits = mockAuditInsert();
    mockSelectTables({
      fileRows: [buildFileRow()],
      shareAccessRows: [{ permission: "download" }],
    });

    const res = await request(app).get(`/api/files/${FILE_ID}/shares`);

    assert.equal(res.status, 404);
    assert.deepEqual(res.body, { error: "Not found" });
    assert.equal(audits.length, 1);
    assert.equal(audits[0].action, "ACCESS_DENIED");
    assert.equal(audits[0].resourceType, "file");
    assert.equal(audits[0].resourceId, FILE_ID);
  });

  it("returns 200 with shares and recipient metadata for the file owner", async () => {
    mockSession();
    const shares = [
      {
        id: SHARE_ID,
        fileId: FILE_ID,
        permission: "view",
        expiresAt: null,
        revokedAt: null,
        createdAt: "2026-12-06T10:00:00.000Z",
        recipient: RECIPIENT,
      },
    ];
    mockSelectTables({
      fileRows: [buildFileRow()],
      shareListRows: shares,
    });

    const res = await request(app).get(`/api/files/${FILE_ID}/shares`);

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { shares });
  });
});

describe("POST /api/files/:id/shares", () => {
  it("returns 401 when unauthenticated", async () => {
    mockSession(null);

    const res = await request(app)
      .post(`/api/files/${FILE_ID}/shares`)
      .send({ email: RECIPIENT.email, permission: "view" });

    assert.equal(res.status, 401);
  });

  it("returns 400 for an invalid file UUID", async () => {
    mockSession();

    const res = await request(app)
      .post("/api/files/bad-id/shares")
      .send({ email: RECIPIENT.email, permission: "view" });

    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: "Invalid file ID" });
  });

  it("returns 404 and logs ACCESS_DENIED for non-owners", async () => {
    mockSession({ id: "other-user", email: "other@example.com", role: "user" });
    const audits = mockAuditInsert();
    mockSelectTables({
      fileRows: [buildFileRow()],
      shareAccessRows: [{ permission: "download" }],
    });

    const res = await request(app)
      .post(`/api/files/${FILE_ID}/shares`)
      .send({ email: RECIPIENT.email, permission: "view" });

    assert.equal(res.status, 404);
    assert.equal(audits.length, 1);
    assert.equal(audits[0].action, "ACCESS_DENIED");
  });

  it("validates email, permission, expiration date, and blocks self-sharing", async () => {
    mockSession();
    mockSelectTables({ fileRows: [buildFileRow()] });

    const cases = [
      {
        body: { email: "not-an-email", permission: "view" },
        error: "Valid email is required",
      },
      {
        body: { email: RECIPIENT.email, permission: "admin" },
        error: "Invalid permission",
      },
      {
        body: {
          email: RECIPIENT.email,
          permission: "view",
          expiresAt: "not-a-date",
        },
        error: "Invalid expiration date",
      },
      {
        body: {
          email: RECIPIENT.email,
          permission: "view",
          expiresAt: PAST_ISO,
        },
        error: "Expiration date must be in the future",
      },
      {
        body: { email: "  OWNER@EXAMPLE.COM ", permission: "view" },
        error: "Cannot share a file with yourself",
      },
    ];

    for (const testCase of cases) {
      const res = await request(app)
        .post(`/api/files/${FILE_ID}/shares`)
        .send(testCase.body);

      assert.equal(res.status, 400);
      assert.deepEqual(res.body, { error: testCase.error });
    }
  });

  it("blocks self-sharing when recipient.id matches req.user.id even without session email", async () => {
    mockSession({ id: OWNER.id, role: "user" });
    mockSelectTables({
      fileRows: [buildFileRow()],
      userRows: [{ id: OWNER.id, email: OWNER.email }],
    });

    const res = await request(app)
      .post(`/api/files/${FILE_ID}/shares`)
      .send({ email: OWNER.email, permission: "view" });

    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: "Cannot share a file with yourself" });
  });

  it("returns generic 200 without DB insert or SHARE_CREATE audit when email does not exist", async () => {
    mockSession();
    mockSelectTables({
      fileRows: [buildFileRow()],
      userRows: [],
    });
    const insert = mock.method(db, "insert", () => {
      throw new Error("should not insert share or audit");
    });

    const res = await request(app)
      .post(`/api/files/${FILE_ID}/shares`)
      .send({ email: "unknown@example.com", permission: "view" });

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { message: GENERIC_SHARE_MESSAGE });
    assert.equal(insert.mock.callCount(), 0);
  });

  it("upserts share (clearing revokedAt), audits SHARE_CREATE, and returns the exact same generic 200", async () => {
    mockSession();
    mockSelectTables({
      fileRows: [buildFileRow()],
      userRows: [{ id: RECIPIENT.id, email: RECIPIENT.email }],
    });

    let insertedValues;
    let conflictConfig;
    const audits = [];
    mock.method(db, "insert", (table) => ({
      values: (row) => {
        if (table === auditLogs) {
          audits.push(row);
          return Promise.resolve();
        }
        assert.equal(table, fileShares);
        insertedValues = row;
        return {
          onConflictDoUpdate: (cfg) => {
            conflictConfig = cfg;
            return {
              returning: async () => [
                {
                  id: SHARE_ID,
                  fileId: row.fileId,
                  sharedWithUserId: row.sharedWithUserId,
                  permission: row.permission,
                  expiresAt: row.expiresAt,
                  revokedAt: null,
                  createdAt: "2026-12-06T10:00:00.000Z",
                },
              ],
            };
          },
        };
      },
    }));

    const res = await request(app).post(`/api/files/${FILE_ID}/shares`).send({
      email: "  Grace@Example.com ",
      permission: "download",
      expiresAt: FUTURE_ISO,
    });

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { message: GENERIC_SHARE_MESSAGE });
    assert.equal(insertedValues.fileId, FILE_ID);
    assert.equal(insertedValues.sharedWithUserId, RECIPIENT.id);
    assert.equal(insertedValues.sharedByUserId, OWNER.id);
    assert.equal(insertedValues.permission, "download");
    assert.equal(insertedValues.revokedAt, null);
    assert.equal(insertedValues.expiresAt.toISOString(), FUTURE_ISO);
    assert.equal(conflictConfig.set.revokedAt, null);
    assert.equal(conflictConfig.set.permission, "download");

    assert.equal(audits.length, 1);
    assert.equal(audits[0].action, "SHARE_CREATE");
    assert.equal(audits[0].details.fileName, "report.pdf");
    assert.equal(audits[0].resourceType, "share");
    assert.equal(audits[0].resourceId, SHARE_ID);
    assert.equal(audits[0].success, true);
  });

  it("accepts explicit expiresAt=null when creating a non-expiring share", async () => {
    mockSession();
    mockSelectTables({
      fileRows: [buildFileRow()],
      userRows: [{ id: RECIPIENT.id, email: RECIPIENT.email }],
    });

    let insertedValues;
    mock.method(db, "insert", (table) => ({
      values: (row) => {
        if (table === auditLogs) return Promise.resolve();
        insertedValues = row;
        return {
          onConflictDoUpdate: () => ({
            returning: async () => [
              {
                id: SHARE_ID,
                fileId: row.fileId,
                sharedWithUserId: row.sharedWithUserId,
                permission: row.permission,
                expiresAt: null,
                revokedAt: null,
                createdAt: "2026-12-06T10:00:00.000Z",
              },
            ],
          }),
        };
      },
    }));

    const res = await request(app).post(`/api/files/${FILE_ID}/shares`).send({
      email: RECIPIENT.email,
      permission: "view",
      expiresAt: null,
    });

    assert.equal(res.status, 200);
    assert.equal(insertedValues.expiresAt, null);
  });
});

describe("PATCH /api/shares/:id", () => {
  it("returns 401 when unauthenticated", async () => {
    mockSession(null);

    const res = await request(app)
      .patch(`/api/shares/${SHARE_ID}`)
      .send({ permission: "download" });

    assert.equal(res.status, 401);
  });

  it("returns 400 for an invalid share UUID", async () => {
    mockSession();

    const res = await request(app)
      .patch("/api/shares/not-a-uuid")
      .send({ permission: "download" });

    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: "Invalid share ID" });
  });

  it("validates empty body, permission, and expiresAt before querying DB", async () => {
    mockSession();
    const select = mock.method(db, "select", () => {
      throw new Error("should not query DB");
    });

    const cases = [
      { body: {}, error: "Nothing to update" },
      { body: { permission: "owner" }, error: "Invalid permission" },
      { body: { expiresAt: "invalid" }, error: "Invalid expiration date" },
      {
        body: { expiresAt: PAST_ISO },
        error: "Expiration date must be in the future",
      },
    ];

    for (const testCase of cases) {
      const res = await request(app)
        .patch(`/api/shares/${SHARE_ID}`)
        .send(testCase.body);

      assert.equal(res.status, 400);
      assert.deepEqual(res.body, { error: testCase.error });
    }
    assert.equal(select.mock.callCount(), 0);
  });

  it("returns 404 without ACCESS_DENIED when share does not exist", async () => {
    mockSession();
    const audits = mockAuditInsert();
    mockSelectTables({ shareWithOwnerRows: [] });

    const res = await request(app)
      .patch(`/api/shares/${SHARE_ID}`)
      .send({ permission: "download" });

    assert.equal(res.status, 404);
    assert.equal(audits.length, 0);
  });

  it("returns 404 and logs ACCESS_DENIED when caller is not the file owner", async () => {
    mockSession({ id: RECIPIENT.id, email: RECIPIENT.email, role: "user" });
    const audits = mockAuditInsert();
    mockSelectTables({ shareWithOwnerRows: [buildShareWithOwner()] });

    const res = await request(app)
      .patch(`/api/shares/${SHARE_ID}`)
      .send({ permission: "download" });

    assert.equal(res.status, 404);
    assert.equal(audits.length, 1);
    assert.equal(audits[0].action, "ACCESS_DENIED");
    assert.equal(audits[0].resourceType, "share");
    assert.equal(audits[0].resourceId, SHARE_ID);
  });

  it("returns 404 when attempting to update an already-revoked share", async () => {
    mockSession();
    const audits = mockAuditInsert();
    mockSelectTables({
      shareWithOwnerRows: [
        buildShareWithOwner({ revokedAt: "2026-12-07T00:00:00.000Z" }),
      ],
    });
    const update = mock.method(db, "update", () => {
      throw new Error("should not update revoked share");
    });

    const res = await request(app)
      .patch(`/api/shares/${SHARE_ID}`)
      .send({ permission: "download" });

    assert.equal(res.status, 404);
    assert.equal(update.mock.callCount(), 0);
    assert.equal(audits.length, 0);
  });

  it("updates permission and expiresAt, audits SHARE_UPDATE, and returns 200", async () => {
    mockSession();
    const audits = mockAuditInsert();
    mockSelectTables({ shareWithOwnerRows: [buildShareWithOwner()] });

    let capturedUpdates;
    mock.method(db, "update", (table) => {
      assert.equal(table, fileShares);
      return {
        set: (vals) => {
          capturedUpdates = vals;
          return {
            where: () => ({
              returning: async () => [
                {
                  id: SHARE_ID,
                  fileId: FILE_ID,
                  sharedWithUserId: RECIPIENT.id,
                  permission: vals.permission ?? "view",
                  expiresAt: vals.expiresAt ?? null,
                  revokedAt: null,
                  createdAt: "2026-12-06T10:00:00.000Z",
                },
              ],
            }),
          };
        },
      };
    });

    const res = await request(app)
      .patch(`/api/shares/${SHARE_ID}`)
      .send({ permission: "download", expiresAt: FUTURE_ISO });

    assert.equal(res.status, 200);
    assert.equal(capturedUpdates.permission, "download");
    assert.equal(capturedUpdates.expiresAt.toISOString(), FUTURE_ISO);
    assert.deepEqual(res.body, {
      share: {
        id: SHARE_ID,
        fileId: FILE_ID,
        permission: "download",
        expiresAt: FUTURE_ISO,
        revokedAt: null,
        createdAt: "2026-12-06T10:00:00.000Z",
      },
    });
    assert.equal(audits.length, 1);
    assert.equal(audits[0].action, "SHARE_UPDATE");
    assert.equal(audits[0].details.fileName, "report.pdf");
    assert.equal(audits[0].resourceType, "share");
    assert.equal(audits[0].resourceId, SHARE_ID);
  });

  it("allows clearing expiresAt to null", async () => {
    mockSession();
    mockAuditInsert();
    mockSelectTables({
      shareWithOwnerRows: [buildShareWithOwner({ expiresAt: FUTURE_ISO })],
    });

    let capturedUpdates;
    mock.method(db, "update", () => ({
      set: (vals) => {
        capturedUpdates = vals;
        return {
          where: () => ({
            returning: async () => [
              {
                id: SHARE_ID,
                fileId: FILE_ID,
                sharedWithUserId: RECIPIENT.id,
                permission: "view",
                expiresAt: null,
                revokedAt: null,
                createdAt: "2026-12-06T10:00:00.000Z",
              },
            ],
          }),
        };
      },
    }));

    const res = await request(app)
      .patch(`/api/shares/${SHARE_ID}`)
      .send({ expiresAt: null });

    assert.equal(res.status, 200);
    assert.equal(capturedUpdates.expiresAt, null);
    assert.equal(res.body.share.expiresAt, null);
  });
});

describe("DELETE /api/shares/:id", () => {
  it("returns 401 when unauthenticated", async () => {
    mockSession(null);

    const res = await request(app).delete(`/api/shares/${SHARE_ID}`);

    assert.equal(res.status, 401);
  });

  it("returns 400 for an invalid share UUID", async () => {
    mockSession();

    const res = await request(app).delete("/api/shares/bad-uuid");

    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: "Invalid share ID" });
  });

  it("returns 404 without ACCESS_DENIED when share does not exist", async () => {
    mockSession();
    const audits = mockAuditInsert();
    mockSelectTables({ shareWithOwnerRows: [] });

    const res = await request(app).delete(`/api/shares/${SHARE_ID}`);

    assert.equal(res.status, 404);
    assert.equal(audits.length, 0);
  });

  it("returns 404 and logs ACCESS_DENIED for non-owners", async () => {
    mockSession({ id: RECIPIENT.id, email: RECIPIENT.email, role: "user" });
    const audits = mockAuditInsert();
    mockSelectTables({ shareWithOwnerRows: [buildShareWithOwner()] });

    const res = await request(app).delete(`/api/shares/${SHARE_ID}`);

    assert.equal(res.status, 404);
    assert.equal(audits.length, 1);
    assert.equal(audits[0].action, "ACCESS_DENIED");
    assert.equal(audits[0].resourceType, "share");
    assert.equal(audits[0].resourceId, SHARE_ID);
  });

  it("returns 404 without updating or auditing when share is already revoked", async () => {
    mockSession();
    const audits = mockAuditInsert();
    mockSelectTables({
      shareWithOwnerRows: [
        buildShareWithOwner({ revokedAt: "2026-12-07T00:00:00.000Z" }),
      ],
    });
    const update = mock.method(db, "update", () => {
      throw new Error("should not update already-revoked share");
    });

    const res = await request(app).delete(`/api/shares/${SHARE_ID}`);

    assert.equal(res.status, 404);
    assert.equal(update.mock.callCount(), 0);
    assert.equal(audits.length, 0);
  });

  it("soft-revokes the share with revokedAt, audits SHARE_REVOKE, and returns 204", async () => {
    mockSession();
    const audits = mockAuditInsert();
    mockSelectTables({ shareWithOwnerRows: [buildShareWithOwner()] });

    let capturedSet;
    mock.method(db, "update", (table) => {
      assert.equal(table, fileShares);
      return {
        set: (vals) => {
          capturedSet = vals;
          return {
            where: () => ({
              returning: async () => [
                {
                  id: SHARE_ID,
                  fileId: FILE_ID,
                  sharedWithUserId: RECIPIENT.id,
                },
              ],
            }),
          };
        },
      };
    });

    const res = await request(app).delete(`/api/shares/${SHARE_ID}`);

    assert.equal(res.status, 204);
    assert.equal(res.text, "");
    assert.ok(capturedSet.revokedAt instanceof Date);
    assert.ok(capturedSet.updatedAt instanceof Date);
    assert.equal(audits.length, 1);
    assert.equal(audits[0].action, "SHARE_REVOKE");
    assert.equal(audits[0].details.fileName, "report.pdf");
    assert.equal(audits[0].actorUserId, OWNER.id);
    assert.equal(audits[0].resourceType, "share");
    assert.equal(audits[0].resourceId, SHARE_ID);
    assert.equal(audits[0].success, true);
  });
});
