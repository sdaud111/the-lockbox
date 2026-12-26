# The Lockbox — Backend Implementation Plan

Phased backend roadmap derived from [REQUIREMENTS.md](./REQUIREMENTS.md) and [ARCHITECTURE.md](./ARCHITECTURE.md). Each phase should leave the API in a working, tested state.

## Current Backend Status

| Functionality                                                               | Status                                    |
| --------------------------------------------------------------------------- | ----------------------------------------- |
| Tooling: Oxfmt (root), `node:test` + Supertest, `app.js` / `index.js` split | ✅ Implemented (Phase T)                  |
| Security baseline: `env.js`, `helmet`, rate limits, `errorHandler` (§5.6)   | ✅ Implemented (Phase 0)                  |
| Email/password, Google OAuth, cookie sessions, `admin` plugin (FR-01/02)    | ✅ Implemented (Better Auth)              |
| Audit logging foundation: `audit_logs`, `logEvent`, auth hooks (FR-12)      | ✅ Implemented (Phase 1)                  |
| Encrypted upload, validation, Supabase Storage, `files` table (FR-04/05)    | ✅ Implemented (Phase 2 backend complete) |
| File list / metadata / download / delete / integrity verify (FR-06/11)      | ✅ Implemented (Phase 3)                  |
| User sharing, permissions, inline preview, revocation (FR-07/08/10)         | ✅ Implemented (Phase 4)                  |
| Expiring share links & public rate-limited endpoints (FR-09/10)             | ✅ Implemented (Phase 5)                  |
| Audit log read APIs & admin action audit hooks (FR-12/13)                   | ✅ Implemented (Phase 6)                  |
| Hardening, HTTPS deployment config & final verification                     | ✅ Implemented (Phase 7)                  |

## Phase Dependencies

```
Phase T (tooling: formatting + test harness)  ✅ done
   └─> Phase 0 (security baseline)  ✅ done
   └─> Phase 1 (audit logging foundation)  ✅ done
          └─> Phase 2 (encrypted upload + storage)  ✅ done
                 └─> Phase 3 (file management + integrity verify)  ✅ done
                        ├─> Phase 4 (user sharing + preview)  ✅ done ─> Phase 5 (expiring share links)  ✅ done
                        └─> Phase 6 (audit read APIs + admin audit hooks)  ✅ done
                                                    └─> Phase 7 (hardening + final verification)  ✅ done
```

---

## Phase T: Tooling — Formatting and Automated Testing ✅ Complete

- `supertest` dev dependency; `npm test` runs `node:test` with `tests/setup.js` preloaded (dummy env vars; never touches real Postgres, Google, or Supabase).
- Express app extracted to `app.js` (exported without listening); `index.js` only calls `listen()`.
- Initial tests: `authMiddleware.test.js` and `app.test.js`.
- Codebase formatted using shared root Oxfmt config (`../.oxfmtrc.json`).

**Applies to every phase:** add/update `node:test` + Supertest tests mocking `auth.api.getSession`, `db`, and `storageService`; run `npm test`; and run `npx oxfmt --check` from repo root on changed files.

---

## Phase 0: Security Baseline ✅ Complete

- `config/env.js`: fail-fast validation of all backend env vars (Postgres URL, secret ≥ 32 chars, http(s) origins normalized, optional `PORT`, `https://` in production) without echoing secrets; `.env.example` added.
- Replaced hardcoded origins with `CLIENT_URL` and `BETTER_AUTH_URL`.
- Installed `helmet` and `express-rate-limit`; configured middleware order in `app.js` (`helmet` → `cors` → auth limiter → `forwardTrustedClientIp` → Better Auth handler → `/api` limiter → `express.json({ limit: "100kb" })` → routers → `notFound` → `errorHandler`).
- Added `middleware/errorHandler.js` (`notFound` + central `errorHandler`).
- Enabled Better Auth `rateLimit: { enabled: true }` and explicit `admin` plugin defaults (`defaultRole: "user"`, `adminRoles: ["admin"]`).
- Removed unused `express-session` dependency.
- Tests: `env.test.js`, `rateLimit.test.js`, `errorHandler.test.js`, `betterAuthRateLimit.test.js`, `clientIp.test.js`, `app.test.js`.

---

## Phase 1: Audit Logging Foundation (FR-12) ✅ Complete

- `audit_logs` table and `audit_action` enum (`AUDIT_ACTIONS`) in `db/schema.js`; migration `drizzle/0003_redundant_masked_marvel.sql` generated and applied.
- `services/audit.service.js`: `logEvent(req, action, options)` + `sanitizeDetails` (redacts sensitive keys and binary data, never throws).
- `services/authAudit.hooks.js` wired into `auth.js` (`hooks.before` / `hooks.after`) for `AUTH_SIGN_UP`, `AUTH_SIGN_IN` (email + OAuth callback), `AUTH_SIGN_IN_FAILED`, and `AUTH_SIGN_OUT`.
- Tests: `auditSchema.test.js`, `auditService.test.js`, `authAuditHooks.test.js`.

---

## Phase 2: Encrypted Upload and Storage (FR-04, FR-05, FR-11 hash) ✅ Complete

- Private Supabase Storage bucket `secure-files` (`SUPABASE_STORAGE_BUCKET`) and 32-byte base64 `FILE_ENCRYPTION_KEY` validated in `config/env.js`.
- `files` table in `db/schema.js`; migration `drizzle/0004_nasty_harry_osborn.sql` generated and applied.
- Installed `multer` and `file-type`.
- `services/crypto.service.js`: `encryptFile`, `decryptFile`, `sha256`, `verifySha256`, `hashToken` (AES-256-GCM envelope encryption via `node:crypto`).
- `services/storage.service.js`: `putObject`, `getObject`, `deleteObject` (sole importer of `config/supabase.js`).
- `middleware/upload.js`, `services/fileValidation.service.js` (10 MB, 13 MIME types / 14 extensions, magic-byte & UTF-8 checks, filename sanitization), and `createUploadLimiter`.
- `POST /api/files` (`routes/files.routes.js`, `controllers/files.controller.js`) with orphan storage cleanup and `FILE_UPLOAD` / `FILE_UPLOAD_REJECTED` auditing.
- Tests: `filesSchema.test.js`, `cryptoService.test.js`, `storageService.test.js`, `fileValidation.test.js`, `filesUpload.test.js`.

---

## Phase 3: File Management and Integrity Verification (FR-06, FR-11) ✅ Complete

- `middleware/validateParams.js`: `isValidUuid` and `validateUuidParam` returning `400 { error: "Invalid file ID" }` for malformed `:id` params before hitting Postgres.
- `services/access.service.js`: `getAuthorizedFile` and `getFileAccess` returning `'owner'` or `null` (extensible for active shares in Phase 4); unauthorized access to existing files logs `ACCESS_DENIED` while returning uniform `404`.
- `services/fileContent.service.js`: shared `fetchAndVerifyFile` + `FileIntegrityError` (fetch ciphertext → unwrap & decrypt with GCM tag check → constant-time SHA-256 verification; reused by Phases 4–5).
- `GET /api/files`, `GET /api/files/:id`, `GET /api/files/:id/download`, `POST /api/files/:id/verify`, `DELETE /api/files/:id` in `controllers/files.controller.js` and `routes/files.routes.js`.
- Download sends `Content-Type`, RFC 6266/5987 `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store`, `Content-Length`, and audits `FILE_DOWNLOAD` (or `INTEGRITY_FAILURE` with `500` on tampering).
- Delete removes the Supabase Storage object first, then deletes the DB row, audits `FILE_DELETE`, and returns `204 No Content`.
- Tests: `accessService.test.js`, `fileContentService.test.js`, `filesManagement.test.js`.

---

## Phase 4: User-to-User Sharing and Permissions (FR-07, FR-08, FR-10) ✅ Complete

- `share_permission` pgEnum (`'view' | 'download'`) and `file_shares` table in `db/schema.js`; migration `drizzle/0005_pretty_kinsey_walden.sql` generated and applied (cascade FKs, `UNIQUE(file_id, shared_with_user_id)`, lookup indexes).
- Extended `services/access.service.js` to honor active (non-revoked, non-expired) shares alongside owner checks.
- `GET /api/files/shared-with-me` (mounted before `/:id`) returning active shares with sanitized metadata, permission, expiry, and owner info; `GET /api/files/:id` updated to include caller `permission`.
- `GET /api/files/:id/preview` enforcing a 10-type `PREVIEWABLE_MIME_TYPES` allowlist (images, PDF, TXT, CSV, DOCX, XLSX, PPTX for `@files-preview-app/preview-file`; legacy `.doc`/`.xls`/`.ppt` and active web formats return `415`), inline RFC 6266/5987 `Content-Disposition`, `nosniff`, `no-store`, `Content-Security-Policy: default-src 'none'; sandbox`, CORS `exposedHeaders: ["Content-Disposition"]`, and `FILE_PREVIEW` / `INTEGRITY_FAILURE` auditing.
- `GET/POST /api/files/:id/shares`, `PATCH /api/shares/:id`, and `DELETE /api/shares/:id` in `controllers/shares.controller.js` and `routes/shares.routes.js` (owner-only, soft revoke via `revoked_at`, identical generic `200` anti-enumeration response, self-sharing blocked, upsert reactivating revoked shares, `SHARE_CREATE` / `SHARE_UPDATE` / `SHARE_REVOKE` auditing).
- Tests: `sharesSchema.test.js`, `accessService.test.js`, `filesManagement.test.js`, `filesPreviewAndShared.test.js`, `shares.test.js`.

---

## Phase 5: Expiring Share Links (FR-09, FR-10) ✅ Complete

- `share_links` table in `db/schema.js` (reusing `share_permission` enum, unique `token_hash char(64)`, required `expires_at`, nullable `revoked_at`, `access_count`, cascade FKs, and `(file_id, created_at)` / `(created_by)` indexes); migration `drizzle/0006_groovy_venom.sql` generated and applied.
- Added `generateShareToken()` (32 random bytes → 43-char `base64url`) in `services/crypto.service.js` and `createPublicLinkLimiter()` (`30 req / 15 min / IP`) in `middleware/rateLimit.js`.
- Owner endpoints `GET/POST /api/files/:id/links` and `DELETE /api/links/:id` in `controllers/links.controller.js`, `routes/files.routes.js`, and `routes/links.routes.js` (owner-only, `1h`/`24h`/`7d` presets, one-time `token` + `shareUrl` with `Cache-Control: no-store`, soft revocation via `revoked_at`, `LINK_CREATE` / `LINK_REVOKE` auditing).
- Public endpoints `GET /api/public/links/:token`, `GET /api/public/links/:token/download`, and `GET /api/public/links/:token/preview` behind `createPublicLinkLimiter()` (token format check before DB lookup, SHA-256 hash lookup, uniform `404` on invalid/expired/revoked/insufficient permission, decrypt + SHA-256 verification via `fileContentService`, sandbox CSP + 10-type allowlist on preview, atomic active-checked `access_count` increment, and `LINK_ACCESS` / `ACCESS_DENIED` / `INTEGRITY_FAILURE` auditing).
- Tests: `linksSchema.test.js`, `cryptoService.test.js`, `rateLimit.test.js`, `links.test.js`, `publicLinks.test.js` (including automated 429 burst and tamper checks).

---

## Phase 6: Audit Log APIs and Admin Hooks (FR-12, FR-13) ✅ Complete

- `services/authAudit.hooks.js`: extended `handleAuthAfterHook` for Better Auth admin routes `/admin/set-role` (`ADMIN_ROLE_CHANGE`, joining string/array roles), `/admin/ban-user` (`ADMIN_BAN_USER` with `details.operation: "ban"`, reason, expiry), and `/admin/unban-user` (`ADMIN_BAN_USER` with `details.operation: "unban"`), recording both successes and failures (`success: false`, error `code`).
- `controllers/audit.controller.js`: `listOwnAuditLogs` (`GET /api/audit-logs`, strictly scoped to `req.user.id`, paginated) and `listAdminAuditLogs` (`GET /api/admin/audit-logs`, paginated with `LEFT JOIN user` actor summary and validated `userId`, `action`, ISO / `YYYY-MM-DD` `from`/`to` filters); both send `Cache-Control: no-store`, order by `created_at DESC, id DESC`, cap `limit` at `100`, and reject duplicate query arrays or calendar rollovers with `400`.
- `routes/audit.routes.js` (`GET /api/audit-logs` behind `authenticate`) and `routes/admin.routes.js` (`GET /api/admin/audit-logs` behind `authenticateAdmin`), mounted in `app.js`.
- `GET /api/audit-logs/activity` supplies recipient access events and computed expiry entries for the personal Activity page. The owned files list includes the latest active sharing timestamp for Profile.
- Include filenames and the other party's display name on applicable personal activity entries.
- Tests: expanded `tests/authAuditHooks.test.js` and added `tests/auditLogs.test.js` (`401`/`403`/`400`/`200`, actor summaries, date-only/ISO filters, scoping, failure resilience).

---

## Phase 7: Hardening and Final Verification ✅ Complete

**Depends on:** all previous phases.

- Audited all routes against `docs/REQUIREMENTS.md` §4 (`authenticate`/`authenticateAdmin`, UUID validation, `accessService` / owner-only checks, uniform `404` + `ACCESS_DENIED`, isolated `storage.service.js`, no direct `process.env` reads outside `config/env.js` and `drizzle.config.js`).
- Hardened `config/env.js` to require `https://` for `SUPABASE_URL` (alongside `BETTER_AUTH_URL` and `CLIENT_URL`) when `NODE_ENV=production` and added numeric-only `TRUST_PROXY` hop count (`0` default) wired into `app.js` when `> 0`.
- Added active-ban defense-in-depth checks (`403 { error: "Account is banned" }`) in `middleware/authMiddleware.js`, Multer non-file field bounds (`fields: 5`, `fieldSize: 1024`, `parts: 6`) in `middleware/upload.js`, and central `Cache-Control: no-store` on `/api` in `app.js`.
- Cleaned up stale comments in `app.js` and `db/schema.js` (comments only; no migration).
- Documented known limitations and Better Auth's 8–128 char password bounds across `REQUIREMENTS.md`, `ARCHITECTURE.md`, and both copies of `API_SPECIFICATION.md`.
- Tests: expanded `env.test.js`, `authMiddleware.test.js`, `app.test.js`, `filesUpload.test.js`, and added `securityHardening.test.js`.

## Deployment preparation

- Bind to `0.0.0.0` on the configured port and serve public `GET /health` before auth.
- Align the frontend origins for CORS and Better Auth. Test production session cookies, origin checks for writes and rejection of the local development origin.
- Review the generated RLS migration for all eight backend tables and the separate [Supabase grant changes](./ARCHITECTURE.md#supabase-access-boundary). Confirm the server role retains access before applying either change.
- Verify the private bucket and database configuration independently of HTTP health checks. Keep the existing file encryption key.
