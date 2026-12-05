# The Lockbox – Implementation Plan

Phased plan derived from `docs/REQUIREMENTS.md` (FR-xx, §5.x) and `docs/ARCHITECTURE.md` (§ references below). Each phase should leave the app in a working, demonstrable state.

## Current Status

| Functionality                                                                                                                                 | Status                                                                                                                                                      |
| --------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Email/password registration and login (FR-01)                                                                                                 | ✅ Implemented (Better Auth, hashed passwords)                                                                                                              |
| Google OAuth (FR-01)                                                                                                                          | ✅ Implemented                                                                                                                                              |
| Sessions and logout (FR-02)                                                                                                                   | ✅ Implemented (DB-backed cookie sessions)                                                                                                                  |
| Admin role, `authenticate` / `authenticateAdmin` middleware, client `ProtectedRoute` / `AdminRoute` (FR-13)                                   | 🟡 Partial: no admin features yet, Admin page is a placeholder                                                                                              |
| Supabase client (`backend/config/supabase.js`), storage service (`backend/services/storage.service.js`), axios client (`client/lib/axios.js`) | 🟡 Backend Supabase storage active; frontend axios unused                                                                                                   |
| Profile management (FR-03)                                                                                                                    | ⬜ Pending                                                                                                                                                  |
| Upload, validation, encrypted storage (FR-04, FR-05)                                                                                          | 🟡 Backend upload, validation, AES-256-GCM envelope encryption, private Supabase storage & `files` table done (10 MB, 13 types); frontend upload UI pending |
| File list / download / delete (FR-06)                                                                                                         | ⬜ Pending                                                                                                                                                  |
| Sharing, permissions, links, revocation (FR-07 to FR-10)                                                                                      | ⬜ Pending                                                                                                                                                  |
| Integrity verification (FR-11)                                                                                                                | ⬜ Pending                                                                                                                                                  |
| Audit logging (FR-12)                                                                                                                         | ✅ Implemented (Phase 1: schema, audit service, Better Auth hooks; API/UI views in Phase 6)                                                                 |
| Rate limiting, security headers, error handling (§5.6)                                                                                        | ✅ Implemented (Phase 0)                                                                                                                                    |
| Approved deps `multer`, `helmet`, `express-rate-limit`, `file-type`                                                                           | ✅ All installed (`multer`, `file-type` added in Phase 2)                                                                                                   |
| Formatting (Oxfmt) and automated tests (Vitest, `node:test` + Supertest)                                                                      | ✅ Implemented (Phase T)                                                                                                                                    |

## Phase Dependencies

```
Phase T (tooling: formatting + test setup)  ✅ done
   └─> Phase 0 (fixes + security baseline)  ✅ done
   └─> Phase 1 (audit logging)  ✅ done
          └─> Phase 2 (encrypted upload + storage)
                 └─> Phase 3 (file management + integrity)
                        ├─> Phase 4 (user sharing) ─> Phase 5 (share links)
                        └─> Phase 6 (profile, admin, activity views)  [needs Phase 1 data; can run parallel to 4–5]
                                                    └─> Phase 7 (hardening + final verification)
```

---

## Phase T: Tooling – Formatting and Automated Testing ✅ Complete

**Why first:** every later phase must ship with tests and pass formatting checks, so the harness has to exist before feature work.

**Root:** `package.json` with `oxfmt` and `format` / `format:check` scripts; shared `.oxfmtrc.json` (80 columns, double quotes, semicolons, trailing commas; ignores `dist`, `coverage`, `backend/drizzle`, env files; lock files and `node_modules` are ignored by Oxfmt automatically). Existing files were intentionally not reformatted.

**Backend:** `supertest` dev dependency; `npm test` runs `node:test` with `tests/setup.js` preloaded (dummy env vars so tests never reach real Postgres, Google or Supabase). Express app moved to `app.js` (exported, no `listen`); `index.js` only starts the server. No behavior change.

**Frontend:** `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/dom`, `@testing-library/user-event`; `vitest.config.js` merges `vite.config.js`; `npm test` / `npm run test:watch`.

**Initial tests:** `authenticate` / `authenticateAdmin` (401, 403, success, cookie forwarding, fail-closed on lookup errors), CORS policy and Better Auth mounting; `ProtectedRoute`, `AdminRoute`, `AuthContext`, `SignoutButton`, `ThemeToggle`.

**Cleanup:** entire codebase formatted with `npm run format`; the six pre-existing ESLint errors fixed (unused variables in `Login.jsx` / `Signup.jsx`; `useAuth` and the context object moved from `AuthContext.jsx` to `context/useAuth.js`). No behavior changes.

**Verify:** `npm test` passes in `backend/` (12 tests) and `client/` (16 tests); `npm run lint` and `npm run format:check` are clean.

**Applies to every later phase:** each phase's "Verify" checks should be turned into automated tests where practical (backend endpoints via Supertest with `auth.api.getSession` and storage/DB access mocked; client components via React Testing Library). Before a phase is considered done: tests added/updated and passing, `client` lint clean for touched files, and changed files pass `npx oxfmt --check`.

---

## Phase 0: Bug Fixes and Security Baseline ✅ Complete

**Why first:** existing auth flows are broken and the backend lacks basic protections every later endpoint depends on.

**Backend**

- ✅ `config/env.js`: load `dotenv/config` and validate required env vars at startup (fail fast). Import it first in `app.js`; fixes the `supabase.js` env-loading order issue. Validates all required vars (Postgres URL scheme, secret ≥ 32 chars, http(s) origins, optional `PORT`; https required when `NODE_ENV=production`), reports all problems at once without echoing secrets; `auth.js`, `db/index.js`, `config/supabase.js`, `index.js` read from it. Tests: `tests/env.test.js`.
- ✅ Replace hardcoded origins with `CLIENT_URL` (CORS in `app.js`, `trustedOrigins` in `auth.js`); use `BETTER_AUTH_URL` as Better Auth `baseURL`. Read and validated (required, absolute http(s) URL, normalized to origin) in `config/env.js`; `backend/.env.example` added. Tests: `tests/env.test.js`, `tests/app.test.js`.
- ✅ Install `helmet`, `express-rate-limit`. Middleware order: `helmet` → `cors` → auth limiter (`middleware/rateLimit.js`: 20 req / 15 min / IP on sign-in, sign-up, password-reset and change-password/email paths) → Better Auth handler → API limiter (300 req / 15 min on `/api`) → `express.json({ limit: "100kb" })` → routers → `notFound` → `errorHandler`. Tests: `tests/rateLimit.test.js`, `tests/app.test.js`.
- ✅ `middleware/errorHandler.js`: log details server-side; return generic messages to clients (4xx → standard status text, everything else → 500 `Internal server error`; delegates when headers were already sent). JSON 404 via `notFound`. Tests: `tests/errorHandler.test.js`, `tests/app.test.js`.
- ✅ Better Auth: `rateLimit: { enabled: true }` with stricter limits on sign-in/sign-up (built-in rules: 3 req / 10 s on sign-in, sign-up, change-password/email); admin plugin `defaultRole: "user"`, `adminRoles: ["admin"]`. `forwardTrustedClientIp` rewrites `X-Forwarded-For` to Express's `req.ip` before the Better Auth handler so its limiter can't be bypassed by spoofing or collapse into one shared bucket. Tests: `tests/betterAuthRateLimit.test.js`, `tests/clientIp.test.js`, `tests/env.test.js`.
- ✅ Remove unused `express-session` dependency.

**Frontend**

- ✅ `Signup.jsx`, `GoogleLoginButton.jsx`: redirect to `/home` instead of the non-existent `/dashboard`.
- ✅ `Login.jsx`: navigate to `from` (validated in-app path, default `/home`) on successful login. Login/Signup redirect declaratively once `useAuth()` reports a user, avoiding a race with Better Auth's post-sign-in session refetch; already signed-in users are also redirected away. Tests: `Login.test.jsx`, `Signup.test.jsx`, `GoogleLoginButton.test.jsx`.
- ✅ Use `VITE_API_URL` in `lib/auth-client.js` and `lib/axios.js` (read and validated in `lib/env.js`; `client/.env.example` added). Google `callbackURL` uses `window.location.origin`. Tests: `lib/env.test.js`, `GoogleLoginButton.test.jsx`.

**Database:** none.

**Deferred cleanup:** `client/package.json` still lists both `react-router` (v8) and `react-router-dom` (v7); code imports only `react-router-dom`. Remove the duplicate in Phase 7.

**Verify:** ✅ manually verified. Signup, email login and Google login each land on `/home`; logout returns to `/login`; repeated bad logins return 429; response headers include helmet defaults; a thrown error returns a generic message with no stack trace; backend refuses to start with a missing env var.

---

## Phase 1: Audit Logging Foundation (FR-12) ✅ Complete

**Why now:** every later phase records events; building the logger first avoids retrofitting.

**Database:** ✅ `audit_logs` table and `audit_action` enum (ARCHITECTURE §5, §12) in `db/schema.js`; migration `drizzle/0003_redundant_masked_marvel.sql` generated and applied. Indexes on `(actor_user_id, created_at)`, `created_at` and `action`; `created_at` is `timestamptz`. Tests: `tests/auditSchema.test.js`.

**Backend**

- ✅ `services/audit.service.js`: `logEvent(req, action, { resourceType, resourceId, success, details, actorUserId })`; captures actor (explicit `actorUserId`, else `req.user.id`, else null), `req.ip` and user agent; rejects unknown actions; redacts sensitive `details` keys and binary data (`sanitizeDetails`); never throws (resolves `false` and logs on DB failure). Tests: `tests/auditService.test.js`.
- ✅ `services/authAudit.hooks.js` wired into `auth.js` (`hooks.before` + `hooks.after`) to record `AUTH_SIGN_UP`, `AUTH_SIGN_IN` (email + `/callback/:id` OAuth), `AUTH_SIGN_IN_FAILED`, and `AUTH_SIGN_OUT` (with `hooks.before` reading the session before `/sign-out` deletes it). Tests: `tests/authAuditHooks.test.js`.

**Frontend:** none yet (views come in Phase 6).

**Verify:** ✅ automated tests pass (`tests/auditSchema.test.js`, `tests/auditService.test.js`, `tests/authAuditHooks.test.js`). Manual live-DB verification (sign in, fail a sign-in, sign out → three rows in `audit_logs`; no passwords or tokens in `details`) is ready to run against PostgreSQL.

---

## Phase 2: Encrypted Upload and Storage (FR-04, FR-05, FR-11 hashing, §5.3–5.5) 🟡 In Progress (Backend Complete, Frontend Pending)

**Prerequisites:**

- ✅ Private Supabase bucket `secure-files` (`public: false`, 0 storage RLS policies, `application/octet-stream` added to `allowed_mime_types`; `SUPABASE_STORAGE_BUCKET` defaults to `"secure-files"` in `config/env.js`).
- ✅ 32-byte base64 `FILE_ENCRYPTION_KEY` validated in `config/env.js` and configured in `backend/.env`.

**Database:** ✅ `files` table in `db/schema.js` (`drizzle/0004_nasty_harry_osborn.sql` generated and applied): metadata, `storage_path`, `sha256`, `is_encrypted`, file IV/tag, and wrapped key + IV/tag columns, `(owner_id, created_at)` index. Tests: `tests/filesSchema.test.js`.

**Backend**

- ✅ Installed `multer`, `file-type`.
- ✅ `services/crypto.service.js`: `encryptFile`, `decryptFile`, `sha256`, `verifySha256`, `hashToken` with AES-256-GCM envelope encryption via `node:crypto` (ARCHITECTURE §8). Tests: `tests/cryptoService.test.js`.
- ✅ `services/storage.service.js`: `putObject`, `getObject`, `deleteObject` (only module importing `config/supabase.js`). Tests: `tests/storageService.test.js`.
- ✅ `middleware/upload.js` + `services/fileValidation.service.js` + `createUploadLimiter` (`middleware/rateLimit.js`): multer memory storage, 10 MB limit, 1 file, filename sanitization, extension + magic-byte / UTF-8 validation for all 13 allowed types (PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, TXT, CSV, JPEG, PNG, WEBP, GIF). Tests: `tests/fileValidation.test.js`.
- ✅ `POST /api/files` (`routes/files.routes.js`, `controllers/files.controller.js`, mounted in `app.js`): authenticate → uploadLimiter → uploadSingleFile → validate → SHA-256 → AES-256-GCM encrypt → upload ciphertext (`application/octet-stream`) to `<ownerId>/<fileId>.enc` → insert row (deletes storage object if DB insert fails) → audit `FILE_UPLOAD` / `FILE_UPLOAD_REJECTED`. Tests: `tests/filesUpload.test.js`.

**Frontend:** ⬜ upload form on `Home` using `lib/axios.js` (multipart), showing validation errors and the resulting SHA-256.

**Verify:** ✅ automated backend tests pass (`tests/filesSchema.test.js`, `tests/cryptoService.test.js`, `tests/storageService.test.js`, `tests/fileValidation.test.js`, `tests/filesUpload.test.js`). Live Supabase + frontend upload check remains pending until frontend UI is added.

---

## Phase 3: File Management and Integrity Verification (FR-06, FR-11)

**Depends on:** Phase 2.

**Backend**

- `services/access.service.js`: `getFileAccess(userId, fileId)`. In this phase it returns only `'owner'` or `null`; Phase 4 extends it.
- `GET /api/files`, `GET /api/files/:id`, `GET /api/files/:id/download`, `DELETE /api/files/:id`, `POST /api/files/:id/verify`.
- Download pipeline: fetch → unwrap key → decrypt (GCM tag check) → recompute SHA-256 and compare with `timingSafeEqual` → send with safe `Content-Disposition`, `nosniff`, `no-store`. On failure log `INTEGRITY_FAILURE`.
- Delete removes the storage object and the row; audit `FILE_DELETE`.
- Non-owner and unknown IDs both return 404; validate IDs as UUIDs.

**Frontend:** `Home` becomes the file dashboard: file list (name, size, date, hash), download, delete with confirmation, "verify integrity" action.

**Verify:** downloaded file's `sha256sum` matches the hash shown in the UI; another user requesting the file ID gets 404; tamper test (modify the stored object or the `sha256` column) produces an integrity error and an audit row; deleted file disappears from both storage and DB.

---

## Phase 4: User-to-User Sharing and Permissions (FR-07, FR-08, FR-10)

**Depends on:** Phase 3 (`access.service`, download pipeline).

**Database:** `file_shares` table with `permission` enum (`view`, `download`), `expires_at`, `revoked_at`, unique `(file_id, shared_with_user_id)`.

**Backend**

- Extend `getFileAccess` to honor active (non-revoked, non-expired) shares.
- `GET/POST /api/files/:id/shares`, `PATCH /api/shares/:id`, `DELETE /api/shares/:id` (soft revoke). Owner-only.
- `GET /api/files/shared-with-me`.
- `GET /api/files/:id/preview`: inline disposition for images, PDF and plain text only, with sandbox CSP.
- Recipient lookup by email returns a generic response to limit account enumeration; block sharing with self.
- Audit `SHARE_CREATE`, `SHARE_UPDATE`, `SHARE_REVOKE`, `FILE_PREVIEW`.

**Frontend:** share dialog per file (recipient email, permission, optional expiry, list of current shares with revoke and edit); "Shared with me" section on `Home`.

**Verify:** user B with `view` can preview but gets 404 on download; upgrade to `download` works; revoke and expiry both remove access immediately.

---

## Phase 5: Expiring Share Links (FR-09, FR-10)

**Depends on:** Phase 4 (permission model and preview endpoint).

**Database:** `share_links` table storing only the SHA-256 `token_hash`, plus `permission`, required `expires_at`, `revoked_at`, `access_count`.

**Backend**

- `GET/POST /api/files/:id/links`, `DELETE /api/links/:id` (owner only). Token = 32 random bytes (base64url), returned once. Expiry presets: 1 h, 24 h, 7 d.
- Public `GET /api/public/links/:token` and `/download`: hash the token, check revoked/expired, reuse the Phase 3 download pipeline. Strict rate limiter.
- Audit `LINK_CREATE`, `LINK_ACCESS`, `LINK_REVOKE`.

**Frontend:** link management in the share dialog (create, copy, revoke); public page `/s/:token` outside `ProtectedRoute`.

**Verify:** link works in a logged-out browser before expiry and fails after expiry or revoke; DB holds only the token hash; a burst of requests gets 429.

---

## Phase 6: Profile, Admin and Activity Views (FR-03, FR-12, FR-13)

**Depends on:** Phase 1 (audit data). Can be built alongside Phases 4–5.

**Backend**

- `GET /api/audit-logs` (own events, paginated).
- `GET /api/admin/audit-logs` behind `authenticateAdmin` (filter by user, action, date range; paginated).
- User management reuses Better Auth admin endpoints (`listUsers`, `setRole`, `banUser`); log role changes and bans via hooks.

**Frontend**

- `Profile` page: view and edit name via `authClient.updateUser`; change password for email accounts.
- `Activity` page for the user's own events.
- `Admin` page: user table (role change, ban or unban) and audit log table with filters.

**Verify:** non-admin receives 403 from `/api/admin/*` and is redirected away from `/admin`; admin role change appears in the audit log; users see only their own events.

---

## Phase 7: Hardening and Final Verification

**Depends on:** all previous phases.

- Remove the duplicate `react-router` dependency from `client/` (deferred from Phase 0).
- Walk through REQUIREMENTS §5 point by point and confirm each item is covered.
- Review error responses for leaked details, and check every file route calls `getFileAccess`.
- Deploy behind HTTPS (hosting platform TLS) with `BETTER_AUTH_URL` and `CLIENT_URL` set to https URLs so cookies are `Secure`.
- Document known limitations for the report: master key stored in env (no KMS), "view" permission is not DRM, losing `FILE_ENCRYPTION_KEY` makes files unrecoverable, in-memory uploads capped at 10 MB.
- Run `npm test` in both packages, `npm run lint` in `client/`, `npm run format:check` at the root, and the manual checklist from Phases 0–6.

## Testing Approach

Automated tests are set up in Phase T: `node:test` + Supertest in `backend/`, Vitest + React Testing Library in `client/`. Tests mock Better Auth sessions, the database and Supabase; they must never use production services. Checks that need real infrastructure (ciphertext visible in the Supabase dashboard, OAuth round-trip, HTTPS cookies) remain manual and are listed in each phase's "Verify" section.
