import { describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../app.js";

// Own file (own process) so its in-memory counters don't affect app.test.js.
describe("Better Auth built-in rate limiter", () => {
  it("blocks a 4th rapid sign-in attempt within 10 seconds", async () => {
    // Empty bodies fail validation before any database access.
    const attempt = () => request(app).post("/api/auth/sign-in/email").send({});

    for (let i = 0; i < 3; i++) {
      assert.equal((await attempt()).status, 400);
    }
    const blocked = await attempt();

    assert.equal(blocked.status, 429);
    assert.match(blocked.body.message, /Too many requests/);
  });
});

describe("client IP passed to Better Auth", () => {
  it("cannot be spoofed with X-Forwarded-For to bypass the limiter", async () => {
    const attempt = (i) =>
      request(app)
        .post("/api/auth/sign-up/email")
        .set("X-Forwarded-For", `203.0.113.${i}`)
        .send({});

    for (let i = 0; i < 3; i++) {
      assert.equal((await attempt(i)).status, 400);
    }

    assert.equal((await attempt(99)).status, 429);
  });
});
