import { describe, it, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { APIError } from "better-auth/api";
import { db } from "../db/index.js";
import { auditLogs } from "../db/schema.js";
import { auth } from "../auth.js";
import {
  handleAuthAfterHook,
  handleAuthBeforeHook,
  reqFromAuthContext,
} from "../services/authAudit.hooks.js";

function mockInsert({ fail } = {}) {
  const rows = [];
  const insert = mock.method(db, "insert", (table) => ({
    values: async (row) => {
      assert.equal(table, auditLogs);
      if (fail) throw fail;
      rows.push(row);
    },
  }));
  return { rows, insert };
}

function makeCtx({
  path,
  body,
  params,
  headers = {
    "x-forwarded-for": "203.0.113.10",
    "user-agent": "LockboxTest/1.0",
  },
  returned,
  newSession = null,
  session = null,
} = {}) {
  return {
    path,
    body,
    params,
    headers: headers ? new Headers(headers) : undefined,
    context: {
      returned,
      newSession,
      session,
    },
  };
}

let consoleError;
beforeEach(() => {
  consoleError = mock.method(console, "error", () => {});
});
afterEach(() => {
  mock.restoreAll();
});

describe("reqFromAuthContext", () => {
  it("extracts the first trimmed IP from x-forwarded-for and reads headers", () => {
    const req = reqFromAuthContext({
      headers: new Headers({
        "x-forwarded-for": " 198.51.100.42 , 10.0.0.1 ",
        "user-agent": "Mozilla/5.0",
      }),
    });

    assert.equal(req.ip, "198.51.100.42");
    assert.equal(req.get("User-Agent"), "Mozilla/5.0");
  });

  it("returns null IP and undefined headers when headers are absent", () => {
    const req = reqFromAuthContext({});
    assert.equal(req.ip, null);
    assert.equal(req.get("user-agent"), undefined);
  });
});

describe("handleAuthAfterHook", () => {
  it("logs AUTH_SIGN_UP on successful email sign-up without secrets", async () => {
    const { rows } = mockInsert();
    const ctx = makeCtx({
      path: "/sign-up/email",
      body: {
        email: "alice@example.com",
        password: "super-secret-password",
        name: "Alice",
      },
      newSession: {
        user: { id: "user-1", email: "alice@example.com" },
        session: { id: "sess-1" },
      },
      returned: {
        token: "secret-session-token",
        user: { id: "user-1", email: "alice@example.com" },
      },
    });

    const result = await handleAuthAfterHook(ctx);

    assert.equal(result, undefined);
    assert.equal(rows.length, 1);
    assert.deepEqual(rows[0], {
      actorUserId: "user-1",
      action: "AUTH_SIGN_UP",
      resourceType: "user",
      resourceId: "user-1",
      success: true,
      ipAddress: "203.0.113.10",
      userAgent: "LockboxTest/1.0",
      details: { method: "email", email: "alice@example.com" },
    });
    assert.equal("password" in rows[0].details, false);
    assert.equal("token" in rows[0].details, false);
  });

  it("logs AUTH_SIGN_UP failure when email sign-up returns an APIError", async () => {
    const { rows } = mockInsert();
    const err = new APIError("UNPROCESSABLE_ENTITY", {
      code: "USER_ALREADY_EXISTS",
      message: "User already exists",
    });

    await handleAuthAfterHook(
      makeCtx({
        path: "/sign-up/email",
        body: { email: "alice@example.com", password: "secret" },
        returned: err,
      }),
    );

    assert.equal(rows.length, 1);
    assert.equal(rows[0].action, "AUTH_SIGN_UP");
    assert.equal(rows[0].actorUserId, null);
    assert.equal(rows[0].resourceType, "user");
    assert.equal(rows[0].success, false);
    assert.deepEqual(rows[0].details, {
      method: "email",
      email: "alice@example.com",
      code: "USER_ALREADY_EXISTS",
    });
  });

  it("logs AUTH_SIGN_IN on successful email sign-in without secrets", async () => {
    const { rows } = mockInsert();

    await handleAuthAfterHook(
      makeCtx({
        path: "/sign-in/email",
        body: { email: "bob@example.com", password: "hunter2-password" },
        newSession: {
          user: { id: "user-2", email: "bob@example.com" },
          session: { id: "sess-2" },
        },
        returned: {
          token: "secret-session-token",
          user: { id: "user-2", email: "bob@example.com" },
        },
      }),
    );

    assert.equal(rows.length, 1);
    assert.deepEqual(rows[0], {
      actorUserId: "user-2",
      action: "AUTH_SIGN_IN",
      resourceType: "session",
      resourceId: "sess-2",
      success: true,
      ipAddress: "203.0.113.10",
      userAgent: "LockboxTest/1.0",
      details: { method: "email", email: "bob@example.com" },
    });
  });

  it("logs AUTH_SIGN_IN_FAILED on failed email sign-in without logging password", async () => {
    const { rows } = mockInsert();
    const err = new APIError("UNAUTHORIZED", {
      code: "INVALID_EMAIL_OR_PASSWORD",
      message: "Invalid email or password",
    });

    await handleAuthAfterHook(
      makeCtx({
        path: "/sign-in/email",
        body: { email: "bob@example.com", password: "wrong-password" },
        returned: err,
      }),
    );

    assert.equal(rows.length, 1);
    assert.equal(rows[0].action, "AUTH_SIGN_IN_FAILED");
    assert.equal(rows[0].actorUserId, null);
    assert.equal(rows[0].resourceType, "auth");
    assert.equal(rows[0].success, false);
    assert.deepEqual(rows[0].details, {
      method: "email",
      email: "bob@example.com",
      code: "INVALID_EMAIL_OR_PASSWORD",
    });
    assert.equal("password" in rows[0].details, false);
  });

  it("logs AUTH_SIGN_IN on successful OAuth callback", async () => {
    const { rows } = mockInsert();

    await handleAuthAfterHook(
      makeCtx({
        path: "/callback/:id",
        params: { id: "google" },
        newSession: {
          user: { id: "user-google-1" },
          session: { id: "sess-google-1" },
        },
        returned: undefined,
      }),
    );

    assert.equal(rows.length, 1);
    assert.deepEqual(rows[0], {
      actorUserId: "user-google-1",
      action: "AUTH_SIGN_IN",
      resourceType: "session",
      resourceId: "sess-google-1",
      success: true,
      ipAddress: "203.0.113.10",
      userAgent: "LockboxTest/1.0",
      details: { method: "oauth", provider: "google" },
    });
  });

  it("logs AUTH_SIGN_IN_FAILED on failed OAuth callback", async () => {
    const { rows } = mockInsert();
    const err = new APIError("BAD_REQUEST", {
      code: "OAUTH_ERROR",
      message: "OAuth failed",
    });

    await handleAuthAfterHook(
      makeCtx({
        path: "/callback/:id",
        params: { id: "google" },
        returned: err,
      }),
    );

    assert.equal(rows.length, 1);
    assert.equal(rows[0].action, "AUTH_SIGN_IN_FAILED");
    assert.equal(rows[0].actorUserId, null);
    assert.equal(rows[0].success, false);
    assert.deepEqual(rows[0].details, {
      method: "oauth",
      provider: "google",
      code: "OAUTH_ERROR",
    });
  });

  it("logs AUTH_SIGN_OUT using session populated before sign-out", async () => {
    const { rows } = mockInsert();

    await handleAuthAfterHook(
      makeCtx({
        path: "/sign-out",
        session: {
          user: { id: "user-3" },
          session: { id: "sess-3" },
        },
        returned: { success: true },
      }),
    );

    assert.equal(rows.length, 1);
    assert.deepEqual(rows[0], {
      actorUserId: "user-3",
      action: "AUTH_SIGN_OUT",
      resourceType: "session",
      resourceId: "sess-3",
      success: true,
      ipAddress: "203.0.113.10",
      userAgent: "LockboxTest/1.0",
      details: null,
    });
  });

  it("logs AUTH_SIGN_OUT with null actor when session is missing", async () => {
    const { rows } = mockInsert();

    await handleAuthAfterHook(
      makeCtx({
        path: "/sign-out",
        session: null,
        returned: { success: true },
      }),
    );

    assert.equal(rows.length, 1);
    assert.equal(rows[0].action, "AUTH_SIGN_OUT");
    assert.equal(rows[0].actorUserId, null);
    assert.equal(rows[0].resourceId, null);
    assert.equal(rows[0].success, true);
  });

  it("logs ADMIN_ROLE_CHANGE on successful set-role with string role", async () => {
    const { rows } = mockInsert();

    await handleAuthAfterHook(
      makeCtx({
        path: "/admin/set-role",
        body: { userId: "target-1", role: "admin" },
        session: {
          user: { id: "admin-1", role: "admin" },
          session: { id: "sess-admin" },
        },
        returned: { user: { id: "target-1", role: "admin" } },
      }),
    );

    assert.equal(rows.length, 1);
    assert.deepEqual(rows[0], {
      actorUserId: "admin-1",
      action: "ADMIN_ROLE_CHANGE",
      resourceType: "user",
      resourceId: "target-1",
      success: true,
      ipAddress: "203.0.113.10",
      userAgent: "LockboxTest/1.0",
      details: { targetUserId: "target-1", role: "admin" },
    });
  });

  it("logs ADMIN_ROLE_CHANGE joining array roles from request body", async () => {
    const { rows } = mockInsert();

    await handleAuthAfterHook(
      makeCtx({
        path: "/admin/set-role",
        body: { userId: "target-2", role: ["admin", "user"] },
        session: {
          user: { id: "admin-1", role: "admin" },
          session: { id: "sess-admin" },
        },
        returned: { user: { id: "target-2" } },
      }),
    );

    assert.equal(rows.length, 1);
    assert.equal(rows[0].action, "ADMIN_ROLE_CHANGE");
    assert.equal(rows[0].resourceId, "target-2");
    assert.equal(rows[0].success, true);
    assert.deepEqual(rows[0].details, {
      targetUserId: "target-2",
      role: "admin,user",
    });
  });

  it("logs ADMIN_ROLE_CHANGE failure for FORBIDDEN and UNAUTHORIZED responses", async () => {
    const { rows } = mockInsert();
    const forbiddenErr = new APIError("FORBIDDEN", {
      code: "YOU_ARE_NOT_ALLOWED_TO_CHANGE_USERS_ROLE",
      message: "Forbidden",
    });
    const unauthorizedErr = new APIError("UNAUTHORIZED", {
      code: "UNAUTHORIZED",
      message: "Unauthorized",
    });

    await handleAuthAfterHook(
      makeCtx({
        path: "/admin/set-role",
        body: { userId: "target-1", role: "admin" },
        session: {
          user: { id: "user-1", role: "user" },
          session: { id: "sess-user" },
        },
        returned: forbiddenErr,
      }),
    );

    await handleAuthAfterHook(
      makeCtx({
        path: "/admin/set-role",
        body: { userId: "target-1", role: "admin" },
        session: null,
        returned: unauthorizedErr,
      }),
    );

    assert.equal(rows.length, 2);
    assert.equal(rows[0].action, "ADMIN_ROLE_CHANGE");
    assert.equal(rows[0].actorUserId, "user-1");
    assert.equal(rows[0].success, false);
    assert.deepEqual(rows[0].details, {
      targetUserId: "target-1",
      role: "admin",
      code: "YOU_ARE_NOT_ALLOWED_TO_CHANGE_USERS_ROLE",
    });

    assert.equal(rows[1].action, "ADMIN_ROLE_CHANGE");
    assert.equal(rows[1].actorUserId, null);
    assert.equal(rows[1].success, false);
    assert.deepEqual(rows[1].details, {
      targetUserId: "target-1",
      role: "admin",
      code: "UNAUTHORIZED",
    });
  });

  it("logs ADMIN_BAN_USER with operation ban and metadata on successful ban-user", async () => {
    const { rows } = mockInsert();
    const banExpires = new Date("2027-01-01T00:00:00.000Z");

    await handleAuthAfterHook(
      makeCtx({
        path: "/admin/ban-user",
        body: {
          userId: "target-3",
          banReason: "Abusive behavior",
          banExpiresIn: 3600,
        },
        session: {
          user: { id: "admin-1", role: "admin" },
          session: { id: "sess-admin" },
        },
        returned: {
          user: {
            id: "target-3",
            banReason: "Abusive behavior",
            banExpires,
          },
        },
      }),
    );

    assert.equal(rows.length, 1);
    assert.deepEqual(rows[0], {
      actorUserId: "admin-1",
      action: "ADMIN_BAN_USER",
      resourceType: "user",
      resourceId: "target-3",
      success: true,
      ipAddress: "203.0.113.10",
      userAgent: "LockboxTest/1.0",
      details: {
        operation: "ban",
        targetUserId: "target-3",
        banReason: "Abusive behavior",
        banExpires: "2027-01-01T00:00:00.000Z",
        banExpiresIn: 3600,
      },
    });
  });

  it("logs ADMIN_BAN_USER failure on self-ban error", async () => {
    const { rows } = mockInsert();
    const err = new APIError("BAD_REQUEST", {
      code: "YOU_CANNOT_BAN_YOURSELF",
      message: "You cannot ban yourself",
    });

    await handleAuthAfterHook(
      makeCtx({
        path: "/admin/ban-user",
        body: { userId: "admin-1", banReason: "oops" },
        session: {
          user: { id: "admin-1", role: "admin" },
          session: { id: "sess-admin" },
        },
        returned: err,
      }),
    );

    assert.equal(rows.length, 1);
    assert.equal(rows[0].action, "ADMIN_BAN_USER");
    assert.equal(rows[0].actorUserId, "admin-1");
    assert.equal(rows[0].resourceId, "admin-1");
    assert.equal(rows[0].success, false);
    assert.deepEqual(rows[0].details, {
      operation: "ban",
      targetUserId: "admin-1",
      banReason: "oops",
      code: "YOU_CANNOT_BAN_YOURSELF",
    });
  });

  it("logs ADMIN_BAN_USER with operation unban on success and failure", async () => {
    const { rows } = mockInsert();
    const notFoundErr = new APIError("NOT_FOUND", {
      code: "USER_NOT_FOUND",
      message: "User not found",
    });

    await handleAuthAfterHook(
      makeCtx({
        path: "/admin/unban-user",
        body: { userId: "target-4" },
        session: {
          user: { id: "admin-1", role: "admin" },
          session: { id: "sess-admin" },
        },
        returned: { user: { id: "target-4", banned: false } },
      }),
    );

    await handleAuthAfterHook(
      makeCtx({
        path: "/admin/unban-user",
        body: { userId: "missing-user" },
        session: {
          user: { id: "admin-1", role: "admin" },
          session: { id: "sess-admin" },
        },
        returned: notFoundErr,
      }),
    );

    assert.equal(rows.length, 2);
    assert.equal(rows[0].action, "ADMIN_BAN_USER");
    assert.equal(rows[0].actorUserId, "admin-1");
    assert.equal(rows[0].resourceId, "target-4");
    assert.equal(rows[0].success, true);
    assert.deepEqual(rows[0].details, {
      operation: "unban",
      targetUserId: "target-4",
    });

    assert.equal(rows[1].action, "ADMIN_BAN_USER");
    assert.equal(rows[1].actorUserId, "admin-1");
    assert.equal(rows[1].resourceId, "missing-user");
    assert.equal(rows[1].success, false);
    assert.deepEqual(rows[1].details, {
      operation: "unban",
      targetUserId: "missing-user",
      code: "USER_NOT_FOUND",
    });
  });

  it("never throws when audit logging fails inside admin hooks", async () => {
    mockInsert({ fail: new Error("db down") });

    const result = await handleAuthAfterHook(
      makeCtx({
        path: "/admin/ban-user",
        body: { userId: "target-5", banReason: "spam" },
        session: {
          user: { id: "admin-1", role: "admin" },
          session: { id: "sess-admin" },
        },
        returned: { user: { id: "target-5", banned: true } },
      }),
    );

    assert.equal(result, undefined);
    assert.equal(consoleError.mock.callCount(), 1);
  });

  it("ignores non-audited paths without touching the database", async () => {
    const { insert } = mockInsert();

    await handleAuthAfterHook(makeCtx({ path: "/get-session" }));
    await handleAuthAfterHook(makeCtx({ path: "/ok" }));

    assert.equal(insert.mock.callCount(), 0);
  });

  it("never throws or overrides the response when audit logging fails", async () => {
    mockInsert({ fail: new Error("db down") });

    const result = await handleAuthAfterHook(
      makeCtx({
        path: "/sign-in/email",
        body: { email: "alice@example.com" },
        newSession: {
          user: { id: "user-1" },
          session: { id: "sess-1" },
        },
        returned: { user: { id: "user-1" } },
      }),
    );

    assert.equal(result, undefined);
    assert.equal(consoleError.mock.callCount(), 1);
  });
});

describe("handleAuthBeforeHook", () => {
  it("ignores paths other than /sign-out without error", async () => {
    const result = await handleAuthBeforeHook(
      makeCtx({ path: "/sign-in/email" }),
    );
    assert.equal(result, undefined);
  });

  it("swallows session lookup errors on /sign-out so sign-out still proceeds", async () => {
    // No cookies and dummy DB in tests/setup.js: must resolve undefined without throwing.
    const result = await handleAuthBeforeHook(
      makeCtx({
        path: "/sign-out",
        headers: { cookie: "better-auth.session_token=invalid" },
      }),
    );
    assert.equal(result, undefined);
  });
});

describe("Better Auth hook wiring", () => {
  it("configures before and after hooks on auth.options.hooks", () => {
    assert.equal(typeof auth.options.hooks?.before, "function");
    assert.equal(typeof auth.options.hooks?.after, "function");
  });
});
