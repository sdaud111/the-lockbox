import { describe, it, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import { db } from "../db/index.js";
import {
  isValidUuid,
  validateUuidParam,
} from "../middleware/validateParams.js";
import {
  getAuthorizedFile,
  getFileAccess,
} from "../services/access.service.js";

const VALID_UUID = "550e8400-e29b-41d4-a716-446655440000";

function mockDbSelectSingle(rows) {
  return mock.method(db, "select", () => ({
    from: () => ({
      where: () => ({
        limit: async () => rows,
      }),
    }),
  }));
}

afterEach(() => {
  mock.restoreAll();
});

describe("isValidUuid", () => {
  it("accepts valid lowercase and uppercase UUIDs", () => {
    assert.equal(isValidUuid(VALID_UUID), true);
    assert.equal(isValidUuid(VALID_UUID.toUpperCase()), true);
  });

  it("rejects non-strings, empty strings, and malformed values", () => {
    for (const invalid of [
      null,
      undefined,
      123,
      "",
      "not-a-uuid",
      "550e8400-e29b-41d4-a716-44665544000",
      "550e8400-e29b-41d4-a716-44665544000g",
      "550e8400-e29b-41d4-a716-446655440000' OR '1'='1",
    ]) {
      assert.equal(isValidUuid(invalid), false);
    }
  });
});

describe("validateUuidParam", () => {
  it("passes valid UUIDs to the route handler and rejects invalid ones with 400", async () => {
    const app = express();
    const handler = mock.fn((req, res) => res.json({ id: req.params.id }));
    app.get("/files/:id", validateUuidParam("id", "Invalid file ID"), handler);

    const badRes = await request(app).get("/files/not-a-uuid");
    assert.equal(badRes.status, 400);
    assert.deepEqual(badRes.body, { error: "Invalid file ID" });
    assert.equal(handler.mock.callCount(), 0);

    const goodRes = await request(app).get(`/files/${VALID_UUID}`);
    assert.equal(goodRes.status, 200);
    assert.deepEqual(goodRes.body, { id: VALID_UUID });
    assert.equal(handler.mock.callCount(), 1);
  });
});

describe("access.service", () => {
  it("returns null access without querying DB when userId is missing or fileId is invalid", async () => {
    const select = mock.method(db, "select", () => {
      throw new Error("should not query DB");
    });

    assert.deepEqual(await getAuthorizedFile("", VALID_UUID), {
      file: null,
      permission: null,
      exists: false,
    });
    assert.deepEqual(await getAuthorizedFile("user-1", "bad-id"), {
      file: null,
      permission: null,
      exists: false,
    });
    assert.equal(await getFileAccess("user-1", "bad-id"), null);
    assert.equal(select.mock.callCount(), 0);
  });

  it("returns missing state when no file record exists", async () => {
    mockDbSelectSingle([]);

    assert.deepEqual(await getAuthorizedFile("user-1", VALID_UUID), {
      file: null,
      permission: null,
      exists: false,
    });
    assert.equal(await getFileAccess("user-1", VALID_UUID), null);
  });

  it("returns owner permission and the file record for the file owner", async () => {
    const row = { id: VALID_UUID, ownerId: "user-1", originalName: "doc.pdf" };
    mockDbSelectSingle([row]);

    assert.deepEqual(await getAuthorizedFile("user-1", VALID_UUID), {
      file: row,
      permission: "owner",
      exists: true,
    });
    assert.equal(await getFileAccess("user-1", VALID_UUID), "owner");
  });

  it("returns exists=true with null file and permission for a non-owner", async () => {
    const row = { id: VALID_UUID, ownerId: "owner-1", originalName: "doc.pdf" };
    mockDbSelectSingle([row]);

    const result = await getAuthorizedFile("other-user", VALID_UUID);
    assert.deepEqual(result, {
      file: null,
      permission: null,
      exists: true,
    });
    assert.equal(await getFileAccess("other-user", VALID_UUID), null);
  });
});
