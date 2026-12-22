import { describe, it, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../app.js";
import { auth } from "../auth.js";
import { db } from "../db/index.js";
import { auditLogs, fileShares, files, shareLinks } from "../db/schema.js";
import { hashToken } from "../services/crypto.service.js";
import {
  LINK_EXPIRY_PRESETS,
  PUBLIC_LINK_COLUMNS,
} from "../controllers/links.controller.js";

const FILE_ID = "550e8400-e29b-41d4-a716-446655440000";
const LINK_ID = "770e8400-e29b-41d4-a716-446655440002";
const OWNER = { id: "owner-123", email: "owner@example.com", role: "user" };
const OTHER_USER = {
  id: "other-456",
  email: "other@example.com",
  role: "user",
};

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

function buildLinkWithOwner(overrides = {}) {
  return {
    id: LINK_ID,
    fileId: FILE_ID,
    revokedAt: null,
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
  linkListRows = [],
  linkWithOwnerRows = [],
  onLinkListSelect,
} = {}) {
  return mock.method(db, "select", (selection) => ({
    from: (table) => {
      if (table === files) {
        return {
          where: () => ({
            limit: async () => fileRows,
          }),
        };
      }
      if (table === fileShares) {
        return {
          where: () => ({
            limit: async () => shareAccessRows,
          }),
        };
      }
      if (table === shareLinks) {
        return {
          where: () => ({
            orderBy: async () => {
              onLinkListSelect?.(selection);
              return linkListRows;
            },
          }),
          innerJoin: (joinedTable) => {
            if (joinedTable === files) {
              return {
                where: () => ({
                  limit: async () => linkWithOwnerRows,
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

describe("GET /api/files/:id/links", () => {
  it("returns 401 when unauthenticated without querying DB", async () => {
    mockSession(null);
    const select = mock.method(db, "select", () => {
      throw new Error("should not query DB");
    });

    const res = await request(app).get(`/api/files/${FILE_ID}/links`);

    assert.equal(res.status, 401);
    assert.equal(select.mock.callCount(), 0);
  });

  it("returns 400 for an invalid file UUID", async () => {
    mockSession(OWNER);

    const res = await request(app).get("/api/files/not-a-uuid/links");

    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: "Invalid file ID" });
  });

  it("returns 404 without ACCESS_DENIED when file does not exist", async () => {
    mockSession(OWNER);
    mockSelectTables({ fileRows: [] });
    const audits = mockAuditInsert();

    const res = await request(app).get(`/api/files/${FILE_ID}/links`);

    assert.equal(res.status, 404);
    assert.deepEqual(res.body, { error: "Not found" });
    assert.equal(audits.length, 0);
  });

  it("returns 404 and logs ACCESS_DENIED for a non-owner", async () => {
    mockSession(OTHER_USER);
    mockSelectTables({ fileRows: [buildFileRow()], shareAccessRows: [] });
    const audits = mockAuditInsert();

    const res = await request(app).get(`/api/files/${FILE_ID}/links`);

    assert.equal(res.status, 404);
    assert.deepEqual(res.body, { error: "Not found" });
    assert.equal(audits.length, 1);
    assert.equal(audits[0].action, "ACCESS_DENIED");
    assert.equal(audits[0].resourceType, "file");
    assert.equal(audits[0].resourceId, FILE_ID);
    assert.equal(audits[0].success, false);
  });

  it("returns 404 and logs ACCESS_DENIED for a user with an active download share", async () => {
    mockSession(OTHER_USER);
    mockSelectTables({
      fileRows: [buildFileRow()],
      shareAccessRows: [{ permission: "download" }],
    });
    const audits = mockAuditInsert();

    const res = await request(app).get(`/api/files/${FILE_ID}/links`);

    assert.equal(res.status, 404);
    assert.deepEqual(res.body, { error: "Not found" });
    assert.equal(audits.length, 1);
    assert.equal(audits[0].action, "ACCESS_DENIED");
  });

  it("returns sanitized link metadata for the file owner without selecting tokenHash", async () => {
    mockSession(OWNER);
    let capturedSelection;
    const rows = [
      {
        id: LINK_ID,
        fileId: FILE_ID,
        permission: "download",
        expiresAt: "2026-12-20T10:00:00.000Z",
        revokedAt: null,
        accessCount: 2,
        createdAt: "2026-12-19T10:00:00.000Z",
      },
    ];
    mockSelectTables({
      fileRows: [buildFileRow()],
      linkListRows: rows,
      onLinkListSelect: (sel) => {
        capturedSelection = sel;
      },
    });

    const res = await request(app).get(`/api/files/${FILE_ID}/links`);

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { links: rows });
    assert.equal(capturedSelection, PUBLIC_LINK_COLUMNS);
    assert.equal("tokenHash" in capturedSelection, false);
    assert.equal("tokenHash" in res.body.links[0], false);
  });
});

describe("POST /api/files/:id/links", () => {
  it("returns 401 when unauthenticated", async () => {
    mockSession(null);

    const res = await request(app)
      .post(`/api/files/${FILE_ID}/links`)
      .send({ permission: "download", expiresIn: "24h" });

    assert.equal(res.status, 401);
  });

  it("returns 400 for an invalid file UUID", async () => {
    mockSession(OWNER);

    const res = await request(app)
      .post("/api/files/not-a-uuid/links")
      .send({ permission: "download", expiresIn: "24h" });

    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: "Invalid file ID" });
  });

  it("returns 404 and logs ACCESS_DENIED for a non-owner", async () => {
    mockSession(OTHER_USER);
    mockSelectTables({ fileRows: [buildFileRow()], shareAccessRows: [] });
    const audits = mockAuditInsert();

    const res = await request(app)
      .post(`/api/files/${FILE_ID}/links`)
      .send({ permission: "download", expiresIn: "24h" });

    assert.equal(res.status, 404);
    assert.equal(audits.length, 1);
    assert.equal(audits[0].action, "ACCESS_DENIED");
    assert.equal(audits[0].resourceType, "file");
  });

  it("returns 400 for invalid permission", async () => {
    mockSession(OWNER);
    mockSelectTables({ fileRows: [buildFileRow()] });

    const res = await request(app)
      .post(`/api/files/${FILE_ID}/links`)
      .send({ permission: "admin", expiresIn: "24h" });

    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: "Invalid permission" });
  });

  it("returns 400 for missing or invalid expiration presets including prototype keys", async () => {
    mockSession(OWNER);
    mockSelectTables({ fileRows: [buildFileRow()] });

    for (const expiresIn of [undefined, null, "", "30d", "1m", "toString"]) {
      const res = await request(app)
        .post(`/api/files/${FILE_ID}/links`)
        .send({ permission: "view", expiresIn });

      assert.equal(res.status, 400, `expected 400 for expiresIn=${expiresIn}`);
      assert.deepEqual(res.body, { error: "Invalid expiration preset" });
    }
  });

  it("stores only SHA-256 tokenHash, returns token + shareUrl once with no-store, and audits LINK_CREATE", async () => {
    mockSession(OWNER);
    mockSelectTables({ fileRows: [buildFileRow()] });

    const insertedLinks = [];
    const insertedAudits = [];
    mock.method(db, "insert", (table) => ({
      values: (row) => {
        if (table === shareLinks) {
          insertedLinks.push(row);
          return {
            returning: async (selection) => {
              assert.equal(selection, PUBLIC_LINK_COLUMNS);
              return [
                {
                  id: LINK_ID,
                  fileId: row.fileId,
                  permission: row.permission,
                  expiresAt: row.expiresAt.toISOString(),
                  revokedAt: null,
                  accessCount: 0,
                  createdAt: "2026-12-19T12:00:00.000Z",
                },
              ];
            },
          };
        }
        if (table === auditLogs) {
          insertedAudits.push(row);
          return Promise.resolve();
        }
        throw new Error("Unexpected table insert");
      },
    }));

    const before = Date.now();
    const res = await request(app)
      .post(`/api/files/${FILE_ID}/links`)
      .send({ permission: "download", expiresIn: "24h" });
    const after = Date.now();

    assert.equal(res.status, 201);
    assert.equal(res.headers["cache-control"], "no-store");
    assert.match(res.body.token, /^[A-Za-z0-9_-]{43}$/);
    assert.equal(
      res.body.shareUrl,
      `${process.env.CLIENT_URL}/share/${res.body.token}`,
    );
    assert.equal(res.body.link.id, LINK_ID);
    assert.equal(res.body.link.permission, "download");
    assert.equal("tokenHash" in res.body.link, false);

    assert.equal(insertedLinks.length, 1);
    assert.equal(insertedLinks[0].fileId, FILE_ID);
    assert.equal(insertedLinks[0].createdBy, OWNER.id);
    assert.equal(insertedLinks[0].tokenHash, hashToken(res.body.token));
    assert.notEqual(insertedLinks[0].tokenHash, res.body.token);

    const expiresMs = insertedLinks[0].expiresAt.getTime();
    assert.ok(expiresMs >= before + LINK_EXPIRY_PRESETS["24h"]);
    assert.ok(expiresMs <= after + LINK_EXPIRY_PRESETS["24h"]);

    assert.equal(insertedAudits.length, 1);
    assert.equal(insertedAudits[0].action, "LINK_CREATE");
    assert.equal(insertedAudits[0].details.fileName, "report.pdf");
    assert.equal(insertedAudits[0].resourceType, "link");
    assert.equal(insertedAudits[0].resourceId, LINK_ID);
    assert.equal(insertedAudits[0].success, true);
    const detailsJson = JSON.stringify(insertedAudits[0].details);
    assert.equal(detailsJson.includes(res.body.token), false);
    assert.equal(detailsJson.includes(insertedLinks[0].tokenHash), false);
  });

  it("supports all expiry presets (1h, 24h, 7d) with accurate expiration windows", async () => {
    mockSession(OWNER);
    mockSelectTables({ fileRows: [buildFileRow()] });

    for (const [preset, durationMs] of Object.entries(LINK_EXPIRY_PRESETS)) {
      let insertedRow;
      mock.method(db, "insert", (table) => ({
        values: (row) => {
          if (table === shareLinks) {
            insertedRow = row;
            return {
              returning: async () => [
                {
                  id: LINK_ID,
                  fileId: row.fileId,
                  permission: row.permission,
                  expiresAt: row.expiresAt.toISOString(),
                  revokedAt: null,
                  accessCount: 0,
                  createdAt: "2026-12-19T12:00:00.000Z",
                },
              ],
            };
          }
          if (table === auditLogs) {
            return Promise.resolve();
          }
          throw new Error("Unexpected table insert");
        },
      }));

      const before = Date.now();
      const res = await request(app)
        .post(`/api/files/${FILE_ID}/links`)
        .send({ permission: "view", expiresIn: preset });
      const after = Date.now();

      assert.equal(res.status, 201);
      const expiresMs = insertedRow.expiresAt.getTime();
      assert.ok(expiresMs >= before + durationMs);
      assert.ok(expiresMs <= after + durationMs);
    }
  });
});

describe("DELETE /api/links/:id", () => {
  it("returns 401 when unauthenticated", async () => {
    mockSession(null);

    const res = await request(app).delete(`/api/links/${LINK_ID}`);

    assert.equal(res.status, 401);
  });

  it("returns 400 for an invalid link UUID", async () => {
    mockSession(OWNER);

    const res = await request(app).delete("/api/links/not-a-uuid");

    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: "Invalid link ID" });
  });

  it("returns 404 without ACCESS_DENIED when link does not exist", async () => {
    mockSession(OWNER);
    mockSelectTables({ linkWithOwnerRows: [] });
    const audits = mockAuditInsert();

    const res = await request(app).delete(`/api/links/${LINK_ID}`);

    assert.equal(res.status, 404);
    assert.deepEqual(res.body, { error: "Not found" });
    assert.equal(audits.length, 0);
  });

  it("returns 404 and logs ACCESS_DENIED for a non-owner", async () => {
    mockSession(OTHER_USER);
    mockSelectTables({ linkWithOwnerRows: [buildLinkWithOwner()] });
    const audits = mockAuditInsert();

    const res = await request(app).delete(`/api/links/${LINK_ID}`);

    assert.equal(res.status, 404);
    assert.deepEqual(res.body, { error: "Not found" });
    assert.equal(audits.length, 1);
    assert.equal(audits[0].action, "ACCESS_DENIED");
    assert.equal(audits[0].resourceType, "link");
    assert.equal(audits[0].resourceId, LINK_ID);
    assert.equal(audits[0].success, false);
  });

  it("returns 404 when link is already revoked", async () => {
    mockSession(OWNER);
    mockSelectTables({
      linkWithOwnerRows: [
        buildLinkWithOwner({ revokedAt: "2026-12-19T11:00:00.000Z" }),
      ],
    });
    const update = mock.method(db, "update", () => {
      throw new Error("should not update already revoked link");
    });

    const res = await request(app).delete(`/api/links/${LINK_ID}`);

    assert.equal(res.status, 404);
    assert.equal(update.mock.callCount(), 0);
  });

  it("soft-revokes an active link, returns 204, and logs LINK_REVOKE", async () => {
    mockSession(OWNER);
    mockSelectTables({ linkWithOwnerRows: [buildLinkWithOwner()] });
    const audits = mockAuditInsert();

    let updatedValues;
    mock.method(db, "update", (table) => {
      assert.equal(table, shareLinks);
      return {
        set: (values) => {
          updatedValues = values;
          return {
            where: () => ({
              returning: async () => [{ id: LINK_ID, fileId: FILE_ID }],
            }),
          };
        },
      };
    });

    const res = await request(app).delete(`/api/links/${LINK_ID}`);

    assert.equal(res.status, 204);
    assert.ok(updatedValues.revokedAt instanceof Date);
    assert.equal(audits.length, 1);
    assert.equal(audits[0].action, "LINK_REVOKE");
    assert.equal(audits[0].resourceType, "link");
    assert.equal(audits[0].resourceId, LINK_ID);
    assert.equal(audits[0].success, true);
    assert.deepEqual(audits[0].details, {
      fileId: FILE_ID,
      fileName: "report.pdf",
    });
  });
});
