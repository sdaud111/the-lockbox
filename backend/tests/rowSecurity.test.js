import { it } from "node:test";
import assert from "node:assert/strict";
import { is } from "drizzle-orm";
import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
import * as schema from "../db/schema.js";

it("keeps all application tables private to the backend", () => {
  const tables = Object.values(schema).filter((entry) => is(entry, PgTable));
  assert.ok(tables.length >= 8);
  for (const table of tables) {
    const { name, enableRLS, policies } = getTableConfig(table);
    assert.equal(enableRLS, true, `RLS disabled on ${name}`);
    assert.deepEqual(policies, [], `Unexpected direct access to ${name}`);
  }
});
