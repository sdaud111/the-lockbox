# The Lockbox — Backend Architecture

## Context

This document defines the backend architecture (`backend/`) for **The Lockbox**, aligned with [REQUIREMENTS.md](./REQUIREMENTS.md) and [API_SPECIFICATION.md](./API_SPECIFICATION.md). All backend phases (**T and 0–7**) are implemented.

---

## 1. Current Backend State

| Area                                                    | Status          | Where                                                                                                                         |
| ------------------------------------------------------- | --------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Email/password + Google OAuth (FR-01)                   | **Implemented** | `auth.js` (Better Auth, scrypt default, `socialProviders.google`)                                                             |
| Cookie sessions / logout (FR-02)                        | **Implemented** | `session` table, Better Auth handler at `/api/auth/{*any}`                                                                    |
| Profile endpoints (FR-03)                               | **Available**   | Better Auth `update-user` / `change-password` endpoints (unused by client UI until Phase 6)                                   |
| Admin RBAC plugin & middleware (FR-13)                  | **Implemented** | `auth.js` `admin()` plugin, `middleware/authMiddleware.js` (`authenticateAdmin`), `routes/admin.routes.js`, admin audit hooks |
| Security baseline (§5.6)                                | **Implemented** | `config/env.js`, `helmet`, `middleware/rateLimit.js`, `forwardTrustedClientIp`, `errorHandler`                                |
| Audit logging (FR-12)                                   | **Implemented** | `db/schema.js` (`audit_logs`), `services/audit.service.js`, `services/authAudit.hooks.js`                                     |
| Supabase Storage (FR-05)                                | **Implemented** | Private `secure-files` bucket via `config/supabase.js` and `services/storage.service.js`                                      |
| File upload, validation & encryption (FR-04/05/11 hash) | **Implemented** | `middleware/upload.js`, `services/fileValidation.service.js`, `services/crypto.service.js`, `POST /api/files`                 |
| File list / download / delete / verify (FR-06/11)       | **Implemented** | `services/access.service.js`, `services/fileContent.service.js`, `middleware/validateParams.js`, `files.controller.js`        |
| User sharing & preview (FR-07/08/10)                    | **Implemented** | `file_shares` table, `access.service.js`, `files.controller.js` (shared-with-me/preview), `shares.controller.js`              |
| Expiring share links (FR-09/10)                         | **Implemented** | `share_links` table, `createPublicLinkLimiter`, `links.controller.js`, `links.routes.js`                                      |
| Audit log read endpoints & admin hooks (FR-12/13)       | **Implemented** | `controllers/audit.controller.js`, `routes/audit.routes.js`, `routes/admin.routes.js`, `services/authAudit.hooks.js`          |
| DB schema                                               | **Complete**    | `user`, `session`, `account`, `verification`, `audit_logs`, `files`, `file_shares`, `share_links` (`0000`–`0006`)             |

---

## 2. Resolved & Open Security Notes

- **Resolved (Phase 0):** Fail-fast `config/env.js` loading `dotenv/config` before app setup; env-driven `CLIENT_URL` and `BETTER_AUTH_URL`; `helmet` headers; auth and `/api` rate limiters; Better Auth `rateLimit: { enabled: true }` + `forwardTrustedClientIp`; central `errorHandler` + `notFound`; unused `express-session` removed.
- **Resolved (Phase 2):** Dedicated upload rate limiter (`createUploadLimiter`), Multer 10 MB cap, magic-byte/UTF-8 validation, AES-256-GCM envelope encryption, and orphan storage cleanup.
- **Resolved (Phase 3):** Centralized file authorization (`access.service.js` + `ACCESS_DENIED` audit on unauthorized existing-file access with uniform `404`), UUID param validation (`validateParams.js`), shared decrypt + SHA-256 verification pipeline (`fileContent.service.js`), RFC 6266/5987 attachment headers, and storage-first file deletion.
- **Resolved (Phase 4):** Active-share authorization in `access.service.js`, anti-enumeration generic `200` on `POST /api/files/:id/shares`, self-share block, soft revocation (`revoked_at`), 10-type `PREVIEWABLE_MIME_TYPES` allowlist (excluding legacy `.doc`/`.xls`/`.ppt` and active web types), and `Content-Security-Policy: default-src 'none'; sandbox` on inline previews.
- **Resolved (Phase 5):** Strict public-link rate limiter (`createPublicLinkLimiter`, 30 req / 15 min / IP), 256-bit `base64url` tokens stored only as SHA-256 `token_hash` (returned once with `Cache-Control: no-store`), uniform `404` without token-format oracle, capped presets (`1h`, `24h`, `7d`), soft revocation (`revoked_at`), atomic active-checked `access_count` increments, and sandboxed public inline preview.
- **Resolved (Phase 6):** Paginated `GET /api/audit-logs` strictly scoped to `req.user.id`, `authenticateAdmin`-guarded `GET /api/admin/audit-logs` with validated `userId` (text, max 128 chars), `action` (`AUDIT_ACTIONS`), and UTC `from`/`to` filters (rejecting calendar rollovers and duplicate query-param arrays), `Cache-Control: no-store` on both endpoints, and Better Auth admin audit hooks (`ADMIN_ROLE_CHANGE`, `ADMIN_BAN_USER` with `details.operation: "ban" | "unban"`).
- `GET /api/audit-logs/activity` combines the current account's audit rows with successful access changes addressed to that account and elapsed expiries from existing shares and links. The recipient view omits the other account's request metadata. Expiry entries are computed at read time and leave the append-only log intact.
- The activity feed resolves filenames from recorded audit details and successful file, share, or link relationships. Email access events show the other account's display name. New share and link changes record the filename so their history can still show it after file deletion.
- **Resolved (Phase 7):** Production `https://` enforcement added for `SUPABASE_URL` and numeric-only `TRUST_PROXY` hop count (`0` default) added in `config/env.js` and `app.js`; active-ban defense-in-depth rejection (`403 { error: "Account is banned" }`) added to `authenticate` and `authenticateAdmin`; Multer non-file multipart bounds (`fields: 5`, `fieldSize: 1024`, `parts: 6`) added to `middleware/upload.js`; central `Cache-Control: no-store` header added on `/api`; cross-cutting hardening tests added in `tests/securityHardening.test.js`.
- **Open (accepted for scope):** No email verification or custom password complexity policy beyond Better Auth's built-in `8–128` character length bounds (`maxPasswordLength: 128`).
- **Ongoing rule:** `user.role` is nullable in DB; rely on `admin({ defaultRole: "user" })` and treat `null` as non-admin (`authenticateAdmin` checks `=== "admin"`).

---

## 3. Backend Directory Structure

```
backend/
  app.js                      # Express app setup: helmet, cors, rate limits, auth handler, json, routers, errorHandler
  index.js                    # Imports app and calls listen()
  auth.js                     # Better Auth (+ rateLimit, admin plugin, audit hooks)
  drizzle.config.js           # Reads DATABASE_URL for drizzle-kit
  config/
    env.js                    # Fail-fast env validation (done)
    supabase.js               # Service-role Supabase client (imported only by storage.service.js)
  db/
    index.js                  # Drizzle + postgres-js client
    schema.js                 # user, session, account, verification, audit_logs, files, file_shares, share_links
  drizzle/                    # Generated SQL migrations (0000–0006); never hand-edit
  middleware/
    authMiddleware.js         # authenticate / authenticateAdmin (done)
    errorHandler.js           # notFound + central errorHandler (done)
    rateLimit.js              # auth, /api, upload, public-link limiters + forwardTrustedClientIp (done)
    upload.js                 # multer memoryStorage, 10 MB / 1 file + MulterError audit (done)
    validateParams.js         # isValidUuid + validateUuidParam middleware (done)
  services/
    audit.service.js          # logEvent + sanitizeDetails (done)
    authAudit.hooks.js        # Better Auth before/after audit hooks (done)
    crypto.service.js         # AES-256-GCM envelope encrypt/decrypt, sha256, verifySha256, generateShareToken, hashToken (done)
    fileValidation.service.js # sanitizeFilename, 13 MIME types / 14 extensions, magic-byte & UTF-8 checks (done)
    storage.service.js        # putObject, getObject, deleteObject (done — sole Supabase caller)
    access.service.js         # getAuthorizedFile / getFileAccess (owner + active shares done)
    fileContent.service.js    # fetchAndVerifyFile + FileIntegrityError (done; shared across files & public links)
  controllers/
    files.controller.js       # upload/list/shared-with-me/get/download/preview/verify/delete (done)
    shares.controller.js      # list/create-or-upsert/update/revoke user shares (done)
    links.controller.js       # owner link list/create/revoke + public metadata/download/preview (done)
    audit.controller.js       # paginated own & filtered admin audit log queries (done)
  routes/
    files.routes.js           # /, /shared-with-me, /:id, /:id/download, /:id/preview, /:id/shares, /:id/links, /:id/verify (done)
    shares.routes.js          # PATCH /:id, DELETE /:id (done)
    links.routes.js           # DELETE /api/links/:id + rate-limited /api/public/links/:token(/download|/preview) (done)
    audit.routes.js           # GET /api/audit-logs (done)
    admin.routes.js           # GET /api/admin/audit-logs behind authenticateAdmin (done)
  tests/                      # node:test + Supertest suite with setup.js dummy env preload
```

Approved dependencies installed: `helmet`, `express-rate-limit`, `multer`, `file-type`. Cryptography uses Node's built-in `node:crypto`.

---

## 4. Database Entities (`db/schema.js`)

Existing: `user`, `session`, `account`, `verification` (Better Auth tables), `audit_logs` (migration `0003`), `files` (migration `0004`), `file_shares` (migration `0005`), `share_links` (migration `0006`).

### Supabase access boundary

Clients use Express for all eight tables. Better Auth sessions are independent of Supabase Auth. Migration [0007](../drizzle/0007_enable_backend_rls.sql) enables row-level security (RLS) without client policies. Once applied, PostgreSQL denies row access to ordinary roles by default. The backend connection must own these tables or have `BYPASSRLS`. Express remains responsible for authorizing each request.

The migration leaves table grants intact. Review any other consumers before removing direct client privileges. For Supabase projects where only Express accesses these tables, review the following separately with the migration. It leaves Storage and the backend role unchanged.

```sql
REVOKE ALL PRIVILEGES ON TABLE
  public.account, public.audit_logs, public.file_shares, public.files,
  public.session, public.share_links, public."user", public.verification
FROM anon, authenticated;
```

After an approved rollout, verify RLS and client grants in the database, then test sign-in, a permitted file operation and denial for another user. See [Supabase Data API access controls](https://supabase.com/docs/guides/api/securing-your-api).

### File and audit schema

```
files (implemented — migration 0004)
  id uuid PK, owner_id → user.id (ON DELETE CASCADE)
  original_name text, mime_type text, size_bytes integer
  storage_path text UNIQUE              -- "<ownerId>/<fileId>.enc" (opaque UUIDs)
  sha256 char(64)                       -- plaintext SHA-256 hex digest
  is_encrypted boolean default false
  iv text nullable, auth_tag text nullable
  encrypted_key text nullable, key_iv text nullable, key_auth_tag text nullable
  created_at timestamptz, updated_at timestamptz
  INDEX(owner_id, created_at)

audit_logs (implemented — migration 0003)
  id uuid PK, actor_user_id → user.id (ON DELETE SET NULL)
  action audit_action pgEnum (19 AUDIT_ACTIONS values)
  resource_type text, resource_id text (no FK — survives deletes)
  success boolean, ip_address text, user_agent text, details jsonb
  created_at timestamptz
  INDEX(actor_user_id, created_at), INDEX(created_at), INDEX(action)

file_shares (implemented — migration 0005)
  id uuid PK, file_id → files.id (cascade), shared_with_user_id → user.id (cascade), shared_by_user_id → user.id (cascade)
  permission share_permission pgEnum('view','download'), expires_at timestamptz nullable, revoked_at timestamptz nullable
  created_at timestamptz, updated_at timestamptz
  UNIQUE(file_id, shared_with_user_id)
  INDEX(shared_with_user_id, created_at), INDEX(shared_by_user_id)

share_links (implemented — migration 0006)
  id uuid PK, file_id → files.id (cascade), created_by → user.id (cascade)
  token_hash char(64) UNIQUE            -- SHA-256 of raw token; raw token returned once only
  permission share_permission pgEnum('view','download'), expires_at timestamptz NOT NULL, revoked_at timestamptz nullable
  access_count integer default 0 NOT NULL, created_at timestamptz
  INDEX(file_id, created_at), INDEX(created_by)
```

---

## 5. Authentication & Authorization Flow

- **AuthN:** Better Auth issues DB-backed HttpOnly cookies and resolves sessions via `authenticate` (`auth.api.getSession`). Google OAuth redirects through `/api/auth/callback/google` back to `CLIENT_URL`.
- **AuthZ (`services/access.service.js`, implemented):** Single entry point `getFileAccess(userId, fileId)` / `getAuthorizedFile(userId, fileId)`:
  - owner → `'owner'`
  - else active share (`revoked_at IS NULL AND (expires_at IS NULL OR expires_at > now())`) → its permission (`'view'` or `'download'`)
  - else `null` → respond `404` (audits `ACCESS_DENIED` when the file exists)
- **Admin:** `authenticateAdmin` guards `/api/admin/*` (`403` for non-admin); user management runs through Better Auth admin plugin endpoints.

---

## 6. Upload, Download & Preview Pipeline

- **Upload (`POST /api/files`, implemented):** `authenticate` → `createUploadLimiter()` → `uploadSingleFile` (Multer `memoryStorage`, 10 MB / 1 file) → `validateUploadedFile` (extension allowlist, magic-byte / UTF-8 check, filename sanitize) → plaintext `sha256` → `encryptFile` → `storageService.putObject` (`<ownerId>/<fileId>.enc`, `application/octet-stream`) → DB insert (deletes storage object on failure) → audit `FILE_UPLOAD` / `FILE_UPLOAD_REJECTED` → return sanitized metadata (never keys/IVs/`storagePath`).
- **Download (`GET /api/files/:id/download`, implemented):** `authenticate` → `validateUuidParam` → `accessService.getAuthorizedFile` (owner or `download`) → `fileContentService.fetchAndVerifyFile` (`getObject` → `decryptFile` GCM tag check → `verifySha256` `timingSafeEqual`) → integrity failure returns `500 { error: "File integrity verification failed" }` + audits `INTEGRITY_FAILURE`; success sends `Content-Type`, RFC 6266/5987 `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store`, `Content-Length` + audits `FILE_DOWNLOAD`.
- **On-Demand Verify (`POST /api/files/:id/verify`, implemented):** Owner-only; runs `fetchAndVerifyFile`, returns `200 { verified: true, sha256 }` on success or `500 { error: "File integrity verification failed" }` + audits `INTEGRITY_FAILURE` on tampering.
- **Delete (`DELETE /api/files/:id`, implemented):** Owner-only; deletes storage object first (`deleteObject`) to prevent unreachable orphans, then deletes the `files` DB row, audits `FILE_DELETE`, and returns `204`.
- **Preview (`GET /api/files/:id/preview`, implemented):** Owner or any active share (`view` or `download`); enforces a 10-type `PREVIEWABLE_MIME_TYPES` allowlist (images, PDF, `text/plain`, `text/csv`, `.docx`, `.xlsx`, `.pptx` for client-side rendering via `@files-preview-app/preview-file`; legacy `.doc`/`.xls`/`.ppt` and active web formats return `415`); runs `fetchAndVerifyFile`, audits `FILE_PREVIEW` (or `INTEGRITY_FAILURE`), and sends `Content-Disposition: inline`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store`, and `Content-Security-Policy: default-src 'none'; sandbox` (`charset=utf-8` for text/CSV).

---

## 7. Encryption & Key Management (`services/crypto.service.js`)

- **Master key (KEK):** 32 random bytes, base64 in `FILE_ENCRYPTION_KEY`, validated at startup in `config/env.js`.
- **Per-file key (DEK):** Fresh 32 random bytes per upload; file encrypted with DEK, 12-byte random IV, and 16-byte GCM auth tag.
- **Key wrapping:** DEK encrypted with KEK via AES-256-GCM (separate IV/tag), stored alongside file metadata. DEK buffer is zeroed in `finally` blocks after use.
- **Known limitations:** Losing `FILE_ENCRYPTION_KEY` makes all stored files unrecoverable; env-stored KEK is not an HSM/KMS (out of scope); `"view"` is an access-level check (not DRM); uploads are buffered in memory up to 10 MB; rate-limiter counters are single-process in-memory; no email verification or password complexity policy beyond Better Auth's 8–128 char bounds.

---

## 8. Sharing, Links, Revocation & Audit Logging

- **User shares (Phase 4, implemented):** Case-insensitive recipient lookup by email, identical `200` generic response whether or not the email exists (anti-enumeration), self-sharing blocked (`400`), upsert on `(file_id, shared_with_user_id)` clearing `revoked_at` to reactivate revoked shares, owner-only `GET/POST /api/files/:id/shares` and `PATCH/DELETE /api/shares/:id`.
- **Expiring links (Phase 5, implemented):** `generateShareToken()` (`randomBytes(32).toString("base64url")`); store only `hashToken(token)` (SHA-256); presets `1h`, `24h`, `7d` (capped at 7 days); owner-only `GET/POST /api/files/:id/links` and `DELETE /api/links/:id`; public `GET /api/public/links/:token`, `/download`, and `/preview` guarded by `createPublicLinkLimiter()` (`30 req / 15 min / IP`) with atomic `access_count` increment and `LINK_CREATE` / `LINK_ACCESS` / `LINK_REVOKE` auditing.
- **Revocation:** Soft-delete via `revoked_at` so audit history persists while access stops immediately.
- **Supabase Storage:** Private bucket (`SUPABASE_STORAGE_BUCKET`, default `secure-files`), no public access or anon RLS policies, no signed URLs to the browser (objects are ciphertext). All calls isolated in `services/storage.service.js`.
- **Audit logging:** Append-only `audit_logs` via `logEvent(req, action, options)`. Redacts sensitive keys and binary data via `sanitizeDetails`; captures actor, `req.ip`, and truncated `user-agent`; never throws.

---

## 9. Middleware Order (`app.js`)

1. Helmet and credentialed CORS run before the public `GET /health` liveness check.
2. The auth limiter and `forwardTrustedClientIp` precede Better Auth on `/api/auth/{*any}`. Better Auth reads the raw body and verifies origins itself.
3. App requests under `/api` pass through `createApiLimiter()`, `Cache-Control: no-store` and the write-origin check. Browser writes must come from an allowed frontend or the API origin. Writes with cookies and no origin receive `403`.
4. `express.json({ limit: "100kb" })` precedes the file, share, link, audit and admin routers. Public links have their own additional limiter. `notFound` and `errorHandler` run last.

### Render and Vercel configuration

Use `backend` as the Render web service root. Build with `npm ci` and start with `npm start` on Node 24. The listener binds to `0.0.0.0` on Render's `PORT` (local default `3000`). Set the health check path to `/health`. Keep migrations separate from startup.

- Copy the variable names from [`.env.example`](../.env.example) into Render. Set `NODE_ENV=production`, `BETTER_AUTH_URL` to the API origin and `CLIENT_URL` to the exact frontend origin. Set Vercel's `VITE_API_URL` to the same API origin without `/api`.
- Keep `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` on the backend. Register `<BETTER_AUTH_URL>/api/auth/callback/google` with Google.
- Use the existing `DATABASE_URL` with certificate verification. The [Supabase session pooler](https://supabase.com/docs/guides/database/connecting-to-postgres) supports IPv4. Mount the provider CA as a [Render secret file](https://render.com/docs/configure-environment-variables) and set `DATABASE_CA_FILE` to `/etc/secrets/<filename>`.
- Use the existing `SUPABASE_URL`, `SUPABASE_SECRET_KEY` and private `SUPABASE_STORAGE_BUCKET`. Preserve the original `FILE_ENCRYPTION_KEY` exactly. Replacing it would prevent decryption of stored files.

### Production HTTPS Notes

CORS and Better Auth use the same frontend allowlist. Only development adds `http://localhost:5173` automatically. Distinct production origins use `SameSite=None` for cross-site requests. Other environments and same-origin deployments use `Lax`. Test login, refresh and logout in a browser with third-party cookies blocked. If sessions fail, use a same-origin proxy or shared parent domain as described in [Better Auth's cookie guide](https://better-auth.com/docs/concepts/cookies).

- When `NODE_ENV=production`, `config/env.js` requires `https://` for `BETTER_AUTH_URL`, `CLIENT_URL`, and `SUPABASE_URL`, and Better Auth marks session cookies `Secure` when `BETTER_AUTH_URL` uses `https://` or `NODE_ENV=production`.
- Set `DATABASE_CA_FILE` to a provider-issued PEM CA when PostgreSQL uses a private certificate authority. The backend uses it for the database connection and verifies the server certificate and hostname.
- When deploying behind a TLS-terminating reverse proxy, set `TRUST_PROXY=1` (or the exact numeric proxy hop count; default `0`) so `req.ip` reflects the client address for rate limiters, `forwardTrustedClientIp`, and `audit_logs`. Boolean `true` is rejected by `config/env.js` to prevent `X-Forwarded-For` spoofing.

See [API_SPECIFICATION.md](./API_SPECIFICATION.md) for full request/response contracts and rate limits.
