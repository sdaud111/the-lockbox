import { describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../app.js";

const CLIENT_ORIGIN = process.env.CLIENT_URL;

it("reports public liveness without API rate limits or session cookies", async () => {
  const res = await request(app).get("/health");
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { status: "ok", service: "The Lockbox API" });
  assert.equal(res.headers["ratelimit-policy"], undefined);
  assert.equal(res.headers["set-cookie"], undefined);
  assert.equal(res.headers["cache-control"], "no-store");
  assert.equal(res.headers["x-content-type-options"], "nosniff");
});

describe("app CORS policy", () => {
  it("allows credentialed requests from the client origin", async () => {
    const res = await request(app)
      .options("/api/auth/get-session")
      .set("Origin", CLIENT_ORIGIN)
      .set("Access-Control-Request-Method", "GET");

    assert.equal(res.status, 204);
    assert.equal(res.headers["access-control-allow-origin"], CLIENT_ORIGIN);
    assert.equal(res.headers["access-control-allow-credentials"], "true");
  });

  it("does not add localhost outside development", async () => {
    const res = await request(app)
      .options("/api/auth/get-session")
      .set("Origin", "http://localhost:5173")
      .set("Access-Control-Request-Method", "GET");

    assert.notEqual(
      res.headers["access-control-allow-origin"],
      "http://localhost:5173",
    );
  });

  it("does not grant CORS access to other origins", async () => {
    const res = await request(app)
      .options("/api/auth/get-session")
      .set("Origin", "https://evil.example.com")
      .set("Access-Control-Request-Method", "GET");

    assert.notEqual(
      res.headers["access-control-allow-origin"],
      "https://evil.example.com",
    );
  });
});

describe("Better Auth routes", () => {
  it("are mounted under /api/auth", async () => {
    const res = await request(app).get("/api/auth/ok");

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { ok: true });
  });

  it("report no session for a request without a session cookie", async () => {
    const res = await request(app).get("/api/auth/get-session");

    assert.equal(res.status, 200);
    assert.equal(res.body, null);
  });
});

describe("security headers (helmet)", () => {
  const expectHelmetHeaders = (res) => {
    assert.equal(res.headers["x-content-type-options"], "nosniff");
    assert.equal(res.headers["x-frame-options"], "SAMEORIGIN");
    assert.ok(res.headers["content-security-policy"]);
    assert.ok(res.headers["strict-transport-security"]);
    assert.equal(res.headers["x-powered-by"], undefined);
  };

  it("are set on Better Auth responses", async () => {
    expectHelmetHeaders(await request(app).get("/api/auth/ok"));
  });

  it("are set on 404 and error responses", async () => {
    expectHelmetHeaders(await request(app).get("/api/does-not-exist"));
    expectHelmetHeaders(
      await request(app)
        .post("/api/does-not-exist")
        .set("Content-Type", "application/json")
        .send("{bad json"),
    );
  });
});

describe("error handling and body parsing", () => {
  it("returns a JSON 404 for unknown routes", async () => {
    const res = await request(app).get("/api/does-not-exist");

    assert.equal(res.status, 404);
    assert.deepEqual(res.body, { error: "Not found" });
  });

  it("rejects malformed JSON with a generic 400", async () => {
    const res = await request(app)
      .post("/api/does-not-exist")
      .set("Content-Type", "application/json")
      .send('{"secret": "SHOULD_NOT_ECHO",');

    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: "Bad Request" });
    assert.doesNotMatch(res.text, /SHOULD_NOT_ECHO|at .*\.js/);
  });

  it("limits JSON bodies to 100kb", async () => {
    const res = await request(app)
      .post("/api/does-not-exist")
      .send({ data: "x".repeat(101 * 1024) });

    assert.equal(res.status, 413);
    assert.deepEqual(res.body, { error: "Payload Too Large" });
  });
});

const EXPRESS_LIMIT_MESSAGE = "Too many requests, please try again later.";

describe("auth rate limiting", () => {
  it("returns 429 after 20 sign-in attempts, with CORS and helmet headers", async () => {
    const attempt = () =>
      request(app)
        .post("/api/auth/sign-in/email")
        .set("Origin", CLIENT_ORIGIN)
        .send({});

    // The first 20 reach Better Auth (400 validation error, or Better Auth's
    // own 429 for bursts); none are blocked by the express-rate-limit layer.
    // Empty bodies fail validation before any database access.
    for (let i = 0; i < 20; i++) {
      const res = await attempt();
      assert.notDeepEqual(res.body, { error: EXPRESS_LIMIT_MESSAGE });
    }
    const blocked = await attempt();

    assert.equal(blocked.status, 429);
    assert.deepEqual(blocked.body, { error: EXPRESS_LIMIT_MESSAGE });
    assert.equal(blocked.headers["access-control-allow-origin"], CLIENT_ORIGIN);
    assert.equal(blocked.headers["x-content-type-options"], "nosniff");
  });

  it("does not limit session reads", async () => {
    const res = await request(app).get("/api/auth/get-session");

    assert.equal(res.status, 200);
    assert.equal(res.headers["ratelimit"], undefined);
  });

  it("applies the general API limiter to app routes", async () => {
    const res = await request(app).get("/api/does-not-exist");

    assert.ok(res.headers["ratelimit-policy"]);
  });

  it("sets Cache-Control: no-store on app API routes", async () => {
    const res = await request(app).get("/api/does-not-exist");

    assert.equal(res.headers["cache-control"], "no-store");
  });

  it("leaves trust proxy disabled when TRUST_PROXY defaults to 0", () => {
    assert.equal(app.get("trust proxy"), false);
  });
});
