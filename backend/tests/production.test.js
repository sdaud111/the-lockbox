import { it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

// This test file runs in its own process with the dummy keys from setup.js.
const client = "https://lockbox.example";
Object.assign(process.env, {
  NODE_ENV: "production",
  CLIENT_URL: client,
  BETTER_AUTH_URL: "https://api.example.org",
  SUPABASE_URL: "https://storage.example.org",
});
const { default: app } = await import("../app.js");
const { auth } = await import("../auth.js");

it("sets secure HttpOnly cross-site session cookies for separate origins", async () => {
  const { authCookies } = await auth.$context;
  const { attributes } = authCookies.sessionToken;
  assert.equal(attributes.secure, true);
  assert.equal(attributes.httpOnly, true);
  assert.equal(attributes.sameSite, "none");
});

it("allows credentials only from the configured production client", async () => {
  assert.deepEqual(auth.options.trustedOrigins, [client]);
  const res = await request(app).get("/health").set("Origin", client);
  assert.equal(res.headers["access-control-allow-origin"], client);
  assert.equal(res.headers["access-control-allow-credentials"], "true");
  assert.equal(
    res.headers["access-control-expose-headers"],
    "Content-Disposition",
  );
  const local = await request(app)
    .options("/api/files")
    .set("Origin", "http://localhost:5173")
    .set("Access-Control-Request-Method", "POST");
  assert.equal(local.headers["access-control-allow-origin"], undefined);
});

it("blocks cookie writes from untrusted, null and missing origins", async () => {
  for (const origin of [
    "https://lockbox.example.evil.test",
    "null",
    undefined,
  ]) {
    const upload = request(app).post("/api/files").set("Cookie", "test=1");
    if (origin) upload.set("Origin", origin);
    const res = await upload;
    assert.equal(res.status, 403);
    assert.deepEqual(res.body, { error: "Forbidden" });
  }
});

it("still requires a valid session for trusted writes", async () => {
  const res = await request(app)
    .post("/api/files")
    .set("Cookie", "test=1")
    .set("Origin", client);
  assert.equal(res.status, 401);
});
