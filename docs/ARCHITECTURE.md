# The Lockbox — System Architecture Proposal

## Context

The Lockbox is a university InfoSec semester project (spec: `docs/REQUIREMENTS.md`, FR-01…FR-13 + §5 security requirements). Auth scaffolding, marketing pages, tooling/tests (Phase T), the security baseline (Phase 0), audit logging foundation (Phase 1), and encrypted backend file upload/storage (`files` table, `crypto.service.js`, `storage.service.js`, validation, `POST /api/files`) are in place. File listing/download/delete, sharing, links, admin/activity views, and frontend file UI remain planned. This document tracks what exists vs. what's required, flags gaps/security issues, and defines the architecture for the remaining work.

---

## 1. Current State (existing vs. planned)

| Area                                                                        | Status                                                                                                                                                                       | Where                                                                                                                                                         |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Email/password register + login (FR-01)                                     | **Exists** (Better Auth, scrypt password hashing by default)                                                                                                                 | `backend/auth.js`, `client/src/pages/Login.jsx`, `Signup.jsx`                                                                                                 |
| Google OAuth (FR-01)                                                        | **Exists**                                                                                                                                                                   | `backend/auth.js` `socialProviders.google`, `client/src/components/GoogleLoginButton.jsx`                                                                     |
| Sessions / logout (FR-02)                                                   | **Exists** (DB-backed cookie sessions)                                                                                                                                       | `session` table, `SignoutButton.jsx`, `AuthContext.jsx`                                                                                                       |
| Admin role / RBAC (FR-13)                                                   | **Partial** — `admin()` plugin enabled, `authenticateAdmin` middleware, client `AdminRoute`; Admin page is a placeholder                                                     | `backend/middleware/authMiddleware.js`, `client/src/routes/AdminRoute.jsx`                                                                                    |
| Profile management (FR-03)                                                  | **Not built** (Better Auth `updateUser` endpoint available but unused)                                                                                                       | —                                                                                                                                                             |
| App API routes                                                              | **Partial** — `POST /api/files` mounted; download/list/delete/share/link/audit routes pending                                                                                | `backend/app.js`, `backend/routes/files.routes.js`, `backend/controllers/files.controller.js`                                                                 |
| Supabase Storage (FR-05)                                                    | **Exists (backend)** — private `secure-files` bucket (`SUPABASE_STORAGE_BUCKET`), accessed exclusively via `storage.service.js`                                              | `backend/config/supabase.js`, `backend/services/storage.service.js`                                                                                           |
| Axios API client                                                            | **Exists, unused** (`baseURL /api`, `withCredentials`)                                                                                                                       | `client/lib/axios.js`                                                                                                                                         |
| Security baseline (§5.6)                                                    | **Exists** — `helmet`, `express-rate-limit` (auth, `/api`, uploads), Better Auth `rateLimit` + `forwardTrustedClientIp`, central `errorHandler` + `notFound`, env validation | `backend/config/env.js`, `backend/middleware/`, `client/lib/env.js`                                                                                           |
| Formatting & automated tests                                                | **Exists** — Oxfmt (root), `node:test` + Supertest (`backend/tests/`), Vitest + React Testing Library                                                                        | `package.json`, `backend/tests/`, `client/src/**/*.test.jsx`, `client/lib/*.test.js`                                                                          |
| Audit logging (FR-12)                                                       | **Partial** — `audit_logs` table + `audit_action` enum + `logEvent` service + Better Auth `hooks.before`/`hooks.after` done; API/UI views pending (Phase 6)                  | `backend/db/schema.js`, `backend/services/audit.service.js`, `backend/services/authAudit.hooks.js`                                                            |
| File upload, validation & encryption (FR-04, FR-05, FR-11 hash)             | **Backend done** — `POST /api/files` (10 MB limit, 13 allowed types, magic-byte/UTF-8 check, SHA-256, AES-256-GCM envelope encryption, orphan cleanup); frontend UI pending  | `backend/middleware/upload.js`, `backend/services/fileValidation.service.js`, `backend/services/crypto.service.js`, `backend/controllers/files.controller.js` |
| File management, sharing, links, revocation, integrity verify (FR-06–FR-11) | **Not started**                                                                                                                                                              | —                                                                                                                                                             |
| DB schema                                                                   | Better Auth tables (`user`, `session`, `account`, `verification`), `audit_logs`, and encryption-ready `files`                                                                | `backend/db/schema.js`, `backend/drizzle/0000–0004`                                                                                                           |

## 2. Gaps and Security Concerns Found in Existing Code

**Bugs (fixed in Phase 0)**

1. ~~`Signup.jsx` and `GoogleLoginButton.jsx` redirect to `/dashboard`~~ — **Fixed in Phase 0**: both now redirect to `/home`.
2. ~~`Login.jsx` never navigates on success~~ — **Fixed in Phase 0**: navigates declaratively to validated `from` path (default `/home`) once `useAuth()` reports a user.
3. ~~`backend/config/supabase.js` reads `process.env` without importing `dotenv/config`~~ — **Fixed in Phase 0**: `backend/config/env.js` loads `dotenv/config`, validates all required env vars at startup, and is imported by `app.js` and `supabase.js`.

**Security gaps**

4. ~~No rate limiting configured.~~ **Fixed in Phase 0** for auth and general API routes (`rateLimit: { enabled: true }` in Better Auth, `forwardTrustedClientIp`, and `express-rate-limit` on auth and `/api` paths); dedicated upload and public-link limiters remain to be added in Phases 2 and 5 (§5.6).
5. ~~No security headers~~ — **Fixed in Phase 0**: `helmet` is mounted in `app.js` (upload/preview CSP refinements remain for Phases 2 and 4).
6. ~~No central error handler~~ — **Fixed in Phase 0**: `middleware/errorHandler.js` and `notFound` return generic error responses while logging 5xx details server-side.
7. ~~Origins/URLs hardcoded in 4 places~~ — **Fixed in Phase 0**: moved to validated env (`CLIENT_URL`, `BETTER_AUTH_URL`, `VITE_API_URL`).
8. **Open (accepted for scope):** No email verification / password policy beyond default min 8 chars. Acceptable for scope; consider `maxPasswordLength` and documenting it.
9. **Ongoing design rule:** Client route guards (`ProtectedRoute`, `AdminRoute`) are UX only — every file/admin rule must be enforced server-side (§5.2) on all new endpoints.
10. **Handled via config:** `user.role` is nullable; rely on admin plugin `defaultRole: "user"` and treat null as non-admin (`authenticateAdmin` already checks `=== "admin"`).

**Hygiene**

11. ~~`express-session` dependency is unused~~ — **Fixed in Phase 0**: removed.
12. **Open (deferred to Phase 7):** Client has both `react-router` (v8) and `react-router-dom` (v7); code imports only `react-router-dom`. Remove the duplicate.

## 3. Proposed Backend Structure

Keep the existing flat Express layout; add thin layers so security logic lives in one place:

```
backend/
  app.js                   # app setup: helmet, cors, rate limits, auth handler, json, routers, errorHandler
  index.js                 # imports app, calls listen()
  auth.js                  # Better Auth (+ rateLimit, admin plugin, audit hooks.before/after)
  config/  env.js (done: validate required env at startup), supabase.js
  db/      index.js, schema.js (user/session/account/verification + audit_logs + files done; share tables planned)
  middleware/
    authMiddleware.js      # existing authenticate / authenticateAdmin (reuse)
    upload.js              # done (Phase 2): multer memoryStorage + 10 MB / 1 file limits + audit on MulterError
    rateLimit.js           # done (auth + /api + upload limiters); public-link limiter planned
    errorHandler.js        # done: generic messages, log details server-side (+ notFound)
  services/
    crypto.service.js      # done (Phase 2): AES-256-GCM encrypt/decrypt, key wrap, SHA-256, hashToken
    storage.service.js     # done (Phase 2): Supabase putObject/getObject/deleteObject (only file touching Supabase)
    fileValidation.service.js # done (Phase 2): filename sanitize, 13-type extension + magic-byte/UTF-8 check
    access.service.js      # planned (Phase 3–4): getFileAccess(userId, fileId) → 'owner'|'download'|'view'|null
    audit.service.js       # done (Phase 1): logEvent(req, action, {...}) + sanitizeDetails
    authAudit.hooks.js     # done (Phase 1): Better Auth before/after audit hooks for auth events
  controllers/  files.controller.js (upload done; list/download/delete/verify planned), shares, links, audit, admin
  routes/       files.routes.js (POST / done), shares.routes.js, links.routes.js, audit.routes.js, admin.routes.js
```

**Approved dependencies (per `AGENTS.md`):** `helmet`, `express-rate-limit`, `multer`, and `file-type` are **installed**. Crypto uses Node's built-in `node:crypto` — no library.

## 4. API Design

All under `/api`, JSON, cookie session auth. Unauthorized access to a file returns **404** (not 403) to avoid revealing existence.

| Method & path                           | Auth                   | Purpose (FR)                                                                                                                      |
| --------------------------------------- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `/api/auth/*`                           | —                      | Better Auth: sign-up/in/out, Google, `update-user` (FR-01/02/03), admin plugin `admin/list-users`, `ban-user`, `set-role` (FR-13) |
| `POST /api/files`                       | user                   | Upload (FR-04/05/11)                                                                                                              |
| `GET /api/files`                        | user                   | List own files (FR-06)                                                                                                            |
| `GET /api/files/shared-with-me`         | user                   | Files shared to me (FR-07)                                                                                                        |
| `GET /api/files/:id`                    | owner/share            | Metadata incl. SHA-256                                                                                                            |
| `GET /api/files/:id/download`           | owner/`download` share | Decrypt + verify + stream (FR-06/11)                                                                                              |
| `GET /api/files/:id/preview`            | owner/any share        | Inline view for safe types (FR-08 "view")                                                                                         |
| `POST /api/files/:id/verify`            | owner                  | On-demand integrity check (FR-11)                                                                                                 |
| `DELETE /api/files/:id`                 | owner                  | Delete object + row (FR-06)                                                                                                       |
| `GET/POST /api/files/:id/shares`        | owner                  | List / grant share by recipient email + permission + optional expiry (FR-07/08)                                                   |
| `PATCH /api/shares/:id`                 | owner                  | Change permission/expiry (FR-08)                                                                                                  |
| `DELETE /api/shares/:id`                | owner                  | Revoke (sets `revokedAt`) (FR-10)                                                                                                 |
| `GET/POST /api/files/:id/links`         | owner                  | List / create expiring link (FR-09)                                                                                               |
| `DELETE /api/links/:id`                 | owner                  | Disable link (FR-10)                                                                                                              |
| `GET /api/public/links/:token`          | none, rate-limited     | Link metadata                                                                                                                     |
| `GET /api/public/links/:token/download` | none, rate-limited     | Download via link                                                                                                                 |
| `GET /api/audit-logs`                   | user                   | My activity (role §3.1)                                                                                                           |
| `GET /api/admin/audit-logs`             | admin                  | All activity, filters (FR-12/13)                                                                                                  |

## 5. Database Entities (Drizzle, add to `backend/db/schema.js`)

Existing: `user`, `session`, `account`, `verification` (unchanged).

```
files  (implemented in backend/db/schema.js, migration 0004)
  id uuid PK, owner_id → user.id (cascade)
  original_name text, mime_type text, size_bytes integer
  storage_path text UNIQUE          -- "<ownerId>/<fileId>.enc" (opaque UUIDs), never the user's filename
  sha256 char(64)                   -- hash of plaintext
  is_encrypted boolean default false
  iv text nullable, auth_tag text nullable            -- file AES-GCM params (base64)
  encrypted_key text nullable, key_iv text nullable, key_auth_tag text nullable   -- wrapped per-file key
  created_at timestamptz, updated_at timestamptz
  INDEX(owner_id, created_at)

file_shares
  id uuid PK, file_id → files (cascade), shared_with_user_id → user (cascade), shared_by_user_id → user
  permission enum('view','download'), expires_at nullable, revoked_at nullable, created_at
  UNIQUE(file_id, shared_with_user_id)

share_links
  id uuid PK, file_id → files (cascade), created_by → user
  token_hash char(64) UNIQUE        -- SHA-256 of the token; raw token shown once only
  permission enum('view','download'), expires_at NOT NULL, revoked_at nullable,
  access_count integer default 0, created_at

audit_logs  (implemented in backend/db/schema.js, migration 0003)
  id uuid PK, actor_user_id → user (SET NULL), action pgEnum, resource_type text, resource_id text (no FK — survives deletes)
  success boolean, ip_address text, user_agent text, details jsonb, created_at timestamptz
  INDEX(actor_user_id, created_at), INDEX(created_at), INDEX(action)
```

Relationships: user 1–N files; file 1–N file_shares (N–1 recipient user); file 1–N share_links; user 1–N audit_logs. Migrations via existing `npm run generate` / `npm run migrate`.

## 6. Authentication & Authorization Flow

- **AuthN (existing, keep):** Better Auth sets an HttpOnly session cookie; client calls via `authClient` / `api` (`withCredentials`); backend resolves it with `authenticate` (`auth.api.getSession`). Google OAuth redirects through `/api/auth/callback/google` back to the client.
- **AuthZ (new):** one function, `access.service.getFileAccess(userId, fileId)`:
  - owner → `'owner'`
  - else an active share (`revoked_at IS NULL AND (expires_at IS NULL OR expires_at > now())`) → its permission
  - else `null` → 404
    Every file controller calls this; nothing trusts client-supplied ownership. Owner-only actions (delete, share, link) require `'owner'`.
- **Admin:** `authenticateAdmin` for `/api/admin/*`; user management via Better Auth admin endpoints (already enabled, checks role server-side).
- Better Auth `rateLimit` enabled with stricter rules for `/sign-in/*` and `/sign-up/*`.

## 7. Secure Upload / Download Pipeline

**Upload** `POST /api/files`: `authenticate` → `uploadLimiter` → multer memory storage (`limits: { fileSize: 10 MB, files: 1 }`) →

1. Validate: non-empty; extension in allowlist (e.g. pdf, png, jpg, txt, docx, xlsx, zip); detected magic-byte type (`file-type`) matches allowlist and extension; sanitize name (basename, strip control chars/path separators, ≤255 chars).
2. `sha256 = SHA-256(plaintext)`.
3. Encrypt (§8), producing ciphertext + params.
4. `fileId = randomUUID()`; upload ciphertext to private bucket at `<ownerId>/<fileId>.enc`, `contentType: application/octet-stream`.
5. Insert `files` row; if insert fails, delete the uploaded object (no orphans — reliability NFR).
6. Audit `FILE_UPLOAD`. Return metadata (never keys/IVs).

**Download**: `authenticate` → `getFileAccess` (needs owner/`download`) → fetch ciphertext → unwrap key → AES-GCM decrypt (tag failure = tampering) → recompute SHA-256 and compare to stored → on mismatch return 500 generic "integrity check failed" + audit `INTEGRITY_FAILURE` → else send with `Content-Disposition: attachment; filename*=UTF-8''…`, stored `Content-Type`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store`. Audit `FILE_DOWNLOAD`.

**Preview** (view permission): same pipeline, `inline` disposition only for image/PDF/plain-text types, plus a restrictive CSP (`sandbox`). Note in report: "view-only" cannot technically stop a user saving what they can see — it is an access-level distinction, not DRM.

Files are buffered in memory; fine at a 10 MB cap. Streaming is unnecessary complexity for this scope.

## 8. Encryption & Key Management (AES-256-GCM, envelope encryption)

- **Master key (KEK):** 32 random bytes, base64 in `FILE_ENCRYPTION_KEY` env var; validated at startup (`config/env.js`); never sent to client or logged. Generate with `node -e "console.log(crypto.randomBytes(32).toString('base64'))"`.
- **Per-file key (DEK):** fresh 32 random bytes per upload. File encrypted with DEK, random 12-byte IV, 16-byte auth tag.
- **Key wrapping:** DEK encrypted with KEK via AES-256-GCM (own IV/tag), stored in `files.encrypted_key/key_iv/key_auth_tag`.
- Why envelope instead of one key: limits damage of a single-key/IV mistake, models real KMS practice, enables key rotation (re-wrap DEKs only) — ~20 extra lines.
- `crypto.service.js` exports: `encryptFile(buf)`, `decryptFile(cipherBuf, meta)`, `sha256(buf)`, `hashToken(token)`. Uses `node:crypto` (`createCipheriv('aes-256-gcm')`, `randomBytes`, `timingSafeEqual` for hash compares).
- Server-side encryption is the correct fit: §5.3 forbids exposing keys to the frontend.
- Known limitation (document it): losing `FILE_ENCRYPTION_KEY` makes all files unrecoverable; KEK in env is not an HSM/KMS (explicitly out of scope per §7).

## 9. Sharing, Permissions, Links, Revocation

- **User shares:** owner enters recipient email → lookup in `user`; respond with the same generic message whether or not the email exists (limit account enumeration). Cannot share with self. Upsert on `(file_id, shared_with_user_id)`.
- **Permissions:** `view` (metadata + preview) ⊂ `download`. Owner can PATCH permission/expiry.
- **Expiring links:** `token = randomBytes(32).toString('base64url')`; store only `SHA-256(token)`; return the full URL once. Expiry required, chosen from presets (1 h, 24 h, 7 d) capped at 7 days. Public endpoints hash the incoming token, look it up, check `revoked_at`/`expires_at`, then run the same decrypt+verify pipeline. Anonymous by default (that is what makes it a "link"), protected by token entropy + rate limit.
- **Revocation:** set `revoked_at` (soft) so history remains auditable; access checks filter it out immediately. Deleting a file cascades shares/links.

## 10. Supabase Storage Integration

- Supabase is used **only** for object storage; Postgres access stays in Drizzle. All Supabase calls isolated in `storage.service.js` (`putObject`, `getObject`, `deleteObject`).
- Create a **private** bucket (e.g. `lockbox-files`) with no public access and no anon RLS policies on `storage.objects`. Only the backend's `SUPABASE_SECRET_KEY` (service role) can read/write; the key never reaches the client.
- No signed URLs to the browser: objects are ciphertext, so downloads must pass through the backend to decrypt and enforce permissions anyway.
- Object names are opaque UUIDs — no user filenames or PII in storage.
- If `DATABASE_URL` is Supabase Postgres: the backend connects as a privileged role, so RLS doesn't protect app tables — backend authZ (§6) is the control.

## 11. File Integrity Verification

Two complementary layers (good report material):

1. **AES-GCM auth tag** — detects any modification of the stored ciphertext; decryption fails.
2. **SHA-256 of plaintext** stored at upload — re-checked on every download and via `POST /api/files/:id/verify`; also shown in the UI so users can compare locally (`sha256sum`). Compare with `crypto.timingSafeEqual`.
   Failures → generic error to user, `INTEGRITY_FAILURE` audit event with details.

## 12. Audit Logging

- `audit.service.logEvent(req, action, { resourceType, resourceId, success, details, actorUserId })` is implemented (`backend/services/audit.service.js`); it captures actor, `req.ip`, user agent, timestamp, and redacts sensitive `details` keys and binary data via `sanitizeDetails`. Logging failures are caught and printed — never break the user request.
- **Actions:** `AUTH_SIGN_IN`, `AUTH_SIGN_IN_FAILED`, `AUTH_SIGN_OUT`, `AUTH_SIGN_UP`, `FILE_UPLOAD`, `FILE_UPLOAD_REJECTED`, `FILE_DOWNLOAD`, `FILE_PREVIEW`, `FILE_DELETE`, `SHARE_CREATE`, `SHARE_UPDATE`, `SHARE_REVOKE`, `LINK_CREATE`, `LINK_ACCESS`, `LINK_REVOKE`, `INTEGRITY_FAILURE`, `ACCESS_DENIED`, `ADMIN_ROLE_CHANGE`, `ADMIN_BAN_USER`.
- Auth events via Better Auth `hooks.before` + `hooks.after` (`backend/services/authAudit.hooks.js`, wired into `backend/auth.js`) are implemented for `AUTH_SIGN_UP`, `AUTH_SIGN_IN` (email and `/callback/:id` OAuth), `AUTH_SIGN_IN_FAILED`, and `AUTH_SIGN_OUT`; admin action hooks and `/api/audit-logs` / `/api/admin/audit-logs` views remain pending (Phase 6).
- Never log passwords, tokens, keys, or file contents. Append-only: no update/delete endpoints.
- Users see their own events; admins see all with filters (user, action, date) and pagination.

## 13. Cross-cutting Middleware (in `app.js` order)

`helmet()` → `cors({ origin: env.CLIENT_URL, credentials: true })` → auth rate limiter on `AUTH_RATE_LIMITED_PATHS` → `forwardTrustedClientIp` on `/api/auth` → Better Auth handler (must stay before `express.json()`) → `/api` rate limiter → `express.json({ limit: "100kb" })` → routers → `notFound` → `errorHandler`. Validate IDs as UUIDs and body fields (permission enum, expiry preset, email format) in controllers with small hand-written checks — no validation library needed. Deployment: host behind HTTPS (platform TLS); Better Auth marks cookies `Secure` when `BETTER_AUTH_URL` is https.

## 14. Frontend Additions (brief)

`Home` becomes the file dashboard (upload form, my files, shared-with-me), file detail/share modal (shares + links + revoke), `Profile` page (Better Auth `updateUser`), public `/s/:token` link page, `Admin` with users (admin plugin client methods) and audit log table, `Activity` page. All data calls go through `client/lib/axios.js`.

## 15. Suggested Implementation Order

1. Fix existing bugs (§2 items 1–3), env-driven URLs, helmet, error handler, Better Auth rate limit.
2. Schema: `files`, `audit_logs` + `audit.service`.
3. `crypto.service` + `storage.service` + upload/list/download/delete + integrity verify.
4. `file_shares` + `access.service` + share endpoints/UI.
5. `share_links` + public endpoints/UI.
6. Admin + audit views, profile page.

## Verification

- `cd backend && npm run generate && npm run migrate`; `npm run dev`; `cd client && npm run dev && npm run lint`.
- Manual/`curl` checks per feature:
  - Upload a valid PDF → row in `files`, object in bucket is unreadable ciphertext (download it from Supabase dashboard and confirm it isn't a PDF).
  - Oversized file, renamed `.exe`→`.pdf` → rejected + `FILE_UPLOAD_REJECTED` logged.
  - Download → `sha256sum` matches the hash shown in UI.
  - Tamper test: overwrite the object in Supabase (or flip a byte in `sha256`) → download fails with integrity error + `INTEGRITY_FAILURE` event.
  - User B accessing User A's file id → 404; after share (view) → preview ok, download 404; after revoke → 404.
  - Link: works before expiry, fails after expiry or revoke; DB holds only the token hash.
  - Non-admin calling `/api/admin/audit-logs` → 403; repeated failed logins → 429.
- Automated tests: `cd backend && npm test` (`node:test` + Supertest, mocked auth/DB/storage) and `cd client && npm test` (Vitest + React Testing Library + jsdom); root formatting check via `npm run format:check`.
