import { describe, it, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import app from "../app.js";
import { auth } from "../auth.js";
import { db } from "../db/index.js";
import { auditLogs, fileShares, files, shareLinks } from "../db/schema.js";
import {
  createApiLimiter,
  forwardTrustedClientIp,
} from "../middleware/rateLimit.js";
import { accessService } from "../services/access.service.js";
import { cryptoService } from "../services/crypto.service.js";

const FILE_ID = "550e8400-e29b-41d4-a716-446655440000";
const SHARE_ID = "660e8400-e29b-41d4-a716-446655440001";
const LINK_ID = "770e8400-e29b-41d4-a716-446655440002";
const RAW_TOKEN = "a".repeat(43);
const CREATED_AT = new Date("2026-12-05T10:00:00.000Z");
const EXPIRES_AT = new Date(Date.now() + 60 * 60 * 1000);

const SENSITIVE_FIELDS = [
  "storagePath",
  "iv",
  "authTag",
  "encryptedKey",
  "keyIv",
  "keyAuthTag",
  "tokenHash",
];

const FULL_FILE_ROW = {
  id: FILE_ID,
  ownerId: "owner-1",
  originalName: "secret.pdf",
  mimeType: "application/pdf",
  sizeBytes: 1234,
  storagePath: "owner-1/550e8400-e29b-41d4-a716-446655440000.enc",
  sha256: "b".repeat(64),
  isEncrypted: true,
  iv: "c2VjcmV0LWl2",
  authTag: "c2VjcmV0LWF1dGgtdGFn",
  encryptedKey: "c2VjcmV0LWtleQ==",
  keyIv: "c2VjcmV0LWtleS1pdg==",
  keyAuthTag: "c2VjcmV0LWtleS10YWc=",
  createdAt: CREATED_AT,
  updatedAt: CREATED_AT,
};

const FULL_LINK_ROW = {
  id: LINK_ID,
  fileId: FILE_ID,
  createdBy: "owner-1",
  tokenHash: cryptoService.hashToken(RAW_TOKEN),
  permission: "view",
  expiresAt: EXPIRES_AT,
  revokedAt: null,
  accessCount: 0,
  createdAt: CREATED_AT,
};

// Stubs Better Auth session lookup for the given user.
function mockSession(user = { id: "owner-1", role: "user" }) {
  mock.method(auth.api, "getSession", async () =>
    user ? { user, session: { id: "sess-1" } } : null,
  );
}

// Projects a row down to the selected top-level keys (mirrors Drizzle select).
function projectRow(row, selection) {
  const projected = {};
  for (const key of Object.keys(selection)) {
    projected[key] = row[key];
  }
  return projected;
}

// Asserts that no sensitive internal/crypto keys appear anywhere in an object.
function assertNoSensitiveFields(value) {
  const serialized = JSON.stringify(value);
  for (const field of SENSITIVE_FIELDS) {
    assert.equal(
      serialized.includes(`"${field}"`),
      false,
      `Response leaked sensitive field "${field}"`,
    );
  }
}

afterEach(() => mock.restoreAll());

describe("Better Auth password length bounds", () => {
  it("rejects passwords shorter than 8 or longer than 128 characters before DB access", async () => {
    const shortRes = await request(app)
      .post("/api/auth/sign-up/email")
      .send({
        name: "Test User",
        email: "short@example.com",
        password: "a".repeat(7),
      });
    assert.equal(shortRes.status, 400);

    const longRes = await request(app)
      .post("/api/auth/sign-up/email")
      .send({
        name: "Test User",
        email: "long@example.com",
        password: "a".repeat(129),
      });
    assert.equal(longRes.status, 400);
  });
});

describe("private API caching and sensitive field exposure", () => {
  it("sets Cache-Control: no-store and hides internal/crypto fields across metadata routes", async () => {
    mockSession();
    mock.method(accessService, "getAuthorizedFile", async () => ({
      file: FULL_FILE_ROW,
      permission: "owner",
      exists: true,
    }));
    mock.method(db, "insert", (table) => {
      assert.equal(table, auditLogs);
      return { values: async () => {} };
    });

    const selections = [];
    mock.method(db, "select", (selection) => {
      selections.push(selection);
      return {
        from: (table) => {
          if (table === files) {
            return {
              where: () => ({
                orderBy: async () => [projectRow(FULL_FILE_ROW, selection)],
              }),
            };
          }
          if (table === fileShares) {
            return {
              innerJoin: () => ({
                innerJoin: () => ({
                  where: () => ({
                    orderBy: async () => [
                      {
                        id: FULL_FILE_ROW.id,
                        originalName: FULL_FILE_ROW.originalName,
                        mimeType: FULL_FILE_ROW.mimeType,
                        sizeBytes: FULL_FILE_ROW.sizeBytes,
                        sha256: FULL_FILE_ROW.sha256,
                        isEncrypted: FULL_FILE_ROW.isEncrypted,
                        createdAt: FULL_FILE_ROW.createdAt,
                        shareId: SHARE_ID,
                        permission: "view",
                        expiresAt: null,
                        sharedAt: CREATED_AT,
                        owner: {
                          id: "owner-1",
                          name: "Owner",
                          email: "owner@example.com",
                        },
                      },
                    ],
                  }),
                }),
              }),
            };
          }
          if (table === shareLinks && selection?.tokenHash === undefined) {
            return {
              where: () => ({
                orderBy: async () => [projectRow(FULL_LINK_ROW, selection)],
              }),
              innerJoin: () => ({
                where: () => ({
                  limit: async () => [
                    {
                      link: {
                        id: FULL_LINK_ROW.id,
                        fileId: FULL_LINK_ROW.fileId,
                        permission: FULL_LINK_ROW.permission,
                        expiresAt: FULL_LINK_ROW.expiresAt,
                        revokedAt: FULL_LINK_ROW.revokedAt,
                      },
                      file: FULL_FILE_ROW,
                    },
                  ],
                }),
              }),
            };
          }
          throw new Error("Unexpected table or selection");
        },
      };
    });

    const listRes = await request(app).get("/api/files");
    assert.equal(listRes.status, 200);
    assert.equal(listRes.headers["cache-control"], "no-store");
    assertNoSensitiveFields(listRes.body);

    const sharedRes = await request(app).get("/api/files/shared-with-me");
    assert.equal(sharedRes.status, 200);
    assert.equal(sharedRes.headers["cache-control"], "no-store");
    assertNoSensitiveFields(sharedRes.body);

    const getRes = await request(app).get(`/api/files/${FILE_ID}`);
    assert.equal(getRes.status, 200);
    assert.equal(getRes.headers["cache-control"], "no-store");
    assertNoSensitiveFields(getRes.body);

    const linksRes = await request(app).get(`/api/files/${FILE_ID}/links`);
    assert.equal(linksRes.status, 200);
    assert.equal(linksRes.headers["cache-control"], "no-store");
    assertNoSensitiveFields(linksRes.body);

    const publicRes = await request(app).get(`/api/public/links/${RAW_TOKEN}`);
    assert.equal(publicRes.status, 200);
    assert.equal(publicRes.headers["cache-control"], "no-store");
    assertNoSensitiveFields(publicRes.body);

    for (const selection of selections) {
      if (selection) {
        for (const field of SENSITIVE_FIELDS) {
          assert.equal(
            field in selection,
            false,
            `DB selection exposed sensitive column "${field}"`,
          );
        }
      }
    }
  });
});

describe("numeric trust proxy handling", () => {
  it("isolates rate limits per client IP and forwards req.ip without permissive trust-proxy errors", async () => {
    const proxyApp = express();
    proxyApp.set("trust proxy", 1);
    proxyApp.use(createApiLimiter({ limit: 2 }));
    proxyApp.use(forwardTrustedClientIp);
    proxyApp.get("/probe", (req, res) => {
      res.json({ ip: req.ip, xff: req.headers["x-forwarded-for"] });
    });

    const first = await request(proxyApp)
      .get("/probe")
      .set("X-Forwarded-For", "198.51.100.10");
    assert.equal(first.status, 200);
    assert.deepEqual(first.body, {
      ip: "198.51.100.10",
      xff: "198.51.100.10",
    });

    const second = await request(proxyApp)
      .get("/probe")
      .set("X-Forwarded-For", "198.51.100.10");
    assert.equal(second.status, 200);

    const blocked = await request(proxyApp)
      .get("/probe")
      .set("X-Forwarded-For", "198.51.100.10");
    assert.equal(blocked.status, 429);

    const otherClient = await request(proxyApp)
      .get("/probe")
      .set("X-Forwarded-For", "198.51.100.20");
    assert.equal(otherClient.status, 200);
    assert.deepEqual(otherClient.body, {
      ip: "198.51.100.20",
      xff: "198.51.100.20",
    });
  });
});

describe("unexpected error sanitization", () => {
  it("returns generic 500 without leaking DB errors or stack traces on protected routes", async () => {
    mock.method(console, "error", () => {});
    mockSession();
    mock.method(db, "select", () => ({
      from: () => ({
        where: () => ({
          orderBy: async () => {
            throw new Error("SELECT * FROM files failed: password=supersecret");
          },
        }),
      }),
    }));

    const res = await request(app).get("/api/files");

    assert.equal(res.status, 500);
    assert.deepEqual(res.body, { error: "Internal server error" });
    assert.doesNotMatch(res.text, /supersecret|SELECT \*|at .*\.js/);
  });
});
