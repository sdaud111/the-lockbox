import { describe, it } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import { forwardTrustedClientIp } from "../middleware/rateLimit.js";

function appWith({ trustProxy }) {
  const app = express();
  if (trustProxy) app.set("trust proxy", 1);
  app.use(forwardTrustedClientIp);
  app.get("/", (req, res) => res.json({ xff: req.headers["x-forwarded-for"] }));
  return app;
}

describe("forwardTrustedClientIp", () => {
  it("replaces a client-supplied X-Forwarded-For with the socket address", async () => {
    const res = await request(appWith({ trustProxy: false }))
      .get("/")
      .set("X-Forwarded-For", "203.0.113.7");

    assert.notEqual(res.body.xff, "203.0.113.7");
    assert.match(res.body.xff, /127\.0\.0\.1|::1/);
  });

  it("uses the proxy-provided client IP when trust proxy is configured", async () => {
    const res = await request(appWith({ trustProxy: true }))
      .get("/")
      .set("X-Forwarded-For", "203.0.113.7");

    assert.equal(res.body.xff, "203.0.113.7");
  });
});
