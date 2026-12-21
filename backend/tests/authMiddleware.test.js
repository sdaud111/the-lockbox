import { describe, it, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import { auth } from "../auth.js";
import {
  authenticate,
  authenticateAdmin,
} from "../middleware/authMiddleware.js";

const regularUser = { id: "user-1", email: "user@example.com", role: "user" };
const adminUser = { id: "admin-1", email: "admin@example.com", role: "admin" };
const sessionFor = (user) => ({
  user,
  session: { id: `session-${user.id}`, userId: user.id },
});

// Minimal app that echoes what the middleware attached to the request,
// so tests can assert both the status code and that req.user/req.session
// were populated.
function buildApp(middleware) {
  const app = express();
  const handler = mock.fn((req, res) => {
    res.json({ user: req.user, session: req.session });
  });
  app.get("/protected", middleware, handler);
  // Express default handler would print the stack; keep test output clean.
  app.use((err, req, res, next) => {
    res.status(500).json({ error: "Internal Server Error" });
  });
  return { app, handler };
}

function mockSession(value) {
  return mock.method(auth.api, "getSession", async () => value);
}

afterEach(() => {
  mock.restoreAll();
});

describe("authenticate", () => {
  let app;
  let handler;

  beforeEach(() => {
    ({ app, handler } = buildApp(authenticate));
  });

  it("returns 401 and does not reach the route when there is no session", async () => {
    mockSession(null);

    const res = await request(app).get("/protected");

    assert.equal(res.status, 401);
    assert.deepEqual(res.body, { error: "Unauthorized" });
    assert.equal(handler.mock.callCount(), 0);
  });

  it("calls the route and attaches user and session when authenticated", async () => {
    const session = sessionFor(regularUser);
    mockSession(session);

    const res = await request(app).get("/protected");

    assert.equal(res.status, 200);
    assert.deepEqual(res.body.user, regularUser);
    assert.deepEqual(res.body.session, session.session);
    assert.equal(handler.mock.callCount(), 1);
  });

  it("passes the request cookies to Better Auth for session lookup", async () => {
    const getSession = mockSession(sessionFor(regularUser));

    await request(app)
      .get("/protected")
      .set("Cookie", "better-auth.session_token=abc123");

    assert.equal(getSession.mock.callCount(), 1);
    const { headers } = getSession.mock.calls[0].arguments[0];
    assert.equal(headers.get("cookie"), "better-auth.session_token=abc123");
  });

  it("returns 403 for a permanently banned user without calling the handler", async () => {
    mockSession(sessionFor({ ...regularUser, banned: true, banExpires: null }));

    const res = await request(app).get("/protected");

    assert.equal(res.status, 403);
    assert.deepEqual(res.body, { error: "Account is banned" });
    assert.equal(handler.mock.callCount(), 0);
  });

  it("returns 403 for a user with a future ban expiration", async () => {
    const futureExpiry = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    mockSession(
      sessionFor({ ...regularUser, banned: true, banExpires: futureExpiry }),
    );

    const res = await request(app).get("/protected");

    assert.equal(res.status, 403);
    assert.deepEqual(res.body, { error: "Account is banned" });
    assert.equal(handler.mock.callCount(), 0);
  });

  it("allows a user whose ban has expired", async () => {
    const pastExpiry = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const expiredBanUser = {
      ...regularUser,
      banned: true,
      banExpires: pastExpiry,
    };
    mockSession(sessionFor(expiredBanUser));

    const res = await request(app).get("/protected");

    assert.equal(res.status, 200);
    assert.deepEqual(res.body.user, expiredBanUser);
    assert.equal(handler.mock.callCount(), 1);
  });

  it("fails closed with a 500 when the session lookup throws", async () => {
    mock.method(auth.api, "getSession", async () => {
      throw new Error("database unavailable");
    });

    const res = await request(app).get("/protected");

    assert.equal(res.status, 500);
    assert.equal(handler.mock.callCount(), 0);
  });
});

describe("authenticateAdmin", () => {
  let app;
  let handler;

  beforeEach(() => {
    ({ app, handler } = buildApp(authenticateAdmin));
  });

  it("returns 401 when there is no session", async () => {
    mockSession(null);

    const res = await request(app).get("/protected");

    assert.equal(res.status, 401);
    assert.deepEqual(res.body, { error: "Unauthorized" });
    assert.equal(handler.mock.callCount(), 0);
  });

  it("returns 403 for an authenticated non-admin user", async () => {
    mockSession(sessionFor(regularUser));

    const res = await request(app).get("/protected");

    assert.equal(res.status, 403);
    assert.deepEqual(res.body, { error: "You are not an admin" });
    assert.equal(handler.mock.callCount(), 0);
  });

  it("returns 403 when the user has no role set", async () => {
    mockSession(sessionFor({ ...regularUser, role: null }));

    const res = await request(app).get("/protected");

    assert.equal(res.status, 403);
    assert.equal(handler.mock.callCount(), 0);
  });

  it("returns 403 for a permanently banned admin without calling the handler", async () => {
    mockSession(sessionFor({ ...adminUser, banned: true, banExpires: null }));

    const res = await request(app).get("/protected");

    assert.equal(res.status, 403);
    assert.deepEqual(res.body, { error: "Account is banned" });
    assert.equal(handler.mock.callCount(), 0);
  });

  it("returns 403 for an admin with a future ban expiration", async () => {
    const futureExpiry = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    mockSession(
      sessionFor({ ...adminUser, banned: true, banExpires: futureExpiry }),
    );

    const res = await request(app).get("/protected");

    assert.equal(res.status, 403);
    assert.deepEqual(res.body, { error: "Account is banned" });
    assert.equal(handler.mock.callCount(), 0);
  });

  it("allows an admin whose ban has expired", async () => {
    const pastExpiry = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const expiredBanAdmin = {
      ...adminUser,
      banned: true,
      banExpires: pastExpiry,
    };
    mockSession(sessionFor(expiredBanAdmin));

    const res = await request(app).get("/protected");

    assert.equal(res.status, 200);
    assert.deepEqual(res.body.user, expiredBanAdmin);
    assert.equal(handler.mock.callCount(), 1);
  });

  it("calls the route and attaches the admin user when role is admin", async () => {
    mockSession(sessionFor(adminUser));

    const res = await request(app).get("/protected");

    assert.equal(res.status, 200);
    assert.deepEqual(res.body.user, adminUser);
    assert.equal(handler.mock.callCount(), 1);
  });
});
