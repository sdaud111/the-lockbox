import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getTableConfig } from "drizzle-orm/pg-core";
import { files, shareLinks, user } from "../db/schema.js";

const config = getTableConfig(shareLinks);
const column = (name) => config.columns.find((c) => c.name === name);

describe("share_links table", () => {
  it("is named share_links with all expected columns", () => {
    assert.equal(config.name, "share_links");
    assert.deepEqual(config.columns.map((c) => c.name).sort(), [
      "access_count",
      "created_at",
      "created_by",
      "expires_at",
      "file_id",
      "id",
      "permission",
      "revoked_at",
      "token_hash",
    ]);
  });

  it("uses a generated uuid primary key", () => {
    const id = column("id");
    assert.equal(id.getSQLType(), "uuid");
    assert.ok(id.primary);
    assert.ok(id.hasDefault);
  });

  it("stores only a unique 64-char SHA-256 token_hash", () => {
    const tokenHash = column("token_hash");
    assert.equal(tokenHash.getSQLType(), "char(64)");
    assert.ok(tokenHash.notNull);
    assert.ok(tokenHash.isUnique);
  });

  it("requires permission of type share_permission", () => {
    const permission = column("permission");
    assert.equal(permission.getSQLType(), "share_permission");
    assert.ok(permission.notNull);
  });

  it("defines non-null expires_at/created_at and nullable revoked_at with time zone", () => {
    const expiresAt = column("expires_at");
    assert.equal(expiresAt.getSQLType(), "timestamp with time zone");
    assert.ok(expiresAt.notNull);

    const revokedAt = column("revoked_at");
    assert.equal(revokedAt.getSQLType(), "timestamp with time zone");
    assert.equal(revokedAt.notNull, false);

    const createdAt = column("created_at");
    assert.equal(createdAt.getSQLType(), "timestamp with time zone");
    assert.ok(createdAt.notNull);
    assert.ok(createdAt.hasDefault);
  });

  it("tracks access_count as a non-null integer defaulting to 0", () => {
    const accessCount = column("access_count");
    assert.equal(accessCount.getSQLType(), "integer");
    assert.ok(accessCount.notNull);
    assert.ok(accessCount.hasDefault);
    assert.equal(accessCount.default, 0);
  });

  it("references files.id and user.id with ON DELETE CASCADE and NOT NULL", () => {
    for (const name of ["file_id", "created_by"]) {
      assert.ok(column(name).notNull, `${name} must be NOT NULL`);
    }

    assert.equal(config.foreignKeys.length, 2);
    const fkSummary = config.foreignKeys
      .map((fk) => {
        const ref = fk.reference();
        return {
          columns: ref.columns.map((c) => c.name),
          foreignTable: ref.foreignTable,
          foreignColumns: ref.foreignColumns.map((c) => c.name),
          onDelete: fk.onDelete,
        };
      })
      .sort((a, b) => a.columns[0].localeCompare(b.columns[0]));

    assert.deepEqual(fkSummary, [
      {
        columns: ["created_by"],
        foreignTable: user,
        foreignColumns: ["id"],
        onDelete: "cascade",
      },
      {
        columns: ["file_id"],
        foreignTable: files,
        foreignColumns: ["id"],
        onDelete: "cascade",
      },
    ]);
  });

  it("indexes file_id+created_at and created_by for lookups and cascades", () => {
    const indexes = Object.fromEntries(
      config.indexes.map((i) => [
        i.config.name,
        i.config.columns.map((c) => c.name),
      ]),
    );
    assert.deepEqual(indexes, {
      share_links_fileId_createdAt_idx: ["file_id", "created_at"],
      share_links_createdBy_idx: ["created_by"],
    });
  });
});
