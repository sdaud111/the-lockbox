# The Lockbox — Backend Progress

Checkbox tracker for the **backend** (`backend/`). Synchronized with [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md) and [REQUIREMENTS.md](./REQUIREMENTS.md).

**Overall Backend Status:** Phases **T and 0–7** are complete on the backend.

---

## Phase Summary

| Phase | Scope                                         | Status      | Notes                                                                      |
| ----- | --------------------------------------------- | ----------- | -------------------------------------------------------------------------- |
| T     | Tooling (`node:test`, Supertest, root Oxfmt)  | ✅ Complete | `app.js` / `index.js` split, `tests/setup.js` dummy env preload            |
| 0     | Security baseline                             | ✅ Complete | `config/env.js`, `helmet`, rate limiters, `errorHandler`, Better Auth cfg  |
| 1     | Audit logging foundation (FR-12)              | ✅ Complete | `audit_logs` table, `logEvent`, Better Auth audit hooks                    |
| 2     | Encrypted upload & storage (FR-04/05/11 hash) | ✅ Complete | `files` table, `crypto.service`, `storage.service`, `POST /api/files`      |
| 3     | File management & integrity verify (FR-06/11) | ✅ Complete | `access.service`, `fileContent.service`, list/get/download/verify/delete   |
| 4     | User-to-user sharing & preview (FR-07/08/10)  | ✅ Complete | `file_shares` table, share CRUD, inline preview with sandbox CSP           |
| 5     | Expiring share links (FR-09/10)               | ✅ Complete | `share_links` table, owner/public link endpoints, public-link limiter      |
| 6     | Audit read APIs & admin hooks (FR-12/13)      | ✅ Complete | `/api/audit-logs`, `/api/admin/audit-logs`, admin action hooks             |
| 7     | Hardening & final verification                | ✅ Complete | HTTPS `SUPABASE_URL`, `TRUST_PROXY`, ban checks, upload bounds, `no-store` |

---

## Functional Requirements Checklist (Backend)

- [x] **FR-01: User Registration and Authentication** — Email/password + Google OAuth configured via Better Auth (`auth.js`).
- [x] **FR-02: Session Management** — DB-backed HttpOnly cookie sessions and secure logout handled by Better Auth.
- [x] **FR-03: User Profile Management (API)** — Better Auth `update-user` and `change-password` endpoints mounted (rate-limited).
- [x] **FR-04: File Upload (Backend)** — `POST /api/files` with Multer 10 MB / 1-file limit, filename sanitization, and 13-type magic-byte / UTF-8 validation.
- [x] **FR-05: Secure File Storage** — Private Supabase Storage bucket (`secure-files`), opaque `<ownerId>/<fileId>.enc` paths, AES-256-GCM ciphertext, sole access via `storage.service.js`.
- [x] **FR-06: File Management** — `GET /api/files`, `GET /api/files/:id`, `GET /api/files/:id/download`, `DELETE /api/files/:id` (Phase 3).
- [x] **FR-07: File Sharing** — `file_shares` table and user-to-user sharing endpoints with anti-enumeration and self-share blocking (Phase 4).
- [x] **FR-08: Sharing Permissions** — `view` / `download` enforcement, `permission` on `GET /api/files/:id`, and allowlisted inline preview with sandbox CSP (Phase 4).
- [x] **FR-09: Expiring Share Links** — `share_links` table with SHA-256 `token_hash`, `1h`/`24h`/`7d` expiry presets, and public metadata/download/preview endpoints (Phase 5).
- [x] **FR-10: Access Revocation** — Soft revocation (`revoked_at`) implemented for both user shares (Phase 4) and share links (Phase 5).
- [x] **FR-11: File Integrity Verification** — Plaintext SHA-256 computed/stored on upload; AES-GCM tag + constant-time SHA-256 verification on download, preview, public link access, and `POST /api/files/:id/verify` (Phases 3–5).
- [x] **FR-12: Audit Logging** — `audit_logs`, `logEvent`, auth/admin hooks, file/share/preview/link/integrity/access-denied auditing, and paginated read APIs complete (Phases 1–6).
- [x] **FR-13: Administrative Functionality** — `admin` plugin, `authenticateAdmin`, `/api/admin/audit-logs`, and admin audit hooks complete (Phase 6).

---

## Security Requirements Checklist (Backend)

- [x] **§5.1 Authentication** — Scrypt password hashing, DB-backed HttpOnly cookie sessions, `authenticate` middleware.
- [x] **§5.2 Authorization** — `authenticateAdmin` and owner + active-share checks in `access.service.js` (`404` + `ACCESS_DENIED` audit) complete (Phases 3–4).
- [x] **§5.3 Data Encryption at Rest** — AES-256-GCM envelope encryption (`crypto.service.js`); keys/IVs/tags never exposed in responses; production `https://` enforced for `BETTER_AUTH_URL`, `CLIENT_URL`, and `SUPABASE_URL` (Phase 7).
- [x] **§5.4 File Integrity** — Plaintext SHA-256 stored on upload + GCM auth tags; download verification and on-demand `POST /api/files/:id/verify` with `INTEGRITY_FAILURE` auditing complete (Phase 3).
- [x] **§5.5 Input & File Validation** — 10 MB / 1-file upload cap, filename sanitization, 13 MIME types / 14 extensions, magic-byte & UTF-8 checks, `100kb` JSON limit.
- [x] **§5.6 Additional Protections** — `helmet`, auth/API/upload/public-link limiters, Better Auth `rateLimit` + `forwardTrustedClientIp`, central `errorHandler`, preview sandbox CSP, and `audit_logs` complete (Phases 0–5).

---

## Detailed Phase Checklists

### Phase T: Tooling ✅ Complete

- [x] Added `supertest` dev dependency and `npm test` script preloading `tests/setup.js`
- [x] Split `app.js` (exported Express app) and `index.js` (`listen()`)
- [x] Added initial `authMiddleware.test.js` and `app.test.js`
- [x] Formatted backend files with shared root Oxfmt config

### Phase 0: Security Baseline ✅ Complete

- [x] `config/env.js` fail-fast validation (no echoed secrets) and `.env.example`
- [x] Env-driven `CLIENT_URL` and `BETTER_AUTH_URL`
- [x] Installed `helmet` and `express-rate-limit` and configured `app.js` middleware order
- [x] Added `middleware/errorHandler.js` (`notFound` + central `errorHandler`)
- [x] Enabled Better Auth `rateLimit`, `admin` plugin defaults, and `forwardTrustedClientIp`
- [x] Removed unused `express-session` dependency
- [x] Added tests (`env`, `rateLimit`, `errorHandler`, `betterAuthRateLimit`, `clientIp`)

### Phase 1: Audit Logging Foundation ✅ Complete

- [x] `audit_logs` table and `audit_action` enum (`AUDIT_ACTIONS`) in `db/schema.js`
- [x] Generated and applied `drizzle/0003_redundant_masked_marvel.sql`
- [x] `services/audit.service.js` (`logEvent`, `sanitizeDetails`, fail-safe non-throwing)
- [x] `services/authAudit.hooks.js` wired into `auth.js` (`hooks.before` / `hooks.after`)
- [x] Added tests (`auditSchema`, `auditService`, `authAuditHooks`)

### Phase 2: Encrypted Upload and Storage ✅ Complete

- [x] Private Supabase Storage bucket `secure-files` + `FILE_ENCRYPTION_KEY` validation in `config/env.js`
- [x] `files` table in `db/schema.js` + generated/applied `drizzle/0004_nasty_harry_osborn.sql`
- [x] Installed `multer` and `file-type`
- [x] `services/crypto.service.js` (`encryptFile`, `decryptFile`, `sha256`, `verifySha256`, `hashToken`)
- [x] `services/storage.service.js` (`putObject`, `getObject`, `deleteObject`)
- [x] `middleware/upload.js`, `services/fileValidation.service.js`, and `createUploadLimiter`
- [x] `POST /api/files` (`routes/files.routes.js`, `controllers/files.controller.js`) with orphan cleanup and `FILE_UPLOAD` / `FILE_UPLOAD_REJECTED` auditing
- [x] Added tests (`filesSchema`, `cryptoService`, `storageService`, `fileValidation`, `filesUpload`)

### Phase 3: File Management and Integrity Verification ✅ Complete

- [x] `middleware/validateParams.js` (`isValidUuid`, `validateUuidParam`) and `services/access.service.js` (`getAuthorizedFile`, `getFileAccess`)
- [x] `services/fileContent.service.js` (`fetchAndVerifyFile`, `FileIntegrityError`)
- [x] `GET /api/files` and `GET /api/files/:id` (UUID check, `404` + `ACCESS_DENIED` audit on unauthorized existing file)
- [x] `GET /api/files/:id/download` (decrypt + GCM tag + SHA-256 `timingSafeEqual` check; RFC 6266/5987 `Content-Disposition`, `nosniff`, `no-store`, `Content-Length`; `FILE_DOWNLOAD` / `INTEGRITY_FAILURE` audit)
- [x] `POST /api/files/:id/verify` (owner-only on-demand integrity check; `INTEGRITY_FAILURE` audit on failure)
- [x] `DELETE /api/files/:id` (delete storage object first, then DB row; `FILE_DELETE` audit; `204 No Content`)
- [x] Automated backend tests (`accessService.test.js`, `fileContentService.test.js`, `filesManagement.test.js`, including automated tamper tests)

### Phase 4: User-to-User Sharing and Permissions ✅ Complete

- [x] `share_permission` enum & `file_shares` schema + generated/applied migration (`drizzle/0005_pretty_kinsey_walden.sql`)
- [x] Extended `access.service.js` for active (non-revoked, non-expired) shares
- [x] `GET /api/files/shared-with-me` and `permission` field on `GET /api/files/:id`
- [x] `GET /api/files/:id/preview` (10-type allowlist excluding legacy `.doc`/`.xls`/`.ppt`, sandbox CSP, CORS `exposedHeaders`, `FILE_PREVIEW` audit)
- [x] `GET/POST /api/files/:id/shares`, `PATCH /api/shares/:id`, `DELETE /api/shares/:id` (owner-only, soft revoke, anti-enumeration generic `200`, self-share block, upsert re-activation)
- [x] Audited `SHARE_CREATE`, `SHARE_UPDATE`, `SHARE_REVOKE`, `FILE_PREVIEW`
- [x] Automated backend tests (`sharesSchema.test.js`, `accessService.test.js`, `filesManagement.test.js`, `filesPreviewAndShared.test.js`, `shares.test.js`)

### Phase 5: Expiring Share Links ✅ Complete

- [x] `share_links` schema + generated/applied migration (`drizzle/0006_groovy_venom.sql`, SHA-256 `token_hash` only)
- [x] `generateShareToken()` in `services/crypto.service.js` and `createPublicLinkLimiter()` (`30 req / 15 min / IP`) in `middleware/rateLimit.js`
- [x] `GET/POST /api/files/:id/links`, `DELETE /api/links/:id`
- [x] `GET /api/public/links/:token`, `GET /api/public/links/:token/download`, and `GET /api/public/links/:token/preview`
- [x] Audited `LINK_CREATE`, `LINK_ACCESS`, `LINK_REVOKE` (plus `ACCESS_DENIED` and `INTEGRITY_FAILURE`)
- [x] Automated backend tests (`linksSchema.test.js`, `cryptoService.test.js`, `rateLimit.test.js`, `links.test.js`, `publicLinks.test.js`)

### Phase 6: Audit Log APIs and Admin Hooks ✅ Complete

- [x] `GET /api/audit-logs` (own events, paginated, `Cache-Control: no-store`, strictly scoped to `req.user.id`)
- [x] `GET /api/audit-logs/activity` (own events, incoming access changes, and elapsed link and share expiries)
- [x] `GET /api/admin/audit-logs` (`authenticateAdmin`, validated `userId`/`action`/`from`/`to` filters + pagination, `actor` summary)
- [x] Admin audit hooks for `ADMIN_ROLE_CHANGE` (`/admin/set-role`) and `ADMIN_BAN_USER` (`/admin/ban-user`, `/admin/unban-user`)
- [x] Automated backend tests (`authAuditHooks.test.js`, `auditLogs.test.js`)

### Phase 7: Hardening and Final Verification ✅ Complete

- [x] Walked through `docs/REQUIREMENTS.md` §4 security checklist
- [x] Audited error responses for leaked details and verified `getAuthorizedFile` / owner-only coverage on all file, share, and link routes
- [x] Hardened production HTTPS & proxy config (`SUPABASE_URL`, `BETTER_AUTH_URL`, `CLIENT_URL` require `https://` when `NODE_ENV=production`; numeric-only `TRUST_PROXY` hop count defaults to `0`)
- [x] Added active-ban rejection (`403`) in `authMiddleware.js`, Multer non-file field limits in `upload.js`, and central `/api` `Cache-Control: no-store`
- [x] Documented known limitations and Better Auth 8–128 char password bounds in docs
- [x] Added/updated tests (`env`, `authMiddleware`, `app`, `filesUpload`, `securityHardening`) and verified `npm test` + `oxfmt --check`

### Deployment preparation

- [x] Verified `npm start`, `0.0.0.0:5000`, public `GET /health` and production CORS locally.
- [x] Tested cross-site session cookie attributes and write-origin checks.
- [ ] Verify login, refresh and logout on the deployed origins with third-party cookies restricted.
- [x] Verified migrations `0000`–`0006`, all eight application tables, nine foreign keys and private Supabase Storage.
- [x] Generated `0007_enable_backend_rls.sql` locally and tested the schema's default-deny configuration.
- [ ] Review and apply RLS and [client grant changes](./ARCHITECTURE.md#supabase-access-boundary). Verify client isolation and backend access after rollout.
