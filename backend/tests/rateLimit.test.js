import { describe, it } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import {
  AUTH_RATE_LIMITED_PATHS,
  createApiLimiter,
  createAuthLimiter,
  createPublicLinkLimiter,
} from "../middleware/rateLimit.js";

function appWith(limiter) {
  const app = express();
  app.use(limiter);
  app.get("/", (req, res) => res.json({ ok: true }));
  return app;
}

describe("rate limiters", () => {
  it("allow requests up to the limit, then return 429 JSON", async () => {
    const app = appWith(createAuthLimiter({ limit: 3 }));

    for (let i = 0; i < 3; i++) {
      assert.equal((await request(app).get("/")).status, 200);
    }
    const blocked = await request(app).get("/");

    assert.equal(blocked.status, 429);
    assert.deepEqual(blocked.body, {
      error: "Too many requests, please try again later.",
    });
    assert.ok(blocked.headers["retry-after"]);
  });

  it("send standard RateLimit headers and no legacy X-RateLimit headers", async () => {
    const res = await request(appWith(createApiLimiter({ limit: 5 }))).get("/");

    assert.ok(res.headers["ratelimit-policy"]);
    assert.ok(res.headers["ratelimit"]);
    assert.equal(res.headers["x-ratelimit-limit"], undefined);
  });

  it("keep separate counters per limiter instance", async () => {
    const first = appWith(createApiLimiter({ limit: 1 }));
    const second = appWith(createApiLimiter({ limit: 1 }));

    await request(first).get("/");
    assert.equal((await request(first).get("/")).status, 429);
    assert.equal((await request(second).get("/")).status, 200);
  });

  it("cover the credential endpoints but not session reads", () => {
    assert.ok(AUTH_RATE_LIMITED_PATHS.includes("/api/auth/sign-in"));
    assert.ok(AUTH_RATE_LIMITED_PATHS.includes("/api/auth/sign-up"));
    assert.ok(!AUTH_RATE_LIMITED_PATHS.some((p) => p.includes("get-session")));
  });

  it("enforces strict public share-link limits with standard headers", async () => {
    const app = appWith(createPublicLinkLimiter({ limit: 2 }));

    const first = await request(app).get("/");
    assert.equal(first.status, 200);
    assert.ok(first.headers["ratelimit-policy"]);
    assert.ok(first.headers["ratelimit"]);
    assert.equal(first.headers["x-ratelimit-limit"], undefined);

    assert.equal((await request(app).get("/")).status, 200);

    const blocked = await request(app).get("/");
    assert.equal(blocked.status, 429);
    assert.deepEqual(blocked.body, {
      error: "Too many requests, please try again later.",
    });
    assert.ok(blocked.headers["retry-after"]);
  });
});
