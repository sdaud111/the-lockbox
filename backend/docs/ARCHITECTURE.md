# The Lockbox — Backend Architecture

## Context

This document defines the backend architecture (`backend/`) for **The Lockbox**, aligned with [REQUIREMENTS.md](./REQUIREMENTS.md) and [API_SPECIFICATION.md](./API_SPECIFICATION.md). Tooling (Phase T), the security baseline (Phase 0), audit logging foundation (Phase 1), and encrypted file upload/storage (Phase 2 backend) are implemented. File management, sharing, expiring links, and audit/admin endpoints remain planned.

---

## 1. Current Backend State

| Area                                                    | Status          | Where                                                                                                         |
| ------------------------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------- |
| Email/password + Google OAuth (FR-01)                   | **Implemented** | `auth.js` (Better Auth, scrypt default, `socialProviders.google`)                                             |
| Cookie sessions / logout (FR-02)                        | **Implemented** | `session` table, Better Auth handler at `/api/auth/{*any}`                                                    |
| Profile endpoints (FR-03)                               | **Available**   | Better Auth `update-user` / `change-password` endpoints (unused by client UI until Phase 6)                   |
| Admin RBAC plugin & middleware (FR-13)                  | **Partial**     | `auth.js` `admin()` plugin, `middleware/authMiddleware.js` (`authenticateAdmin`); audit API pending           |
| Security baseline (§5.6)                                | **Implemented** | `config/env.js`, `helmet`, `middleware/rateLimit.js`, `forwardTrustedClientIp`, `errorHandler`                |
| Audit logging (FR-12)                                   | **Implemented** | `db/schema.js` (`audit_logs`), `services/audit.service.js`, `services/authAudit.hooks.js`                     |
| Supabase Storage (FR-05)                                | **Implemented** | Private `secure-files` bucket via `config/supabase.js` and `services/storage.service.js`                      |
| File upload, validation & encryption (FR-04/05/11 hash) | **Implemented** | `middleware/upload.js`, `services/fileValidation.service.js`, `services/crypto.service.js`, `POST /api/files` |
| File list / download / delete / verify (FR-06/11)       | **Not started** | Phase 3                                                                                                       |
| User sharing & preview (FR-07/08/10)                    | **Not started** | Phase 4                                                                                                       |
| Expiring share links (FR-09/10)                         | **Not started** | Phase 5                                                                                                       |
| Audit log read endpoints & admin hooks (FR-12/13)       | **Not started** | Phase 6                                                                                                       |
| DB schema                                               | **Partial**     | `user`, `session`, `account`, `verification`, `audit_logs`, `files` (migrations `0000`–`0004`)                |

---

## 2. Resolved & Open Security Notes

- **Resolved (Phase 0):** Fail-fast `config/env.js` loading `dotenv/config` before app setup; env-driven `CLIENT_URL` and `BETTER_AUTH_URL`; `helmet` headers; auth and `/api` rate limiters; Better Auth `rateLimit: { enabled: true }` + `forwardTrustedClientIp`; central `errorHandler` + `notFound`; unused `express-session` removed.
- **Resolved (Phase 2):** Dedicated upload rate limiter (`createUploadLimiter`), Multer 10 MB cap, magic-byte/UTF-8 validation, AES-256-GCM envelope encryption, and orphan storage cleanup.
- **Open (accepted for scope):** No email verification or password complexity policy beyond Better Auth's default 8-char minimum (consider documenting `maxPasswordLength`).
- **Open (Phase 4–5):** Preview sandbox CSP header and strict public-link rate limiter.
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
    schema.js                 # user, session, account, verification, audit_logs, files (share tables planned)
  drizzle/                    # Generated SQL migrations (0000–0004); never hand-edit
  middleware/
    authMiddleware.js         # authenticate / authenticateAdmin (done)
    errorHandler.js           # notFound + central errorHandler (done)
    rateLimit.js              # auth, /api, upload limiters + forwardTrustedClientIp (done); public-link limiter planned
    upload.js                 # multer memoryStorage, 10 MB / 1 file + MulterError audit (done)
  services/
    audit.service.js          # logEvent + sanitizeDetails (done)
    authAudit.hooks.js        # Better Auth before/after audit hooks (done)
    crypto.service.js         # AES-256-GCM envelope encrypt/decrypt, sha256, verifySha256, hashToken (done)
    fileValidation.service.js # sanitizeFilename, 13 MIME types / 14 extensions, magic-byte & UTF-8 checks (done)
    storage.service.js        # putObject, getObject, deleteObject (done — sole Supabase caller)
    access.service.js         # planned (Phases 3–4): getFileAccess(userId, fileId) → 'owner'|'download'|'view'|null
  controllers/
    files.controller.js       # uploadFile done; list/get/download/preview/verify/delete planned
    shares.controller.js      # planned (Phase 4)
    links.controller.js       # planned (Phase 5)
    audit.controller.js       # planned (Phase 6)
  routes/
    files.routes.js           # POST / done; remaining routes planned
    shares.routes.js          # planned (Phase 4)
    links.routes.js           # planned (Phase 5)
    audit.routes.js           # planned (Phase 6)
    admin.routes.js           # planned (Phase 6)
  tests/                      # node:test + Supertest suite with setup.js dummy env preload
```

Approved dependencies installed: `helmet`, `express-rate-limit`, `multer`, `file-type`. Cryptography uses Node's built-in `node:crypto`.

---

## 4. Database Entities (`db/schema.js`)

Existing: `user`, `session`, `account`, `verification` (Better Auth tables), `audit_logs` (migration `0003`), `files` (migration `0004`).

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

file_shares (planned — Phase 4)
  id uuid PK, file_id → files.id (cascade), shared_with_user_id → user.id (cascade), shared_by_user_id → user.id
  permission enum('view','download'), expires_at nullable, revoked_at nullable, created_at
  UNIQUE(file_id, shared_with_user_id)

share_links (planned — Phase 5)
  id uuid PK, file_id → files.id (cascade), created_by → user.id
  token_hash char(64) UNIQUE            -- SHA-256 of raw token; raw token returned once only
  permission enum('view','download'), expires_at NOT NULL, revoked_at nullable
  access_count integer default 0, created_at
```

---

## 5. Authentication & Authorization Flow

- **AuthN:** Better Auth issues DB-backed HttpOnly cookies and resolves sessions via `authenticate` (`auth.api.getSession`). Google OAuth redirects through `/api/auth/callback/google` back to `CLIENT_URL`.
- **AuthZ (planned `services/access.service.js`):** Single entry point `getFileAccess(userId, fileId)`:
  - owner → `'owner'`
  - else active share (`revoked_at IS NULL AND (expires_at IS NULL OR expires_at > now())`) → its permission (`'view'` or `'download'`)
  - else `null` → respond `404`
- **Admin:** `authenticateAdmin` guards `/api/admin/*` (`403` for non-admin); user management runs through Better Auth admin plugin endpoints.

---

## 6. Upload, Download & Preview Pipeline

- **Upload (`POST /api/files`, implemented):** `authenticate` → `createUploadLimiter()` → `uploadSingleFile` (Multer `memoryStorage`, 10 MB / 1 file) → `validateUploadedFile` (extension allowlist, magic-byte / UTF-8 check, filename sanitize) → plaintext `sha256` → `encryptFile` → `storageService.putObject` (`<ownerId>/<fileId>.enc`, `application/octet-stream`) → DB insert (deletes storage object on failure) → audit `FILE_UPLOAD` / `FILE_UPLOAD_REJECTED` → return sanitized metadata (never keys/IVs/`storagePath`).
- **Download (planned Phase 3):** `authenticate` → `getFileAccess` (owner or `download`) → `getObject` → `decryptFile` (GCM auth tag check) → `verifySha256` (`timingSafeEqual`) → mismatch returns generic `500` + audits `INTEGRITY_FAILURE`; success sends `Content-Disposition: attachment; filename*=UTF-8''...`, stored `Content-Type`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store` + audits `FILE_DOWNLOAD`.
- **Preview (planned Phase 4):** Same decrypt + verify pipeline with `Content-Disposition: inline` for safe types (images, PDF, plain text) and a restrictive sandbox CSP header.

---

## 7. Encryption & Key Management (`services/crypto.service.js`)

- **Master key (KEK):** 32 random bytes, base64 in `FILE_ENCRYPTION_KEY`, validated at startup in `config/env.js`.
- **Per-file key (DEK):** Fresh 32 random bytes per upload; file encrypted with DEK, 12-byte random IV, and 16-byte GCM auth tag.
- **Key wrapping:** DEK encrypted with KEK via AES-256-GCM (separate IV/tag), stored alongside file metadata. DEK buffer is zeroed in `finally` blocks after use.
- **Known limitation:** Losing `FILE_ENCRYPTION_KEY` makes all stored files unrecoverable; env-stored KEK is not an HSM/KMS (out of scope).

---

## 8. Sharing, Links, Revocation & Audit Logging

- **User shares (Phase 4):** Lookup recipient by email, return generic message to limit account enumeration, block self-sharing, upsert on `(file_id, shared_with_user_id)`.
- **Expiring links (Phase 5):** `randomBytes(32).toString("base64url")`; store only `hashToken(token)` (SHA-256); presets `1h`, `24h`, `7d` (capped at 7 days); public routes strictly rate-limited.
- **Revocation:** Soft-delete via `revoked_at` so audit history persists while access stops immediately.
- **Supabase Storage:** Private bucket (`SUPABASE_STORAGE_BUCKET`, default `secure-files`), no public access or anon RLS policies, no signed URLs to the browser (objects are ciphertext). All calls isolated in `services/storage.service.js`.
- **Audit logging:** Append-only `audit_logs` via `logEvent(req, action, options)`. Redacts sensitive keys and binary data via `sanitizeDetails`; captures actor, `req.ip`, and truncated `user-agent`; never throws.

---

## 9. Middleware Order (`app.js`)

`helmet()` → `cors({ origin: CLIENT_URL, credentials: true })` → `createAuthLimiter()` on `AUTH_RATE_LIMITED_PATHS` → `forwardTrustedClientIp` on `/api/auth` → `toNodeHandler(auth)` on `/api/auth/{*any}` (must stay before `express.json()`) → `createApiLimiter()` on `/api` → `express.json({ limit: "100kb" })` → app routers → `notFound` → `errorHandler`.

See [API_SPECIFICATION.md](./API_SPECIFICATION.md) for full request/response contracts and rate limits.
