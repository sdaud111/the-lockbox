import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getTableConfig } from "drizzle-orm/pg-core";
import { AUDIT_ACTIONS, auditAction, auditLogs, user } from "../db/schema.js";

const config = getTableConfig(auditLogs);
const column = (name) => config.columns.find((c) => c.name === name);

describe("audit_action enum", () => {
  it("is a Postgres enum named audit_action with the architecture's actions", () => {
    assert.equal(auditAction.enumName, "audit_action");
    assert.deepEqual(auditAction.enumValues, [...AUDIT_ACTIONS]);
    for (const action of [
      "AUTH_SIGN_IN",
      "AUTH_SIGN_IN_FAILED",
      "AUTH_SIGN_OUT",
      "AUTH_SIGN_UP",
      "FILE_UPLOAD",
      "FILE_DOWNLOAD",
      "FILE_DELETE",
      "SHARE_CREATE",
      "SHARE_UPDATE",
      "SHARE_REVOKE",
      "LINK_ACCESS",
      "INTEGRITY_FAILURE",
      "ADMIN_ROLE_CHANGE",
    ]) {
      assert.ok(AUDIT_ACTIONS.includes(action), `missing ${action}`);
    }
  });

  it("has unique values and cannot be mutated at runtime", () => {
    assert.equal(new Set(AUDIT_ACTIONS).size, AUDIT_ACTIONS.length);
    assert.ok(Object.isFrozen(AUDIT_ACTIONS));
  });
});

describe("audit_logs table", () => {
  it("is named audit_logs with the expected columns", () => {
    assert.equal(config.name, "audit_logs");
    assert.deepEqual(config.columns.map((c) => c.name).sort(), [
      "action",
      "actor_user_id",
      "created_at",
      "details",
      "id",
      "ip_address",
      "resource_id",
      "resource_type",
      "success",
      "user_agent",
    ]);
  });

  it("uses a generated uuid primary key", () => {
    const id = column("id");
    assert.equal(id.getSQLType(), "uuid");
    assert.ok(id.primary);
    assert.ok(id.hasDefault);
  });

  it("requires an action of type audit_action", () => {
    const action = column("action");
    assert.equal(action.getSQLType(), "audit_action");
    assert.ok(action.notNull);
  });

  it("allows a missing actor for anonymous events", () => {
    assert.equal(column("actor_user_id").notNull, false);
  });

  it("defaults success to true and requires it", () => {
    const success = column("success");
    assert.ok(success.notNull);
    assert.equal(success.default, true);
  });

  it("stores details as jsonb and created_at with time zone", () => {
    assert.equal(column("details").getSQLType(), "jsonb");
    const createdAt = column("created_at");
    assert.equal(createdAt.getSQLType(), "timestamp with time zone");
    assert.ok(createdAt.notNull);
    assert.ok(createdAt.hasDefault);
  });

  it("has a single foreign key: actor → user.id with ON DELETE SET NULL", () => {
    assert.equal(config.foreignKeys.length, 1);
    const fk = config.foreignKeys[0];
    const ref = fk.reference();
    assert.deepEqual(
      ref.columns.map((c) => c.name),
      ["actor_user_id"],
    );
    assert.equal(ref.foreignTable, user);
    assert.deepEqual(
      ref.foreignColumns.map((c) => c.name),
      ["id"],
    );
    assert.equal(fk.onDelete, "set null");
  });

  it("indexes actor+time, time and action for log queries", () => {
    const indexes = Object.fromEntries(
      config.indexes.map((i) => [
        i.config.name,
        i.config.columns.map((c) => c.name),
      ]),
    );
    assert.deepEqual(indexes, {
      audit_logs_actorUserId_createdAt_idx: ["actor_user_id", "created_at"],
      audit_logs_createdAt_idx: ["created_at"],
      audit_logs_action_idx: ["action"],
    });
  });
});
