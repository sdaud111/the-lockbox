# The Lockbox — API Specification

> **Sync note:** This specification is mirrored in `../client/docs/API_SPECIFICATION.md`. Keep both copies synchronized whenever endpoints, payloads, errors, rate limits, or statuses change.

Complete API reference for frontend development. Every endpoint is labeled with its current status so frontend work can distinguish live endpoints from planned phase contracts.

- **Implemented** — Live in the backend codebase and covered by automated tests.
- **Available via Better Auth (UI Planned — Phase 6)** — Exposed by the mounted Better Auth handler, not yet wired into client UI or admin audit hooks.
- **Planned — Phase N** — Contract defined in [ARCHITECTURE.md](./ARCHITECTURE.md) and [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md); not yet implemented.

---

## 1. Overview & Conventions

### Base URLs & Clients

All requests target `${VITE_API_URL}` (`http://localhost:3000` in local development).

| Concern               | Base Path     | Client Helper               | Notes                                                        |
| --------------------- | ------------- | --------------------------- | ------------------------------------------------------------ |
| Authentication / Auth | `/api/auth/*` | `client/lib/auth-client.js` | Better Auth React client (`authClient`, `adminClient`)       |
| App REST API          | `/api/*`      | `client/lib/axios.js`       | Axios instance `api` (`withCredentials: true`, 15 s timeout) |

### GET `/health` — Implemented

Public liveness check. Returns `200` with `{"status":"ok","service":"The Lockbox API"}` and `Cache-Control: no-store`. It runs before authentication and API rate limiting and does not query PostgreSQL or Storage.

### Authentication & CORS

- Authentication uses **HttpOnly session cookies** managed by Better Auth.
- CORS and Better Auth allow the configured `CLIENT_URL`. Development also allows `http://localhost:5173`. Send requests with credentials. CORS exposes `Content-Disposition` for downloads.
- App API writes with cookies require an `Origin` matching an allowed frontend or the API itself. An untrusted origin, or a missing origin with cookies, returns `403` with `{"error":"Forbidden"}`. Better Auth handles its own origin checks.
- Separate frontend and API origins in production use `SameSite=None; Secure; HttpOnly` session cookies. Browsers may still block third-party cookies. Prefer a same-site deployment for broad browser support.
- In production (`NODE_ENV=production`), `BETTER_AUTH_URL`, `CLIENT_URL`, and `SUPABASE_URL` must use `https://` so credentials and session cookies (marked `Secure`) only travel over TLS.
- All app REST API routes (`/api/*` excluding `/api/auth/*`) send `Cache-Control: no-store` so browsers and proxies never cache private responses.

### Request Body Limits

- **JSON endpoints:** `100kb` (`express.json({ limit: "100kb" })`).
- **File uploads:** `10 MB` (`10485760` bytes), single file per request under multipart field name `file`.

### Error Response Format

App routes (`/api/*` excluding `/api/auth/*`) return JSON errors shaped as:

```json
{ "error": "Human-readable message" }
```

Better Auth routes (`/api/auth/*`) return Better Auth's standard JSON error payload (`{ code, message }`), which `authClient` surfaces as `error.message`.

### HTTP Status Codes

| Status | Meaning                                                                                                                              | Typical Body                                                               |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| `200`  | Request succeeded                                                                                                                    | Endpoint payload or binary stream                                          |
| `201`  | Resource created                                                                                                                     | Created resource JSON                                                      |
| `204`  | Request succeeded with no body                                                                                                       | Empty                                                                      |
| `400`  | Invalid input, malformed JSON, missing/invalid file upload, unsupported type, MIME mismatch, invalid UTF-8                           | `{ "error": "..." }`                                                       |
| `401`  | Missing or expired session                                                                                                           | `{ "error": "Unauthorized" }`                                              |
| `403`  | Authenticated user lacks admin privilege (admin endpoints) or account is actively banned (authenticated endpoints)                   | `{ "error": "You are not an admin" }` / `{ "error": "Account is banned" }` |
| `404`  | Unmatched route, or missing/unauthorized file, share, or link (returns `404` instead of `403` to avoid revealing resource existence) | `{ "error": "Not found" }`                                                 |
| `413`  | Uploaded file exceeds 10 MB                                                                                                          | `{ "error": "File exceeds the 10 MB size limit" }`                         |
| `415`  | File MIME type is not supported for inline preview                                                                                   | `{ "error": "Preview is not supported for this file type" }`               |
| `429`  | Rate limit exceeded                                                                                                                  | `{ "error": "Too many requests, please try again later." }`                |
| `500`  | Unexpected server error or file integrity check failure                                                                              | `{ "error": "Internal server error" }` (or generic integrity error)        |

### Rate Limits

All limiters use per-IP counters and return IETF draft-8 `RateLimit` / `RateLimit-Policy` headers (`legacyHeaders: false`).

| Scope                                                                                                                                      | Limit                   | Notes                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------- | ---------------------------------------------------------- |
| Credential auth paths (`/api/auth/sign-in`, `/sign-up`, `/request-password-reset`, `/reset-password`, `/change-password`, `/change-email`) | `20 req / 15 min / IP`  | Express limiter (`createAuthLimiter`)                      |
| Better Auth built-in limiter (`/sign-in`, `/sign-up`, `/change-password`, `/change-email`)                                                 | `3 req / 10 s / IP`     | Enabled in all environments; uses `forwardTrustedClientIp` |
| General app API (`/api/*`)                                                                                                                 | `300 req / 15 min / IP` | Express limiter (`createApiLimiter`)                       |
| File upload (`POST /api/files`)                                                                                                            | `30 req / 15 min / IP`  | Express limiter (`createUploadLimiter`)                    |
| Public share links (`/api/public/links/*`)                                                                                                 | `30 req / 15 min / IP`  | Express limiter (`createPublicLinkLimiter`)                |

---

## 2. Endpoint Index

| Method   | Path                                | Auth                     | Client       | Status                                           |
| -------- | ----------------------------------- | ------------------------ | ------------ | ------------------------------------------------ |
| `POST`   | `/api/auth/sign-up/email`           | Public                   | `authClient` | Implemented                                      |
| `POST`   | `/api/auth/sign-in/email`           | Public                   | `authClient` | Implemented                                      |
| `POST`   | `/api/auth/sign-in/social`          | Public                   | `authClient` | Implemented                                      |
| `GET`    | `/api/auth/callback/google`         | OAuth redirect           | Browser      | Implemented                                      |
| `POST`   | `/api/auth/sign-out`                | Session                  | `authClient` | Implemented                                      |
| `GET`    | `/api/auth/get-session`             | Session (nullable)       | `authClient` | Implemented                                      |
| `POST`   | `/api/auth/update-user`             | User                     | `authClient` | Available via Better Auth (UI Planned — Phase 6) |
| `POST`   | `/api/auth/change-password`         | User                     | `authClient` | Available via Better Auth (UI Planned — Phase 6) |
| `GET`    | `/api/auth/admin/list-users`        | Admin                    | `authClient` | Available via Better Auth (UI Planned — Phase 6) |
| `POST`   | `/api/auth/admin/set-role`          | Admin                    | `authClient` | Implemented (audit hooks — Phase 6; UI Planned)  |
| `POST`   | `/api/auth/admin/ban-user`          | Admin                    | `authClient` | Implemented (audit hooks — Phase 6; UI Planned)  |
| `POST`   | `/api/auth/admin/unban-user`        | Admin                    | `authClient` | Implemented (audit hooks — Phase 6; UI Planned)  |
| `POST`   | `/api/files`                        | User                     | `api`        | **Implemented — Phase 2**                        |
| `GET`    | `/api/files`                        | User                     | `api`        | **Implemented — Phase 3**                        |
| `GET`    | `/api/files/shared-with-me`         | User                     | `api`        | **Implemented — Phase 4**                        |
| `GET`    | `/api/files/:id`                    | Owner / Active share     | `api`        | **Implemented — Phases 3–4**                     |
| `GET`    | `/api/files/:id/download`           | Owner / `download` share | `api`        | **Implemented — Phases 3–4**                     |
| `GET`    | `/api/files/:id/preview`            | Owner / Any active share | `api`        | **Implemented — Phase 4**                        |
| `POST`   | `/api/files/:id/verify`             | Owner                    | `api`        | **Implemented — Phase 3**                        |
| `DELETE` | `/api/files/:id`                    | Owner                    | `api`        | **Implemented — Phase 3**                        |
| `GET`    | `/api/files/:id/shares`             | Owner                    | `api`        | **Implemented — Phase 4**                        |
| `POST`   | `/api/files/:id/shares`             | Owner                    | `api`        | **Implemented — Phase 4**                        |
| `PATCH`  | `/api/shares/:id`                   | Owner                    | `api`        | **Implemented — Phase 4**                        |
| `DELETE` | `/api/shares/:id`                   | Owner                    | `api`        | **Implemented — Phase 4**                        |
| `GET`    | `/api/files/:id/links`              | Owner                    | `api`        | **Implemented — Phase 5**                        |
| `POST`   | `/api/files/:id/links`              | Owner                    | `api`        | **Implemented — Phase 5**                        |
| `DELETE` | `/api/links/:id`                    | Owner                    | `api`        | **Implemented — Phase 5**                        |
| `GET`    | `/api/public/links/:token`          | Public (rate-limited)    | `api`        | **Implemented — Phase 5**                        |
| `GET`    | `/api/public/links/:token/download` | Public (rate-limited)    | `api`        | **Implemented — Phase 5**                        |
| `GET`    | `/api/public/links/:token/preview`  | Public (rate-limited)    | `api`        | **Implemented — Phase 5**                        |
| `GET`    | `/api/audit-logs`                   | User                     | `api`        | **Implemented — Phase 6**                        |
| `GET`    | `/api/audit-logs/activity`          | User                     | `api`        | **Implemented**                                  |
| `GET`    | `/api/admin/audit-logs`             | Admin                    | `api`        | **Implemented — Phase 6**                        |

---

## 3. Authentication, Profile & Admin User Endpoints (`/api/auth/*`)

Handled by Better Auth mounted at `/api/auth/{*any}` before `express.json()`. Use `authClient` from `client/lib/auth-client.js`.

### `POST /api/auth/sign-up/email` — Implemented

Creates a new user account (default role `"user"`), hashes the password with Better Auth's scrypt default, signs the user in automatically, and records `AUTH_SIGN_UP`.

```js
const { data, error } = await authClient.signUp.email({
  name: "Ada Lovelace",
  email: "ada@example.com",
  password: "password123", // minimum 8 characters
});
```

### `POST /api/auth/sign-in/email` — Implemented

Authenticates with email and password, sets the HttpOnly session cookie, and records `AUTH_SIGN_IN` (success) or `AUTH_SIGN_IN_FAILED` (failure).

```js
const { data, error } = await authClient.signIn.email({
  email: "ada@example.com",
  password: "password123",
  rememberMe: true,
});
```

### `POST /api/auth/sign-in/social` & `GET /api/auth/callback/google` — Implemented

Starts Google OAuth and redirects back through `/api/auth/callback/google`. `callbackURL` must match the frontend origin (`CLIENT_URL`). Successful/failed callbacks record `AUTH_SIGN_IN` / `AUTH_SIGN_IN_FAILED`.

```js
await authClient.signIn.social({
  provider: "google",
  callbackURL: `${window.location.origin}/profile`,
});
```

### `POST /api/auth/sign-out` — Implemented

Deletes the active session, clears the cookie, and records `AUTH_SIGN_OUT`.

```js
await authClient.signOut({
  fetchOptions: {
    onSuccess: () => navigate("/login", { replace: true }),
  },
});
```

### `GET /api/auth/get-session` — Implemented

Returns the active `{ user, session }` or `null`. In React components, prefer `useAuth()` from `src/context/useAuth.js`, which wraps `authClient.useSession()`.

**`user` fields** (matching `backend/db/schema.js`):

```json
{
  "id": "string",
  "name": "string",
  "email": "string",
  "emailVerified": false,
  "image": "string | null",
  "role": "user | admin | null",
  "banned": false,
  "banReason": "string | null",
  "banExpires": "ISO-8601 | null",
  "createdAt": "ISO-8601",
  "updatedAt": "ISO-8601"
}
```

**`session` fields**:

```json
{
  "id": "string",
  "userId": "string",
  "expiresAt": "ISO-8601",
  "ipAddress": "string | null",
  "userAgent": "string | null",
  "impersonatedBy": "string | null",
  "createdAt": "ISO-8601",
  "updatedAt": "ISO-8601"
}
```

### Profile Endpoints — Available via Better Auth (UI Planned — Phase 6)

- **`POST /api/auth/update-user`** — Update display name or image:
  ```js
  await authClient.updateUser({ name: "New Name", image: "https://..." });
  ```
- **`POST /api/auth/change-password`** — Change password for email/password accounts (rate-limited):
  ```js
  await authClient.changePassword({
    currentPassword: "old-password",
    newPassword: "new-password",
    revokeOtherSessions: true,
  });
  ```

### Admin User Management Endpoints — Implemented Audit Hooks (UI Planned — Phase 6)

Requires an authenticated user with `role === "admin"`. Provided by Better Auth's `admin` plugin (`adminClient()` on frontend). Backend `hooks.after` records `ADMIN_ROLE_CHANGE` for `set-role` and `ADMIN_BAN_USER` (`details.operation: "ban" | "unban"`) for `ban-user` and `unban-user`, including failed attempts (`success: false` with error `code`).

- **`GET /api/auth/admin/list-users`** — `authClient.admin.listUsers({ query: { limit, offset, searchValue } })`
- **`POST /api/auth/admin/set-role`** — `authClient.admin.setRole({ userId, role: "user" | "admin" })` (audits `ADMIN_ROLE_CHANGE`)
- **`POST /api/auth/admin/ban-user`** — `authClient.admin.banUser({ userId, banReason, banExpiresIn })` (audits `ADMIN_BAN_USER` with `details.operation: "ban"`)
- **`POST /api/auth/admin/unban-user`** — `authClient.admin.unbanUser({ userId })` (audits `ADMIN_BAN_USER` with `details.operation: "unban"`)

---

## 4. Files API (`/api/files`)

### `POST /api/files` — **Implemented (Phase 2)**

Uploads a single file, validates its size, filename, extension, and magic-byte/UTF-8 content, computes plaintext SHA-256, encrypts with AES-256-GCM envelope encryption, uploads ciphertext to private Supabase Storage (`<ownerId>/<fileId>.enc`), inserts the `files` record (deleting the storage object if the DB insert fails), and audits `FILE_UPLOAD` or `FILE_UPLOAD_REJECTED`.

- **Auth:** Required (user)
- **Rate limit:** `30 req / 15 min / IP` (`createUploadLimiter`)
- **Content-Type:** `multipart/form-data`
- **Form field:** `file` (exactly 1 file, max `10485760` bytes / 10 MB)

**Allowed Extensions & MIME Types** (14 extensions / 13 MIME types, from `backend/services/fileValidation.service.js`):

| Extension | MIME Type                                                                   | Content Check                                   |
| --------- | --------------------------------------------------------------------------- | ----------------------------------------------- |
| `.pdf`    | `application/pdf`                                                           | Magic bytes via `file-type`                     |
| `.doc`    | `application/msword`                                                        | Magic bytes (`application/x-cfb` or exact)      |
| `.docx`   | `application/vnd.openxmlformats-officedocument.wordprocessingml.document`   | Magic bytes via `file-type`                     |
| `.xls`    | `application/vnd.ms-excel`                                                  | Magic bytes (`application/x-cfb` or exact)      |
| `.xlsx`   | `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`         | Magic bytes via `file-type`                     |
| `.ppt`    | `application/vnd.ms-powerpoint`                                             | Magic bytes (`application/x-cfb` or exact)      |
| `.pptx`   | `application/vnd.openxmlformats-officedocument.presentationml.presentation` | Magic bytes via `file-type`                     |
| `.txt`    | `text/plain`                                                                | No binary magic bytes, no NUL byte, valid UTF-8 |
| `.csv`    | `text/csv`                                                                  | No binary magic bytes, no NUL byte, valid UTF-8 |
| `.jpg`    | `image/jpeg`                                                                | Magic bytes via `file-type`                     |
| `.jpeg`   | `image/jpeg`                                                                | Magic bytes via `file-type`                     |
| `.png`    | `image/png`                                                                 | Magic bytes via `file-type`                     |
| `.webp`   | `image/webp`                                                                | Magic bytes via `file-type`                     |
| `.gif`    | `image/gif`                                                                 | Magic bytes via `file-type`                     |

**Filename validation:** Directory separators and control characters are stripped; empty or dot-only names (`.` / `..`) are rejected; names longer than 255 characters are truncated while preserving the extension.

**Success Response — `201 Created`:**

```json
{
  "file": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "originalName": "report.pdf",
    "mimeType": "application/pdf",
    "sizeBytes": 24812,
    "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    "isEncrypted": true,
    "createdAt": "2026-12-05T10:00:00.000Z"
  }
}
```

Sensitive internal columns (`storagePath`, `iv`, `authTag`, `encryptedKey`, `keyIv`, `keyAuthTag`) are **never** returned to the client.

**Error Responses:**

| Status | Body                                                        | Trigger                                                |
| ------ | ----------------------------------------------------------- | ------------------------------------------------------ |
| `400`  | `{ "error": "No file uploaded" }`                           | Missing `file` field                                   |
| `400`  | `{ "error": "Uploaded file is empty" }`                     | 0-byte file                                            |
| `400`  | `{ "error": "Invalid file name" }`                          | Empty, control-only, or `.` / `..` filename            |
| `400`  | `{ "error": "Unsupported file type" }`                      | Extension not in allowlist                             |
| `400`  | `{ "error": "File content does not match its extension" }`  | Spoofed/mismatched magic bytes                         |
| `400`  | `{ "error": "Text file contains binary data" }`             | NUL byte inside `.txt` or `.csv`                       |
| `400`  | `{ "error": "Text file must be valid UTF-8" }`              | Invalid UTF-8 byte sequence in `.txt` or `.csv`        |
| `400`  | `{ "error": "Invalid file upload" }`                        | Other Multer errors (e.g., extra file / bad field)     |
| `401`  | `{ "error": "Unauthorized" }`                               | Not signed in                                          |
| `413`  | `{ "error": "File exceeds the 10 MB size limit" }`          | File larger than 10 MB                                 |
| `429`  | `{ "error": "Too many requests, please try again later." }` | Upload or API rate limit exceeded                      |
| `500`  | `{ "error": "Internal server error" }`                      | Storage or database failure (orphan object cleaned up) |

**Frontend Usage Example:**

```js
import api from "../../lib/axios";

// Let the browser/Axios set Content-Type with the multipart boundary automatically.
const formData = new FormData();
formData.append("file", selectedFile);

const { data } = await api.post("/files", formData);
// data.file -> { id, originalName, mimeType, sizeBytes, sha256, isEncrypted, createdAt }
```

---

### `GET /api/files` — **Implemented (Phase 3)**

Lists files owned by the authenticated user (sanitized metadata only, including `sha256`), ordered newest first (`createdAt DESC`).

Each entry also includes `lastSharedAt`. It is the latest update to an active email grant or creation of an active share link for the file, whichever is later. Its value is an ISO timestamp, or `null` when there is no active sharing.

- **Auth:** Required (user)
- **Response `200`:** `{ "files": [ /* file metadata objects */ ] }`
- **Errors:** `401` unauthenticated

### `GET /api/files/shared-with-me` — **Implemented (Phase 4)**

Lists files actively shared with the authenticated user (non-revoked, non-expired), ordered newest share first (`file_shares.created_at DESC`).

- **Auth:** Required (user)
- **Response `200`:**

```json
{
  "files": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "originalName": "report.pdf",
      "mimeType": "application/pdf",
      "sizeBytes": 24812,
      "sha256": "...",
      "isEncrypted": true,
      "createdAt": "2026-12-05T10:00:00.000Z",
      "shareId": "660e8400-e29b-41d4-a716-446655440001",
      "permission": "view",
      "expiresAt": null,
      "sharedAt": "2026-12-06T12:00:00.000Z",
      "owner": {
        "id": "owner-user-id",
        "name": "Ada Lovelace",
        "email": "ada@example.com"
      }
    }
  ]
}
```

- **Errors:** `401` unauthenticated

### `GET /api/files/:id` — **Implemented (Phases 3–4)**

Returns sanitized metadata (including `sha256`) and the caller's effective `permission` (`"owner"`, `"download"`, or `"view"`) for a single file. `:id` must be a valid UUID. Unauthorized access to an existing file logs `ACCESS_DENIED` while returning `404`.

- **Auth:** Owner or active share (`view` or `download`)
- **Response `200`:** `{ "file": { /* sanitized file metadata */ }, "permission": "owner" | "download" | "view" }`
- **Errors:** `400` `{ "error": "Invalid file ID" }`, `401` unauthenticated, `404` `{ "error": "Not found" }`

### `GET /api/files/:id/download` — **Implemented (Phases 3–4)**

Decrypts the stored ciphertext, verifies both the AES-GCM auth tag and plaintext SHA-256 (`timingSafeEqual`), and returns the plaintext bytes as an attachment. Audits `FILE_DOWNLOAD`, `ACCESS_DENIED` (if an existing file is requested without `owner`/`download` permission), or `INTEGRITY_FAILURE` on tampering/mismatch.

- **Auth:** Owner or active `download` share (`view`-only shares return `404` and log `ACCESS_DENIED`)
- **Response Headers:**
  - `Content-Type: <stored mimeType>`
  - `Content-Disposition: attachment; filename="<asciiFallback>"; filename*=UTF-8''<encodedName>`
  - `X-Content-Type-Options: nosniff`
  - `Cache-Control: no-store`
  - `Content-Length: <plaintext byte length>`
- **Errors:** `400` `{ "error": "Invalid file ID" }`, `401` unauthenticated, `404` `{ "error": "Not found" }`, `500` `{ "error": "File integrity verification failed" }` (or generic `500` on storage failure)

**Frontend Download Example:**

```js
const response = await api.get(`/files/${fileId}/download`, {
  responseType: "blob",
});
const url = URL.createObjectURL(response.data);
const link = document.createElement("a");
link.href = url;
link.download = fileName;
link.click();
URL.revokeObjectURL(url);
```

### `GET /api/files/:id/preview` — **Implemented (Phase 4)**

Same decrypt + verify pipeline as download, served with `Content-Disposition: inline` and a restrictive sandbox CSP header for allowlisted client-previewable MIME types (supporting client-side rendering via `@files-preview-app/preview-file`). Audits `FILE_PREVIEW`, `ACCESS_DENIED`, or `INTEGRITY_FAILURE`.

- **Auth:** Owner or any active share (`view` or `download`)
- **Previewable MIME Types (10):** `image/jpeg`, `image/png`, `image/webp`, `image/gif`, `application/pdf`, `text/plain`, `text/csv`, `.docx` (`application/vnd.openxmlformats-officedocument.wordprocessingml.document`), `.xlsx` (`application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`), `.pptx` (`application/vnd.openxmlformats-officedocument.presentationml.presentation`).
- **Excluded Types (`415`):** Legacy binary Office formats (`.doc`, `.xls`, `.ppt`) and any active web formats (such as HTML or SVG) return `415 { "error": "Preview is not supported for this file type" }` without touching storage.
- **Response Headers:**
  - `Content-Type: <stored mimeType>` (appends `; charset=utf-8` for `text/plain` and `text/csv`)
  - `Content-Disposition: inline; filename="<asciiFallback>"; filename*=UTF-8''<encodedName>`
  - `X-Content-Type-Options: nosniff`
  - `Cache-Control: no-store`
  - `Content-Security-Policy: default-src 'none'; sandbox`
  - `Content-Length: <plaintext byte length>`
- **Errors:** `400` `{ "error": "Invalid file ID" }`, `401` unauthenticated, `404` `{ "error": "Not found" }`, `415` `{ "error": "Preview is not supported for this file type" }`, `500` `{ "error": "File integrity verification failed" }`
- **Note:** `"view"` is an access-level distinction (blocking `/download`), not DRM.

**Frontend Preview Example (`@files-preview-app/preview-file`):**

```js
const response = await api.get(`/files/${fileId}/preview`, {
  responseType: "blob",
});
const previewFile = new File([response.data], file.originalName, {
  type: file.mimeType,
});
```

### `POST /api/files/:id/verify` — **Implemented (Phase 3)**

Runs owner-only on-demand integrity verification (fetch → unwrap → decrypt → compare SHA-256). Audits `INTEGRITY_FAILURE` on tampering/mismatch and `ACCESS_DENIED` on unauthorized existing-file access.

- **Auth:** Owner only (`404` otherwise)
- **Response `200`:** `{ "verified": true, "sha256": "<64-char hex>" }`
- **Errors:** `400` `{ "error": "Invalid file ID" }`, `401` unauthenticated, `404` `{ "error": "Not found" }`, `500` `{ "error": "File integrity verification failed" }`

### `DELETE /api/files/:id` — **Implemented (Phase 3)**

Deletes the encrypted object from Supabase Storage first (so transient storage failures do not leave unreachable orphans), then deletes the `files` row (cascading shares and links). Audits `FILE_DELETE` (or `ACCESS_DENIED` on unauthorized existing-file access).

- **Auth:** Owner only (`404` otherwise)
- **Response `204`:** No Content (empty body)
- **Errors:** `400` `{ "error": "Invalid file ID" }`, `401` unauthenticated, `404` `{ "error": "Not found" }`, `500` `{ "error": "Internal server error" }`

---

## 5. User-to-User Sharing API (`Implemented — Phase 4`)

All share management endpoints require the authenticated user to be the file owner (returns `404` and audits `ACCESS_DENIED` on existing resources otherwise).

### `GET /api/files/:id/shares` — **Implemented (Phase 4)**

Lists shares for a file owned by the current user, ordered newest first (`createdAt DESC`). Includes `revokedAt` so the UI can distinguish active, expired, and revoked shares.

- **Auth:** Owner only
- **Response `200`:**

```json
{
  "shares": [
    {
      "id": "660e8400-e29b-41d4-a716-446655440001",
      "fileId": "550e8400-e29b-41d4-a716-446655440000",
      "permission": "view",
      "expiresAt": "2026-12-31T23:59:59.000Z",
      "revokedAt": null,
      "createdAt": "2026-12-06T10:00:00.000Z",
      "recipient": {
        "id": "recipient-user-id",
        "name": "Grace Hopper",
        "email": "grace@example.com"
      }
    }
  ]
}
```

- **Errors:** `400` `{ "error": "Invalid file ID" }`, `401` unauthenticated, `404` `{ "error": "Not found" }`

### `POST /api/files/:id/shares` — **Implemented (Phase 4)**

Grants or updates (upserts) access for another registered user by email (case-insensitive). Re-sharing with a previously revoked recipient clears `revokedAt` and reactivates the share. Returns the **same** `200 OK` generic response whether or not the recipient email exists to limit account enumeration. Blocks self-sharing. Audits `SHARE_CREATE` when a share is granted/updated.

- **Auth:** Owner only

**Request Body:**

```json
{
  "email": "recipient@example.com",
  "permission": "view",
  "expiresAt": "2026-12-31T23:59:59.000Z"
}
```

- `email`: valid recipient email address (case-insensitive)
- `permission`: `"view"` or `"download"`
- `expiresAt`: optional future ISO-8601 timestamp or `null` (no expiry)

**Response `200 OK`:**

```json
{
  "message": "If an account exists for that email, access has been granted."
}
```

- **Errors:** `400` (`"Invalid file ID"`, `"Valid email is required"`, `"Invalid permission"`, `"Invalid expiration date"`, `"Expiration date must be in the future"`, `"Cannot share a file with yourself"`), `401` unauthenticated, `404` `{ "error": "Not found" }`

### `PATCH /api/shares/:id` — **Implemented (Phase 4)**

Updates an active (non-revoked) share's `permission` and/or `expiresAt`. Audits `SHARE_UPDATE`.

- **Auth:** File owner only

**Request Body** (at least one field required):

```json
{
  "permission": "download",
  "expiresAt": null
}
```

**Response `200 OK`:**

```json
{
  "share": {
    "id": "660e8400-e29b-41d4-a716-446655440001",
    "fileId": "550e8400-e29b-41d4-a716-446655440000",
    "permission": "download",
    "expiresAt": null,
    "revokedAt": null,
    "createdAt": "2026-12-06T10:00:00.000Z"
  }
}
```

- **Errors:** `400` (`"Invalid share ID"`, `"Nothing to update"`, `"Invalid permission"`, `"Invalid expiration date"`, `"Expiration date must be in the future"`), `401` unauthenticated, `404` `{ "error": "Not found" }` (missing, non-owner, or already revoked)

### `DELETE /api/shares/:id` — **Implemented (Phase 4)**

Soft-revokes an active share by setting `revokedAt` so history stays auditable. Access stops immediately. Audits `SHARE_REVOKE`.

- **Auth:** File owner only
- **Response `204`:** No Content (empty body)
- **Errors:** `400` `{ "error": "Invalid share ID" }`, `401` unauthenticated, `404` `{ "error": "Not found" }` (missing, non-owner, or already revoked)

---

## 6. Expiring Share Links API (`Implemented — Phase 5`)

Owner link-management endpoints require the authenticated user to be the file owner (returning `404` and auditing `ACCESS_DENIED` on existing resources otherwise). Public endpoints require no session cookie, are strictly rate-limited (`30 req / 15 min / IP`), and return uniform `404 { "error": "Not found" }` for malformed, nonexistent, expired, revoked, or insufficient-permission tokens.

### `GET /api/files/:id/links` — **Implemented (Phase 5)**

Lists expiring share links for an owned file, ordered newest first (`createdAt DESC`). Returns metadata only (`id`, `fileId`, `permission`, `expiresAt`, `revokedAt`, `accessCount`, `createdAt`) — **never** the raw token or `tokenHash`.

- **Auth:** Owner only
- **Response `200 OK`:**

```json
{
  "links": [
    {
      "id": "770e8400-e29b-41d4-a716-446655440002",
      "fileId": "550e8400-e29b-41d4-a716-446655440000",
      "permission": "download",
      "expiresAt": "2026-12-20T12:00:00.000Z",
      "revokedAt": null,
      "accessCount": 3,
      "createdAt": "2026-12-19T12:00:00.000Z"
    }
  ]
}
```

- **Errors:** `400` `{ "error": "Invalid file ID" }`, `401` unauthenticated, `404` `{ "error": "Not found" }`

### `POST /api/files/:id/links` — **Implemented (Phase 5)**

Creates an expiring share link with a 32-byte random `base64url` token (43 characters). Stores only `SHA-256(token)` in Postgres and returns the raw `token` and `shareUrl` **once** with `Cache-Control: no-store`. Audits `LINK_CREATE` without logging the token or hash.

- **Auth:** Owner only

**Request Body:**

```json
{
  "permission": "download",
  "expiresIn": "24h"
}
```

- `permission`: `"view"` or `"download"`
- `expiresIn`: required preset `"1h"`, `"24h"`, or `"7d"` (capped at 7 days)

**Response `201 Created`** (`Cache-Control: no-store`):

```json
{
  "link": {
    "id": "770e8400-e29b-41d4-a716-446655440002",
    "fileId": "550e8400-e29b-41d4-a716-446655440000",
    "permission": "download",
    "expiresAt": "2026-12-20T12:00:00.000Z",
    "revokedAt": null,
    "accessCount": 0,
    "createdAt": "2026-12-19T12:00:00.000Z"
  },
  "token": "<43-char-base64url-token>",
  "shareUrl": "http://localhost:5173/share/<43-char-base64url-token>"
}
```

- **Errors:** `400` (`"Invalid file ID"`, `"Invalid permission"`, `"Invalid expiration preset"`), `401` unauthenticated, `404` `{ "error": "Not found" }`

### `DELETE /api/links/:id` — **Implemented (Phase 5)**

Soft-revokes an active share link by setting `revokedAt` so history stays auditable while public access stops immediately. Audits `LINK_REVOKE`.

- **Auth:** File owner only
- **Response `204`:** No Content (empty body)
- **Errors:** `400` `{ "error": "Invalid link ID" }`, `401` unauthenticated, `404` `{ "error": "Not found" }` (missing, non-owner, or already revoked)

### `GET /api/public/links/:token` — **Implemented (Phase 5)**

Public, strictly rate-limited (`30 req / 15 min / IP`) endpoint returning sanitized file metadata and link permission/expiry for a valid, non-expired, non-revoked share link. Audits `LINK_ACCESS` (`actorUserId: null`, `operation: "metadata"`). Returns `404` if malformed, invalid, expired, or revoked.

- **Auth:** Public (no session required)
- **Response `200 OK`** (`Cache-Control: no-store`):

```json
{
  "link": {
    "permission": "download",
    "expiresAt": "2026-12-20T12:00:00.000Z"
  },
  "file": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "originalName": "report.pdf",
    "mimeType": "application/pdf",
    "sizeBytes": 24812,
    "sha256": "...",
    "isEncrypted": true,
    "createdAt": "2026-12-05T10:00:00.000Z"
  }
}
```

- **Errors:** `404` `{ "error": "Not found" }`, `429` `{ "error": "Too many requests, please try again later." }`

### `GET /api/public/links/:token/download` — **Implemented (Phase 5)**

Public, strictly rate-limited (`30 req / 15 min / IP`) endpoint that hashes `:token`, verifies the link is active and has `"download"` permission, runs the decrypt + AES-GCM + SHA-256 verification pipeline, atomically increments `accessCount` (re-checking active status), audits `LINK_ACCESS` (`operation: "download"`), and streams the plaintext as an attachment. Returns `404` and logs `ACCESS_DENIED` on `"view"`-only links.

- **Auth:** Public (requires active `"download"` link)
- **Response Headers:**
  - `Content-Type: <stored mimeType>`
  - `Content-Disposition: attachment; filename="<asciiFallback>"; filename*=UTF-8''<encodedName>`
  - `X-Content-Type-Options: nosniff`
  - `Cache-Control: no-store`
  - `Content-Length: <plaintext byte length>`
- **Errors:** `404` `{ "error": "Not found" }`, `429` `{ "error": "Too many requests, please try again later." }`, `500` `{ "error": "File integrity verification failed" }` (audits `INTEGRITY_FAILURE` without incrementing `accessCount`)

### `GET /api/public/links/:token/preview` — **Implemented (Phase 5)**

Public, strictly rate-limited (`30 req / 15 min / IP`) inline preview endpoint for active `"view"` and `"download"` links. Enforces the same 10-type `PREVIEWABLE_MIME_TYPES` allowlist as `GET /api/files/:id/preview` (`415` for legacy `.doc`/`.xls`/`.ppt` and active web formats without touching storage), runs decrypt + SHA-256 verification, atomically increments `accessCount`, audits `LINK_ACCESS` (`operation: "preview"`), and serves inline with a restrictive sandbox CSP.

- **Auth:** Public (requires active `"view"` or `"download"` link)
- **Response Headers:**
  - `Content-Type: <stored mimeType>` (appends `; charset=utf-8` for `text/plain` and `text/csv`)
  - `Content-Disposition: inline; filename="<asciiFallback>"; filename*=UTF-8''<encodedName>`
  - `X-Content-Type-Options: nosniff`
  - `Cache-Control: no-store`
  - `Content-Security-Policy: default-src 'none'; sandbox`
  - `Content-Length: <plaintext byte length>`
- **Errors:** `404` `{ "error": "Not found" }`, `415` `{ "error": "Preview is not supported for this file type" }`, `429` `{ "error": "Too many requests, please try again later." }`, `500` `{ "error": "File integrity verification failed" }`

---

## 7. Audit Logs & Activity API (`Implemented — Phase 6`)

`audit_logs` is append-only; no update or delete endpoints exist. Sensitive fields (`password`, `token`, `secret`, keys, IVs, auth tags, cookies, file content) and binary data are redacted server-side before storage.

All endpoints in this section return `Cache-Control: no-store`, order results newest first (`createdAt DESC, id DESC`), reject duplicate query-parameter arrays with `400`, and treat empty query strings as omitted.

### `GET /api/audit-logs` — **Implemented (Phase 6)**

Returns the authenticated user's own activity records, strictly scoped to `req.user.id` (ignores any client-supplied filter parameters such as `userId`).

- **Auth:** Required (user)
- **Query params:**
  - `page` — positive integer, default `1`
  - `limit` — positive integer `1..100`, default `20`
- **Response `200 OK`** (`Cache-Control: no-store`):

```json
{
  "logs": [
    {
      "id": "880e8400-e29b-41d4-a716-446655440001",
      "actorUserId": "user-123",
      "action": "FILE_UPLOAD",
      "resourceType": "file",
      "resourceId": "550e8400-e29b-41d4-a716-446655440000",
      "success": true,
      "ipAddress": "203.0.113.10",
      "userAgent": "Mozilla/5.0",
      "details": { "sizeBytes": 24812 },
      "createdAt": "2026-12-20T12:00:00.000Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

- **Errors:** `400` (`"Invalid page parameter"`, `"Invalid limit parameter"`), `401` `{ "error": "Unauthorized" }`

### `GET /api/audit-logs/activity` — **Implemented**

Returns the account's own records and successful email grant, permission update, and revocation events addressed to this account. Requires authentication and accepts the same `page` and `limit` parameters as `GET /api/audit-logs`. It uses the authenticated account for all visibility checks.

The response uses the same `logs` and `pagination` shape. Each entry adds `direction` (`"own"` or `"received"`), `fileName`, and `personName`. The file name comes from the event or the associated file, when available. For email access changes, the person is the recipient in the owner's feed and the sender in the recipient's feed. Incoming email expiry entries also include the sender. Missing names are `null`. Events received from other accounts have null `actorUserId`, `ipAddress`, `userAgent`, and `details`.

The response includes `LINK_EXPIRED` for the account's links and `SHARE_EXPIRED` for its incoming email shares when their expiry time has passed. These entries are derived from existing link and share rows and use the expiry timestamp as `createdAt`. An access grant revoked before its expiry is excluded. Existing audit records are preserved.

- **Errors** `400` for invalid pagination and `401` when unauthenticated.

### `GET /api/admin/audit-logs` — **Implemented (Phase 6)**

Returns system-wide activity records across all users with an optional `actor` summary (`LEFT JOIN user`) alongside `actorUserId`. Anonymous events and deleted-actor rows return `actor: null`.

- **Auth:** Admin (`authenticateAdmin`; `403` for non-admin users)
- **Query params:**
  - `userId` — optional trimmed text ID (max `128` chars; Better Auth IDs are text, not restricted to UUID)
  - `action` — optional `AUDIT_ACTIONS` enum value
  - `from` — optional ISO-8601 timestamp or `YYYY-MM-DD` date (normalized to `00:00:00.000Z`; rejects calendar rollovers such as `2026-02-31`)
  - `to` — optional ISO-8601 timestamp or `YYYY-MM-DD` date (normalized to `23:59:59.999Z` so the end date is inclusive; must be `>= from`)
  - `page` — positive integer, default `1`
  - `limit` — positive integer `1..100`, default `20`
- **Response `200 OK`** (`Cache-Control: no-store`):

```json
{
  "logs": [
    {
      "id": "880e8400-e29b-41d4-a716-446655440001",
      "actorUserId": "admin-456",
      "action": "ADMIN_ROLE_CHANGE",
      "resourceType": "user",
      "resourceId": "user-123",
      "success": true,
      "ipAddress": "203.0.113.10",
      "userAgent": "Mozilla/5.0",
      "details": { "targetUserId": "user-123", "role": "admin" },
      "createdAt": "2026-12-20T12:00:00.000Z",
      "actor": {
        "id": "admin-456",
        "name": "Grace Hopper",
        "email": "grace@example.com"
      }
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

- **Errors:** `400` (`"Invalid page parameter"`, `"Invalid limit parameter"`, `"Invalid userId filter"`, `"Invalid action filter"`, `"Invalid 'from' date"`, `"Invalid 'to' date"`, `"'from' date must be before or equal to 'to' date"`), `401` `{ "error": "Unauthorized" }`, `403` `{ "error": "You are not an admin" }`

### Audit Log Object Shape

```json
{
  "id": "uuid",
  "actorUserId": "string | null",
  "action": "FILE_UPLOAD",
  "resourceType": "file | session | user | auth | share | link | null",
  "resourceId": "string | null",
  "success": true,
  "ipAddress": "string | null",
  "userAgent": "string | null",
  "details": { "...": "sanitized JSON object or null" },
  "createdAt": "ISO-8601"
}
```

`GET /api/admin/audit-logs` additionally includes `"actor": { "id": "string", "name": "string", "email": "string" } | null` on each row.

### `AUDIT_ACTIONS` Enum Values (from `backend/db/schema.js`)

- Authentication: `AUTH_SIGN_IN`, `AUTH_SIGN_IN_FAILED`, `AUTH_SIGN_OUT`, `AUTH_SIGN_UP`
- Files: `FILE_UPLOAD`, `FILE_UPLOAD_REJECTED`, `FILE_DOWNLOAD`, `FILE_PREVIEW`, `FILE_DELETE`
- Shares: `SHARE_CREATE`, `SHARE_UPDATE`, `SHARE_REVOKE`
- Share links: `LINK_CREATE`, `LINK_ACCESS`, `LINK_REVOKE`
- Security & admin: `INTEGRITY_FAILURE`, `ACCESS_DENIED`, `ADMIN_ROLE_CHANGE`, `ADMIN_BAN_USER`

---

## 8. Frontend Integration Notes

- **Auth vs. App API:** Call `/api/auth/*` through `authClient` (`client/lib/auth-client.js`), never manually via Axios. Call all other `/api/*` endpoints through `api` (`client/lib/axios.js`).
- **Reading error messages:** For Axios calls, read `err.response?.data?.error` with a generic fallback message. For `authClient` calls, inspect the returned `{ error }` object (`error.message`).
- **Handling `401`:** Redirect unauthenticated users to `/login` preserving `state.from`.
- **Handling `404` on files:** Treat `404` as "file not found or you no longer have access" (never assume existence).
- **Handling `413`:** Show a clear message that the 10 MB upload limit was exceeded.
- **Handling `429`:** Show a temporary cooldown message asking the user to retry shortly.
- **Multipart uploads:** Pass a `FormData` instance with field name `"file"` directly to `api.post("/files", formData)`; do not manually set `Content-Type: multipart/form-data` without the boundary.
- **Binary downloads:** Pass `{ responseType: "blob" }` to `api.get(...)` and revoke created object URLs after triggering download.
