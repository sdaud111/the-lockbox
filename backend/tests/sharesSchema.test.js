import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getTableConfig } from "drizzle-orm/pg-core";
import {
  SHARE_PERMISSIONS,
  fileShares,
  files,
  sharePermission,
  user,
} from "../db/schema.js";

const config = getTableConfig(fileShares);
const column = (name) => config.columns.find((c) => c.name === name);

describe("share_permission enum", () => {
  it("is a Postgres enum named share_permission with view and download values", () => {
    assert.equal(sharePermission.enumName, "share_permission");
    assert.deepEqual(sharePermission.enumValues, ["view", "download"]);
    assert.deepEqual(SHARE_PERMISSIONS, ["view", "download"]);
    assert.ok(Object.isFrozen(SHARE_PERMISSIONS));
  });
});

describe("file_shares table", () => {
  it("is named file_shares with all expected columns", () => {
    assert.equal(config.name, "file_shares");
    assert.deepEqual(config.columns.map((c) => c.name).sort(), [
      "created_at",
      "expires_at",
      "file_id",
      "id",
      "permission",
      "revoked_at",
      "shared_by_user_id",
      "shared_with_user_id",
      "updated_at",
    ]);
  });

  it("uses a generated uuid primary key", () => {
    const id = column("id");
    assert.equal(id.getSQLType(), "uuid");
    assert.ok(id.primary);
    assert.ok(id.hasDefault);
  });

  it("requires permission of type share_permission", () => {
    const permission = column("permission");
    assert.equal(permission.getSQLType(), "share_permission");
    assert.ok(permission.notNull);
  });

  it("defines nullable expires_at/revoked_at and non-null created_at/updated_at with time zone", () => {
    for (const name of ["expires_at", "revoked_at"]) {
      const col = column(name);
      assert.equal(col.getSQLType(), "timestamp with time zone");
      assert.equal(col.notNull, false, `${name} must be nullable`);
    }

    for (const name of ["created_at", "updated_at"]) {
      const col = column(name);
      assert.equal(col.getSQLType(), "timestamp with time zone");
      assert.ok(col.notNull);
      assert.ok(col.hasDefault);
    }
  });

  it("references files.id and user.id with ON DELETE CASCADE and NOT NULL", () => {
    for (const name of [
      "file_id",
      "shared_with_user_id",
      "shared_by_user_id",
    ]) {
      assert.ok(column(name).notNull, `${name} must be NOT NULL`);
    }

    assert.equal(config.foreignKeys.length, 3);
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
        columns: ["file_id"],
        foreignTable: files,
        foreignColumns: ["id"],
        onDelete: "cascade",
      },
      {
        columns: ["shared_by_user_id"],
        foreignTable: user,
        foreignColumns: ["id"],
        onDelete: "cascade",
      },
      {
        columns: ["shared_with_user_id"],
        foreignTable: user,
        foreignColumns: ["id"],
        onDelete: "cascade",
      },
    ]);
  });

  it("enforces unique (file_id, shared_with_user_id) and indexes share lookups", () => {
    assert.equal(config.uniqueConstraints.length, 1);
    const uniqueConstraint = config.uniqueConstraints[0];
    assert.equal(
      uniqueConstraint.name,
      "file_shares_file_id_shared_with_user_id_unique",
    );
    assert.deepEqual(
      uniqueConstraint.columns.map((c) => c.name),
      ["file_id", "shared_with_user_id"],
    );

    const indexes = Object.fromEntries(
      config.indexes.map((i) => [
        i.config.name,
        i.config.columns.map((c) => c.name),
      ]),
    );
    assert.deepEqual(indexes, {
      file_shares_sharedWithUserId_createdAt_idx: [
        "shared_with_user_id",
        "created_at",
      ],
      file_shares_sharedByUserId_idx: ["shared_by_user_id"],
    });
  });
});
