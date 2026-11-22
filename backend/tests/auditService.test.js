import { describe, it, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import { db } from "../db/index.js";
import { auditLogs } from "../db/schema.js";
import {
  logEvent,
  sanitizeDetails,
  REDACTED,
} from "../services/audit.service.js";

// Replaces db.insert so tests never reach Postgres. `rows` collects every
// value passed to .values(); `fail` makes the insert reject.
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

function fakeReq({
  user,
  ip = "203.0.113.7",
  userAgent = "TestAgent/1.0",
} = {}) {
  const headers = { "user-agent": userAgent };
  return { user, ip, get: (name) => headers[name.toLowerCase()] };
}

let consoleError;
beforeEach(() => {
  consoleError = mock.method(console, "error", () => {});
});
afterEach(() => {
  mock.restoreAll();
});

describe("logEvent", () => {
  it("writes a row for an authenticated user and resolves true", async () => {
    const { rows } = mockInsert();
    const ok = await logEvent(
      fakeReq({ user: { id: "user-1" } }),
      "FILE_DOWNLOAD",
      {
        resourceType: "file",
        resourceId: "8b0c1f3e-1111-4222-8333-944455556666",
        details: { fileName: "report.pdf" },
      },
    );

    assert.equal(ok, true);
    assert.deepEqual(rows, [
      {
        actorUserId: "user-1",
        action: "FILE_DOWNLOAD",
        resourceType: "file",
        resourceId: "8b0c1f3e-1111-4222-8333-944455556666",
        success: true,
        ipAddress: "203.0.113.7",
        userAgent: "TestAgent/1.0",
        details: { fileName: "report.pdf" },
      },
    ]);
    assert.equal(consoleError.mock.callCount(), 0);
  });

  it("records unauthenticated events with a null actor", async () => {
    const { rows } = mockInsert();
    const ok = await logEvent(fakeReq(), "AUTH_SIGN_IN_FAILED", {
      success: false,
    });

    assert.equal(ok, true);
    assert.equal(rows[0].actorUserId, null);
    assert.equal(rows[0].success, false);
    assert.equal(rows[0].resourceType, null);
    assert.equal(rows[0].resourceId, null);
    assert.equal(rows[0].details, null);
  });

  it("prefers an explicit actorUserId over req.user", async () => {
    const { rows } = mockInsert();
    await logEvent(fakeReq({ user: { id: "user-1" } }), "AUTH_SIGN_UP", {
      actorUserId: "new-user",
    });
    assert.equal(rows[0].actorUserId, "new-user");
  });

  it("works without a request (no actor, IP or user agent)", async () => {
    const { rows } = mockInsert();
    assert.equal(await logEvent(undefined, "INTEGRITY_FAILURE"), true);
    assert.equal(rows[0].actorUserId, null);
    assert.equal(rows[0].ipAddress, null);
    assert.equal(rows[0].userAgent, null);
  });

  it("captures req.ip and user agent from a real Express request, ignoring a spoofed X-Forwarded-For", async () => {
    const { rows } = mockInsert();
    const app = express();
    app.get("/event", async (req, res) => {
      req.user = { id: "user-2" };
      res.json({ ok: await logEvent(req, "FILE_DELETE") });
    });

    const res = await request(app)
      .get("/event")
      .set("User-Agent", "Mozilla/5.0 Lockbox")
      .set("X-Forwarded-For", "6.6.6.6");

    assert.deepEqual(res.body, { ok: true });
    assert.equal(rows[0].actorUserId, "user-2");
    assert.equal(rows[0].userAgent, "Mozilla/5.0 Lockbox");
    // trust proxy is off, so req.ip is the socket address, not the header.
    assert.notEqual(rows[0].ipAddress, "6.6.6.6");
    assert.match(rows[0].ipAddress, /127\.0\.0\.1|::1/);
  });

  it("truncates very long user agents", async () => {
    const { rows } = mockInsert();
    await logEvent(fakeReq({ userAgent: "A".repeat(5000) }), "FILE_UPLOAD");
    assert.ok(rows[0].userAgent.length <= 513);
  });

  it("resolves false and logs when the database insert fails", async () => {
    mockInsert({ fail: new Error("connection refused") });
    const ok = await logEvent(
      fakeReq({ user: { id: "user-1" } }),
      "FILE_UPLOAD",
      {
        details: { password: "hunter2" },
      },
    );

    assert.equal(ok, false);
    assert.equal(consoleError.mock.callCount(), 1);
    const logged = consoleError.mock.calls[0].arguments.join(" ");
    assert.match(logged, /FILE_UPLOAD/);
    assert.match(logged, /connection refused/);
    assert.doesNotMatch(logged, /hunter2/);
  });

  it("does not throw when the database is unreachable (real client)", async () => {
    // No mock: tests/setup.js points DATABASE_URL at a closed port.
    assert.equal(await logEvent(fakeReq(), "ACCESS_DENIED"), false);
  });

  it("rejects unknown actions without touching the database", async () => {
    const { insert } = mockInsert();
    assert.equal(await logEvent(fakeReq(), "DROP_TABLES"), false);
    assert.equal(insert.mock.callCount(), 0);
    assert.equal(consoleError.mock.callCount(), 1);
  });

  it("redacts sensitive details before writing", async () => {
    const { rows } = mockInsert();
    await logEvent(fakeReq(), "AUTH_SIGN_IN", {
      details: { email: "a@example.com", password: "hunter2", token: "abc" },
    });
    assert.deepEqual(rows[0].details, {
      email: "a@example.com",
      password: REDACTED,
      token: REDACTED,
    });
  });
});

describe("sanitizeDetails", () => {
  it("redacts sensitive keys in any case style and at any depth", () => {
    const result = sanitizeDetails({
      newPassword: "x",
      access_token: "x",
      "Set-Cookie": "x",
      Authorization: "Bearer x",
      apiKey: "x",
      key: "x",
      iv: "x",
      authTag: "x",
      encrypted_key: "x",
      fileContent: "x",
      nested: { share: { tokenHash: "x", permission: "view" } },
      list: [{ clientSecret: "x", ok: 1 }],
    });

    assert.deepEqual(result, {
      newPassword: REDACTED,
      access_token: REDACTED,
      "Set-Cookie": REDACTED,
      Authorization: REDACTED,
      apiKey: REDACTED,
      key: REDACTED,
      iv: REDACTED,
      authTag: REDACTED,
      encrypted_key: REDACTED,
      fileContent: REDACTED,
      nested: { share: { tokenHash: REDACTED, permission: "view" } },
      list: [{ clientSecret: REDACTED, ok: 1 }],
    });
  });

  it("keeps harmless fields such as names, sizes and hashes", () => {
    const details = {
      fileName: "a.pdf",
      mimeType: "application/pdf",
      sizeBytes: 1024,
      sha256: "ab".repeat(32),
      permission: "download",
      keyboardLayout: "us",
      success: false,
    };
    assert.deepEqual(sanitizeDetails(details), details);
  });

  it("replaces binary data and drops functions", () => {
    assert.deepEqual(
      sanitizeDetails({
        buffer: Buffer.from("secret file"),
        bytes: new Uint8Array([1, 2]),
        fn: () => {},
      }),
      { buffer: "[BINARY]", bytes: "[BINARY]", fn: null },
    );
  });

  it("limits string length, array length and nesting depth", () => {
    const result = sanitizeDetails({
      long: "x".repeat(5000),
      many: Array.from({ length: 200 }, (_, i) => i),
      deep: { a: { b: { c: { d: { e: { f: 1 } } } } } },
    });
    assert.ok(result.long.length <= 1001);
    assert.equal(result.many.length, 50);
    assert.equal(result.deep.a.b.c.d, "[TRUNCATED]");
  });

  it("converts dates, bigints and non-finite numbers to JSON-safe values", () => {
    assert.deepEqual(
      sanitizeDetails({
        at: new Date("2026-01-01T00:00:00Z"),
        big: 10n,
        nan: Number.NaN,
      }),
      { at: "2026-01-01T00:00:00.000Z", big: "10", nan: null },
    );
  });
});
