import { describe, it, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import supabase from "../config/supabase.js";
import { env } from "../config/env.js";
import {
  deleteObject,
  getObject,
  putObject,
} from "../services/storage.service.js";

afterEach(() => {
  mock.restoreAll();
});

describe("storage.service", () => {
  it("uploads a buffer with contentType and upsert: false to the configured bucket", async () => {
    const calls = [];
    mock.method(supabase.storage, "from", (bucket) => {
      calls.push({ bucket });
      return {
        upload: async (path, body, options) => {
          calls.push({ path, body, options });
          return { data: { path }, error: null };
        },
      };
    });

    const buf = Buffer.from("%PDF-1.4\n");
    await putObject("user-1/file-1", buf, "application/pdf");

    assert.deepEqual(calls, [
      { bucket: env.SUPABASE_STORAGE_BUCKET },
      {
        path: "user-1/file-1",
        body: buf,
        options: { contentType: "application/pdf", upsert: false },
      },
    ]);
  });

  it("throws when Supabase upload fails", async () => {
    mock.method(supabase.storage, "from", () => ({
      upload: async () => ({ data: null, error: { message: "bucket full" } }),
    }));

    await assert.rejects(
      () => putObject("user-1/file-1", Buffer.from("x"), "text/plain"),
      /Storage upload failed: bucket full/,
    );
  });

  it("downloads an object as a Buffer", async () => {
    const requested = [];
    mock.method(supabase.storage, "from", (bucket) => {
      requested.push(bucket);
      return {
        download: async (path) => {
          requested.push(path);
          return {
            data: new Blob([Buffer.from("hello lockbox")]),
            error: null,
          };
        },
      };
    });

    const result = await getObject("user-1/file-1");

    assert.deepEqual(requested, [env.SUPABASE_STORAGE_BUCKET, "user-1/file-1"]);
    assert.ok(Buffer.isBuffer(result));
    assert.equal(result.toString("utf8"), "hello lockbox");
  });

  it("throws when Supabase download fails", async () => {
    mock.method(supabase.storage, "from", () => ({
      download: async () => ({
        data: null,
        error: { message: "object not found" },
      }),
    }));

    await assert.rejects(
      () => getObject("user-1/missing"),
      /Storage download failed: object not found/,
    );
  });

  it("deletes an object by storagePath", async () => {
    const removed = [];
    mock.method(supabase.storage, "from", (bucket) => ({
      remove: async (paths) => {
        removed.push({ bucket, paths });
        return { data: [], error: null };
      },
    }));

    await deleteObject("user-1/file-1");

    assert.deepEqual(removed, [
      { bucket: env.SUPABASE_STORAGE_BUCKET, paths: ["user-1/file-1"] },
    ]);
  });

  it("throws when Supabase delete fails", async () => {
    mock.method(supabase.storage, "from", () => ({
      remove: async () => ({ data: null, error: { message: "forbidden" } }),
    }));

    await assert.rejects(
      () => deleteObject("user-1/file-1"),
      /Storage delete failed: forbidden/,
    );
  });
});
