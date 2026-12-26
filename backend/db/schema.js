import { relations } from "drizzle-orm";
import {
  pgTable,
  pgEnum,
  text,
  timestamp,
  boolean,
  index,
  uuid,
  jsonb,
  integer,
  char,
  unique,
} from "drizzle-orm/pg-core";

// Only the backend accesses these tables. RLS without client policies denies
// direct row access through Supabase while the server role handles requests.
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => /* @__PURE__ */ new Date())
    .notNull(),
  role: text("role"),
  banned: boolean("banned").default(false),
  banReason: text("ban_reason"),
  banExpires: timestamp("ban_expires"),
}).enableRLS();

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    impersonatedBy: text("impersonated_by"),
  },
  (table) => [index("session_userId_idx").on(table.userId)],
).enableRLS();

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [index("account_userId_idx").on(table.userId)],
).enableRLS();

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)],
).enableRLS();

// Security-relevant events (FR-12, ARCHITECTURE §12). Append-only: rows are
// never updated or deleted by the application.
export const AUDIT_ACTIONS = Object.freeze([
  "AUTH_SIGN_IN",
  "AUTH_SIGN_IN_FAILED",
  "AUTH_SIGN_OUT",
  "AUTH_SIGN_UP",
  "FILE_UPLOAD",
  "FILE_UPLOAD_REJECTED",
  "FILE_DOWNLOAD",
  "FILE_PREVIEW",
  "FILE_DELETE",
  "SHARE_CREATE",
  "SHARE_UPDATE",
  "SHARE_REVOKE",
  "LINK_CREATE",
  "LINK_ACCESS",
  "LINK_REVOKE",
  "INTEGRITY_FAILURE",
  "ACCESS_DENIED",
  "ADMIN_ROLE_CHANGE",
  "ADMIN_BAN_USER",
]);

export const auditAction = pgEnum("audit_action", AUDIT_ACTIONS);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Nullable: anonymous events (failed sign-in, public link access) have no
    // actor, and the log must outlive a deleted user account.
    actorUserId: text("actor_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    action: auditAction("action").notNull(),
    // No foreign key: the record must survive deletion of the file/share/link.
    resourceType: text("resource_type"),
    resourceId: text("resource_id"),
    success: boolean("success").default(true).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    // Extra context. Never store passwords, tokens, keys or file contents.
    details: jsonb("details"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("audit_logs_actorUserId_createdAt_idx").on(
      table.actorUserId,
      table.createdAt,
    ),
    index("audit_logs_createdAt_idx").on(table.createdAt),
    index("audit_logs_action_idx").on(table.action),
  ],
).enableRLS();

export const files = pgTable(
  "files",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    originalName: text("original_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    // Opaque "<ownerId>/<fileId>.enc" path in private Supabase Storage; never PII.
    storagePath: text("storage_path").notNull().unique(),
    // SHA-256 hex digest of plaintext bytes for integrity verification (FR-11).
    sha256: char("sha256", { length: 64 }).notNull(),
    // AES-256-GCM envelope encryption metadata.
    isEncrypted: boolean("is_encrypted").default(false).notNull(),
    iv: text("iv"),
    authTag: text("auth_tag"),
    encryptedKey: text("encrypted_key"),
    keyIv: text("key_iv"),
    keyAuthTag: text("key_auth_tag"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    index("files_ownerId_createdAt_idx").on(table.ownerId, table.createdAt),
  ],
).enableRLS();

export const SHARE_PERMISSIONS = Object.freeze(["view", "download"]);

export const sharePermission = pgEnum("share_permission", SHARE_PERMISSIONS);

export const fileShares = pgTable(
  "file_shares",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fileId: uuid("file_id")
      .notNull()
      .references(() => files.id, { onDelete: "cascade" }),
    sharedWithUserId: text("shared_with_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    sharedByUserId: text("shared_by_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    permission: sharePermission("permission").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    unique("file_shares_file_id_shared_with_user_id_unique").on(
      table.fileId,
      table.sharedWithUserId,
    ),
    index("file_shares_sharedWithUserId_createdAt_idx").on(
      table.sharedWithUserId,
      table.createdAt,
    ),
    index("file_shares_sharedByUserId_idx").on(table.sharedByUserId),
  ],
).enableRLS();

export const shareLinks = pgTable(
  "share_links",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fileId: uuid("file_id")
      .notNull()
      .references(() => files.id, { onDelete: "cascade" }),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    // SHA-256 hex digest of the raw 32-byte base64url token; raw token is never stored.
    tokenHash: char("token_hash", { length: 64 }).notNull().unique(),
    permission: sharePermission("permission").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    accessCount: integer("access_count").default(0).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("share_links_fileId_createdAt_idx").on(table.fileId, table.createdAt),
    index("share_links_createdBy_idx").on(table.createdBy),
  ],
).enableRLS();

export const userRelations = relations(user, ({ many }) => ({
  sessions: many(session),
  accounts: many(account),
  files: many(files),
  auditLogs: many(auditLogs),
  receivedShares: many(fileShares, { relationName: "shareRecipient" }),
  grantedShares: many(fileShares, { relationName: "shareGrantor" }),
  shareLinks: many(shareLinks),
}));

export const filesRelations = relations(files, ({ one, many }) => ({
  owner: one(user, {
    fields: [files.ownerId],
    references: [user.id],
  }),
  shares: many(fileShares),
  shareLinks: many(shareLinks),
}));

export const shareLinksRelations = relations(shareLinks, ({ one }) => ({
  file: one(files, {
    fields: [shareLinks.fileId],
    references: [files.id],
  }),
  creator: one(user, {
    fields: [shareLinks.createdBy],
    references: [user.id],
  }),
}));

export const fileSharesRelations = relations(fileShares, ({ one }) => ({
  file: one(files, {
    fields: [fileShares.fileId],
    references: [files.id],
  }),
  sharedWithUser: one(user, {
    fields: [fileShares.sharedWithUserId],
    references: [user.id],
    relationName: "shareRecipient",
  }),
  sharedByUser: one(user, {
    fields: [fileShares.sharedByUserId],
    references: [user.id],
    relationName: "shareGrantor",
  }),
}));

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, {
    fields: [session.userId],
    references: [user.id],
  }),
}));

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, {
    fields: [account.userId],
    references: [user.id],
  }),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  actor: one(user, {
    fields: [auditLogs.actorUserId],
    references: [user.id],
  }),
}));
