import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getTableConfig } from "drizzle-orm/pg-core";
import { files, user } from "../db/schema.js";

const config = getTableConfig(files);
const column = (name) => config.columns.find((c) => c.name === name);

describe("files table", () => {
  it("is named files with all expected columns", () => {
    assert.equal(config.name, "files");
    assert.deepEqual(config.columns.map((c) => c.name).sort(), [
      "auth_tag",
      "created_at",
      "encrypted_key",
      "id",
      "is_encrypted",
      "iv",
      "key_auth_tag",
      "key_iv",
      "mime_type",
      "original_name",
      "owner_id",
      "sha256",
      "size_bytes",
      "storage_path",
      "updated_at",
    ]);
  });

  it("uses a generated uuid primary key", () => {
    const id = column("id");
    assert.equal(id.getSQLType(), "uuid");
    assert.ok(id.primary);
    assert.ok(id.hasDefault);
  });

  it("references user.id with ON DELETE CASCADE and NOT NULL", () => {
    assert.ok(column("owner_id").notNull);
    assert.equal(config.foreignKeys.length, 1);
    const fk = config.foreignKeys[0];
    const ref = fk.reference();
    assert.deepEqual(
      ref.columns.map((c) => c.name),
      ["owner_id"],
    );
    assert.equal(ref.foreignTable, user);
    assert.deepEqual(
      ref.foreignColumns.map((c) => c.name),
      ["id"],
    );
    assert.equal(fk.onDelete, "cascade");
  });

  it("stores unique storage_path, integer size_bytes, and char(64) sha256", () => {
    const storagePath = column("storage_path");
    assert.ok(storagePath.notNull);
    assert.ok(storagePath.isUnique);

    const sizeBytes = column("size_bytes");
    assert.equal(sizeBytes.getSQLType(), "integer");
    assert.ok(sizeBytes.notNull);

    const sha256 = column("sha256");
    assert.equal(sha256.getSQLType(), "char(64)");
    assert.ok(sha256.notNull);
  });

  it("includes encryption-ready nullable columns and is_encrypted flag", () => {
    const isEncrypted = column("is_encrypted");
    assert.equal(isEncrypted.getSQLType(), "boolean");
    assert.ok(isEncrypted.notNull);
    assert.equal(isEncrypted.default, false);

    for (const name of [
      "iv",
      "auth_tag",
      "encrypted_key",
      "key_iv",
      "key_auth_tag",
    ]) {
      assert.equal(column(name).notNull, false, `${name} must be nullable`);
    }
  });

  it("stores created_at and updated_at with time zone", () => {
    for (const name of ["created_at", "updated_at"]) {
      const col = column(name);
      assert.equal(col.getSQLType(), "timestamp with time zone");
      assert.ok(col.notNull);
      assert.ok(col.hasDefault);
    }
  });

  it("indexes owner_id and created_at for per-user file listings", () => {
    const indexes = Object.fromEntries(
      config.indexes.map((i) => [
        i.config.name,
        i.config.columns.map((c) => c.name),
      ]),
    );
    assert.deepEqual(indexes, {
      files_ownerId_createdAt_idx: ["owner_id", "created_at"],
    });
  });
});
