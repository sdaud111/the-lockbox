import { describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../app.js";

const CLIENT_ORIGIN = "http://localhost:5173";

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
