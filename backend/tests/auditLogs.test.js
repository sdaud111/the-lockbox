import { describe, it, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { PgDialect } from "drizzle-orm/pg-core";
import app from "../app.js";
import { auth } from "../auth.js";
import { db } from "../db/index.js";
import { auditLogs, user } from "../db/schema.js";
import {
  AUDIT_LOG_COLUMNS,
  DEFAULT_LIMIT,
  DEFAULT_PAGE,
} from "../controllers/audit.controller.js";

const REGULAR_USER = {
  id: "user-123",
  name: "Ada Lovelace",
  email: "ada@example.com",
  role: "user",
};
const ADMIN_USER = {
  id: "admin-456",
  name: "Grace Hopper",
  email: "grace@example.com",
  role: "admin",
};

// Stubs Better Auth session resolution for the given user or null.
function mockSession(currentUser = REGULAR_USER) {
  mock.method(auth.api, "getSession", async () =>
    currentUser ? { user: currentUser, session: { id: "sess-1" } } : null,
  );
}

// Builds a sample sanitized audit log row.
function buildAuditLogRow(overrides = {}) {
  return {
    id: "880e8400-e29b-41d4-a716-446655440001",
    actorUserId: REGULAR_USER.id,
    action: "FILE_UPLOAD",
    resourceType: "file",
    resourceId: "550e8400-e29b-41d4-a716-446655440000",
    success: true,
    ipAddress: "203.0.113.10",
    userAgent: "LockboxTest/1.0",
    details: { sizeBytes: 1024 },
    createdAt: "2026-12-20T12:00:00.000Z",
    ...overrides,
  };
}

// Mocks db.select calls for count and page queries while capturing query details.
function mockAuditSelect({ total = 0, rows = [] } = {}) {
  const calls = {
    count: null,
    page: null,
  };

  mock.method(db, "select", (selection) => {
    const isCountQuery =
      selection && typeof selection === "object" && "total" in selection;

    return {
      from: (table) => {
        assert.equal(table, auditLogs);

        if (isCountQuery) {
          return {
            where: async (whereClause) => {
              calls.count = { selection, whereClause };
              return [{ total }];
            },
          };
        }

        const buildPagedChain = (joinedTable = null) => ({
          where: (whereClause) => ({
            orderBy: (...orderArgs) => ({
              limit: (limit) => ({
                offset: async (offset) => {
                  calls.page = {
                    selection,
                    joinedTable,
                    whereClause,
                    orderArgs,
                    limit,
                    offset,
                  };
                  return rows;
                },
              }),
            }),
          }),
        });

        return {
          ...buildPagedChain(null),
          leftJoin: (joinedTable) => buildPagedChain(joinedTable),
        };
      },
    };
  });

  return calls;
}

beforeEach(() => {
  mock.method(console, "error", () => {});
});

afterEach(() => {
  mock.restoreAll();
});

describe("GET /api/audit-logs", () => {
  it("returns 401 when unauthenticated without querying DB", async () => {
    mockSession(null);
    const select = mock.method(db, "select", () => {
      throw new Error("should not query DB");
    });

    const res = await request(app).get("/api/audit-logs");

    assert.equal(res.status, 401);
    assert.deepEqual(res.body, { error: "Unauthorized" });
    assert.equal(select.mock.callCount(), 0);
  });

  it("returns user's own logs with default pagination and no-store header", async () => {
    mockSession(REGULAR_USER);
    const sampleRows = [buildAuditLogRow()];
    const calls = mockAuditSelect({ total: 1, rows: sampleRows });

    const res = await request(app).get("/api/audit-logs");

    assert.equal(res.status, 200);
    assert.equal(res.headers["cache-control"], "no-store");
    assert.deepEqual(res.body, {
      logs: sampleRows,
      pagination: {
        page: DEFAULT_PAGE,
        limit: DEFAULT_LIMIT,
        total: 1,
        totalPages: 1,
      },
    });
    assert.equal(calls.page.selection, AUDIT_LOG_COLUMNS);
    assert.equal(calls.page.joinedTable, null);
    assert.ok(calls.count.whereClause);
    assert.ok(calls.page.whereClause);
    assert.equal(calls.page.limit, 20);
    assert.equal(calls.page.offset, 0);
  });

  it("applies custom page and limit query parameters", async () => {
    mockSession(REGULAR_USER);
    const sampleRows = [buildAuditLogRow()];
    const calls = mockAuditSelect({ total: 12, rows: sampleRows });

    const res = await request(app).get("/api/audit-logs?page=2&limit=5");

    assert.equal(res.status, 200);
    assert.deepEqual(res.body.pagination, {
      page: 2,
      limit: 5,
      total: 12,
      totalPages: 3,
    });
    assert.equal(calls.page.limit, 5);
    assert.equal(calls.page.offset, 5);
  });

  it("returns empty logs and totalPages=0 when no records exist", async () => {
    mockSession(REGULAR_USER);
    mockAuditSelect({ total: 0, rows: [] });

    const res = await request(app).get("/api/audit-logs");

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, {
      logs: [],
      pagination: {
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 0,
      },
    });
  });

  it("treats empty page and limit query strings as defaults", async () => {
    mockSession(REGULAR_USER);
    const calls = mockAuditSelect({ total: 0, rows: [] });

    const res = await request(app).get("/api/audit-logs?page=&limit=");

    assert.equal(res.status, 200);
    assert.equal(res.body.pagination.page, DEFAULT_PAGE);
    assert.equal(res.body.pagination.limit, DEFAULT_LIMIT);
    assert.equal(calls.page.limit, DEFAULT_LIMIT);
    assert.equal(calls.page.offset, 0);
  });

  it("returns 400 without querying DB for invalid page or limit values", async () => {
    mockSession(REGULAR_USER);
    const select = mock.method(db, "select", () => {
      throw new Error("should not query DB");
    });

    const invalidQueries = [
      ["?page=0", "Invalid page parameter"],
      ["?page=-1", "Invalid page parameter"],
      ["?page=abc", "Invalid page parameter"],
      ["?page=1.5", "Invalid page parameter"],
      ["?page=1&page=2", "Invalid page parameter"],
      ["?limit=0", "Invalid limit parameter"],
      ["?limit=-5", "Invalid limit parameter"],
      ["?limit=101", "Invalid limit parameter"],
      ["?limit=abc", "Invalid limit parameter"],
      ["?limit=10&limit=20", "Invalid limit parameter"],
    ];

    for (const [qs, expectedError] of invalidQueries) {
      const res = await request(app).get(`/api/audit-logs${qs}`);
      assert.equal(res.status, 400, `expected 400 for ${qs}`);
      assert.deepEqual(res.body, { error: expectedError });
    }
    assert.equal(select.mock.callCount(), 0);
  });

  it("ignores userId query parameter and stays scoped without joining user", async () => {
    mockSession(REGULAR_USER);
    const calls = mockAuditSelect({ total: 0, rows: [] });

    const res = await request(app).get("/api/audit-logs?userId=someone-else");

    assert.equal(res.status, 200);
    assert.equal(calls.page.selection, AUDIT_LOG_COLUMNS);
    assert.equal(calls.page.joinedTable, null);
    assert.ok(calls.count.whereClause);
    assert.ok(calls.page.whereClause);
  });
});

describe("GET /api/audit-logs/activity", () => {
  it("requires authentication and rejects invalid pagination before reading", async () => {
    const execute = mock.method(db, "execute");
    mockSession(null);
    const denied = await request(app).get("/api/audit-logs/activity");
    assert.equal(denied.status, 401);

    mock.restoreAll();
    mockSession();
    const validate = mock.method(db, "execute");
    const invalid = await request(app).get("/api/audit-logs/activity?limit=0");
    assert.equal(invalid.status, 400);
    assert.equal(execute.mock.callCount(), 0);
    assert.equal(validate.mock.callCount(), 0);
  });

  it("returns recipient events and expiry entries scoped to the account", async () => {
    mockSession();
    const incoming = buildAuditLogRow({
      action: "SHARE_REVOKE",
      resourceType: "share",
      direction: "received",
      fileName: "report.pdf",
      personName: "File sender",
      actorUserId: null,
      ipAddress: null,
      userAgent: null,
      details: null,
    });
    const expired = {
      ...incoming,
      id: "link-expired:550e8400-e29b-41d4-a716-446655440000",
      action: "LINK_EXPIRED",
      resourceType: "link",
      direction: "own",
      personName: null,
    };
    const outgoing = buildAuditLogRow({
      id: "880e8400-e29b-41d4-a716-446655440003",
      action: "SHARE_CREATE",
      resourceType: "share",
      direction: "own",
      fileName: "report.pdf",
      personName: "File recipient",
    });
    const execute = mock.method(db, "execute", async () =>
      [incoming, expired, outgoing].map((row) => ({
        ...row,
        createdAt: "2026-12-20 12:00:00+00",
        total: "12",
      })),
    );

    const res = await request(app).get(
      "/api/audit-logs/activity?userId=someone-else&page=2&limit=10",
    );

    assert.equal(res.status, 200);
    assert.equal(res.headers["cache-control"], "no-store");
    assert.deepEqual(res.body, {
      logs: [incoming, expired, outgoing],
      pagination: { page: 2, limit: 10, total: 12, totalPages: 2 },
    });
    const { sql, params } = new PgDialect().sqlToQuery(
      execute.mock.calls[0].arguments[0],
    );
    assert.deepEqual(params.slice(-2), [10, 10]);
    assert.ok(params.slice(0, -2).every((param) => param === REGULAR_USER.id));
    assert.match(sql, /SHARE_CREATE.*SHARE_UPDATE.*SHARE_REVOKE/);
    assert.match(sql, /shared_with_user_id = \$\d+/);
    assert.match(sql, /link\.revoked_at > link\.expires_at/);
    assert.match(
      sql,
      /coalesce\(audit\.details ->> 'fileName', file\.original_name\)/,
    );
    assert.match(sql, /left join files file on audit\.success/);
    assert.match(sql, /left join "user" person on audit\.success/);
    assert.match(
      sql,
      /when audit\.actor_user_id = \$\d+ then audit\.details ->> 'sharedWithUserId'\s+else audit\.actor_user_id/,
    );
  });

  it("retains the total when the requested page has no rows", async () => {
    mockSession();
    mock.method(db, "execute", async () => [{ id: null, total: "12" }]);

    const res = await request(app).get("/api/audit-logs/activity?page=9");

    assert.deepEqual(res.body, {
      logs: [],
      pagination: { page: 9, limit: 20, total: 12, totalPages: 1 },
    });
  });
});

describe("GET /api/admin/audit-logs", () => {
  it("returns 401 when unauthenticated without querying DB", async () => {
    mockSession(null);
    const select = mock.method(db, "select", () => {
      throw new Error("should not query DB");
    });

    const res = await request(app).get("/api/admin/audit-logs");

    assert.equal(res.status, 401);
    assert.deepEqual(res.body, { error: "Unauthorized" });
    assert.equal(select.mock.callCount(), 0);
  });

  it("returns 403 for non-admin and null-role users without querying DB", async () => {
    const select = mock.method(db, "select", () => {
      throw new Error("should not query DB");
    });

    mockSession(REGULAR_USER);
    const userRes = await request(app).get("/api/admin/audit-logs");
    assert.equal(userRes.status, 403);
    assert.deepEqual(userRes.body, { error: "You are not an admin" });

    mock.restoreAll();
    mock.method(console, "error", () => {});
    const select2 = mock.method(db, "select", () => {
      throw new Error("should not query DB");
    });
    mockSession({ ...REGULAR_USER, role: null });
    const nullRoleRes = await request(app).get("/api/admin/audit-logs");
    assert.equal(nullRoleRes.status, 403);
    assert.deepEqual(nullRoleRes.body, { error: "You are not an admin" });

    assert.equal(select.mock.callCount(), 0);
    assert.equal(select2.mock.callCount(), 0);
  });

  it("returns paginated logs with actor summaries and null for anonymous events", async () => {
    mockSession(ADMIN_USER);
    const joinedRows = [
      {
        ...buildAuditLogRow({ action: "ADMIN_ROLE_CHANGE" }),
        actorUserId: ADMIN_USER.id,
        actorId: ADMIN_USER.id,
        actorName: ADMIN_USER.name,
        actorEmail: ADMIN_USER.email,
      },
      {
        ...buildAuditLogRow({
          id: "880e8400-e29b-41d4-a716-446655440002",
          actorUserId: null,
          action: "LINK_ACCESS",
          resourceType: "link",
        }),
        actorId: null,
        actorName: null,
        actorEmail: null,
      },
    ];
    const calls = mockAuditSelect({ total: 2, rows: joinedRows });

    const res = await request(app).get("/api/admin/audit-logs");

    assert.equal(res.status, 200);
    assert.equal(res.headers["cache-control"], "no-store");
    assert.equal(calls.count.whereClause, undefined);
    assert.equal(calls.page.whereClause, undefined);
    assert.equal(calls.page.joinedTable, user);
    assert.equal(calls.page.limit, DEFAULT_LIMIT);
    assert.equal(calls.page.offset, 0);
    assert.deepEqual(res.body.pagination, {
      page: 1,
      limit: 20,
      total: 2,
      totalPages: 1,
    });
    assert.deepEqual(res.body.logs[0].actor, {
      id: ADMIN_USER.id,
      name: ADMIN_USER.name,
      email: ADMIN_USER.email,
    });
    assert.equal("actorId" in res.body.logs[0], false);
    assert.equal(res.body.logs[1].actor, null);
  });

  it("accepts valid userId, action, ISO and date-only filters with pagination", async () => {
    mockSession(ADMIN_USER);
    const calls = mockAuditSelect({ total: 7, rows: [] });

    const isoRes = await request(app).get(
      "/api/admin/audit-logs?userId=better-auth_text_id&action=ADMIN_ROLE_CHANGE&from=2026-12-01T00:00:00.000Z&to=2026-12-21T23:59:59.000Z&page=2&limit=3",
    );
    assert.equal(isoRes.status, 200);
    assert.ok(calls.count.whereClause);
    assert.ok(calls.page.whereClause);
    assert.equal(calls.page.limit, 3);
    assert.equal(calls.page.offset, 3);
    assert.deepEqual(isoRes.body.pagination, {
      page: 2,
      limit: 3,
      total: 7,
      totalPages: 3,
    });

    const dateOnlyRes = await request(app).get(
      "/api/admin/audit-logs?from=2026-12-21&to=2026-12-21",
    );
    assert.equal(dateOnlyRes.status, 200);
    assert.ok(calls.count.whereClause);
    assert.ok(calls.page.whereClause);
  });

  it("treats empty filter strings as omitted", async () => {
    mockSession(ADMIN_USER);
    const calls = mockAuditSelect({ total: 0, rows: [] });

    const res = await request(app).get(
      "/api/admin/audit-logs?userId=&action=&from=&to=",
    );

    assert.equal(res.status, 200);
    assert.equal(calls.count.whereClause, undefined);
    assert.equal(calls.page.whereClause, undefined);
  });

  it("returns 400 without querying DB for invalid filters or pagination", async () => {
    mockSession(ADMIN_USER);
    const select = mock.method(db, "select", () => {
      throw new Error("should not query DB");
    });
    const longUserId = "a".repeat(129);

    const invalidQueries = [
      ["?action=BOGUS_ACTION", "Invalid action filter"],
      ["?action=FILE_UPLOAD&action=FILE_DELETE", "Invalid action filter"],
      ["?from=not-a-date", "Invalid 'from' date"],
      ["?from=2026-02-31", "Invalid 'from' date"],
      ["?from=2026-12-01&from=2026-12-02", "Invalid 'from' date"],
      ["?to=not-a-date", "Invalid 'to' date"],
      ["?to=2026-02-31", "Invalid 'to' date"],
      ["?to=2026-12-01&to=2026-12-02", "Invalid 'to' date"],
      [
        "?from=2026-12-22T00:00:00.000Z&to=2026-12-21T00:00:00.000Z",
        "'from' date must be before or equal to 'to' date",
      ],
      [
        "?from=2026-12-22&to=2026-12-21",
        "'from' date must be before or equal to 'to' date",
      ],
      [`?userId=${longUserId}`, "Invalid userId filter"],
      ["?userId=a&userId=b", "Invalid userId filter"],
      ["?page=0", "Invalid page parameter"],
      ["?limit=101", "Invalid limit parameter"],
    ];

    for (const [qs, expectedError] of invalidQueries) {
      const res = await request(app).get(`/api/admin/audit-logs${qs}`);
      assert.equal(res.status, 400, `expected 400 for ${qs}`);
      assert.deepEqual(res.body, { error: expectedError });
    }
    assert.equal(select.mock.callCount(), 0);
  });
});
