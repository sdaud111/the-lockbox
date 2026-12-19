# The Lockbox — API Specification

> **Sync note:** This specification is mirrored in `../backend/docs/API_SPECIFICATION.md`. Keep both copies synchronized whenever endpoints, payloads, errors, rate limits, or statuses change.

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

### Authentication & CORS

- Authentication uses **HttpOnly session cookies** managed by Better Auth.
- `cors` allows only `CLIENT_URL` with `credentials: true`, so frontend requests must send credentials (`withCredentials: true`, already set on `api` and `authClient`).
- In production (`NODE_ENV=production`), `BETTER_AUTH_URL` and `CLIENT_URL` must use `https://` so cookies are marked `Secure`.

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

| Status | Meaning                                                                                                                              | Typical Body                                                        |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| `200`  | Request succeeded                                                                                                                    | Endpoint payload or binary stream                                   |
| `201`  | Resource created                                                                                                                     | Created resource JSON                                               |
| `204`  | Request succeeded with no body                                                                                                       | Empty                                                               |
| `400`  | Invalid input, malformed JSON, missing/invalid file upload, unsupported type, MIME mismatch, invalid UTF-8                           | `{ "error": "..." }`                                                |
| `401`  | Missing or expired session                                                                                                           | `{ "error": "Unauthorized" }`                                       |
| `403`  | Authenticated user lacks admin privilege (admin endpoints only)                                                                      | `{ "error": "You are not an admin" }`                               |
| `404`  | Unmatched route, or missing/unauthorized file, share, or link (returns `404` instead of `403` to avoid revealing resource existence) | `{ "error": "Not found" }`                                          |
| `413`  | Uploaded file exceeds 10 MB                                                                                                          | `{ "error": "File exceeds the 10 MB size limit" }`                  |
| `429`  | Rate limit exceeded                                                                                                                  | `{ "error": "Too many requests, please try again later." }`         |
| `500`  | Unexpected server error or file integrity check failure                                                                              | `{ "error": "Internal server error" }` (or generic integrity error) |

### Rate Limits

All limiters use per-IP counters and return IETF draft-8 `RateLimit` / `RateLimit-Policy` headers (`legacyHeaders: false`).

| Scope                                                                                                                                      | Limit                   | Notes                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------- | ---------------------------------------------------------- |
| Credential auth paths (`/api/auth/sign-in`, `/sign-up`, `/request-password-reset`, `/reset-password`, `/change-password`, `/change-email`) | `20 req / 15 min / IP`  | Express limiter (`createAuthLimiter`)                      |
| Better Auth built-in limiter (`/sign-in`, `/sign-up`, `/change-password`, `/change-email`)                                                 | `3 req / 10 s / IP`     | Enabled in all environments; uses `forwardTrustedClientIp` |
| General app API (`/api/*`)                                                                                                                 | `300 req / 15 min / IP` | Express limiter (`createApiLimiter`)                       |
| File upload (`POST /api/files`)                                                                                                            | `30 req / 15 min / IP`  | Express limiter (`createUploadLimiter`)                    |
| Public share links (`/api/public/links/*`)                                                                                                 | Strict per-IP limit     | **Planned — Phase 5**                                      |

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
| `POST`   | `/api/auth/admin/set-role`          | Admin                    | `authClient` | Available via Better Auth (UI & hooks — Phase 6) |
| `POST`   | `/api/auth/admin/ban-user`          | Admin                    | `authClient` | Available via Better Auth (UI & hooks — Phase 6) |
| `POST`   | `/api/auth/admin/unban-user`        | Admin                    | `authClient` | Available via Better Auth (UI & hooks — Phase 6) |
| `POST`   | `/api/files`                        | User                     | `api`        | **Implemented — Phase 2**                        |
| `GET`    | `/api/files`                        | User                     | `api`        | **Implemented — Phase 3**                        |
| `GET`    | `/api/files/shared-with-me`         | User                     | `api`        | Planned — Phase 4                                |
| `GET`    | `/api/files/:id`                    | Owner / Active share     | `api`        | **Implemented — Phase 3**                        |
| `GET`    | `/api/files/:id/download`           | Owner / `download` share | `api`        | **Implemented — Phase 3**                        |
| `GET`    | `/api/files/:id/preview`            | Owner / Any active share | `api`        | Planned — Phase 4                                |
| `POST`   | `/api/files/:id/verify`             | Owner                    | `api`        | **Implemented — Phase 3**                        |
| `DELETE` | `/api/files/:id`                    | Owner                    | `api`        | **Implemented — Phase 3**                        |
| `GET`    | `/api/files/:id/shares`             | Owner                    | `api`        | Planned — Phase 4                                |
| `POST`   | `/api/files/:id/shares`             | Owner                    | `api`        | Planned — Phase 4                                |
| `PATCH`  | `/api/shares/:id`                   | Owner                    | `api`        | Planned — Phase 4                                |
| `DELETE` | `/api/shares/:id`                   | Owner                    | `api`        | Planned — Phase 4                                |
| `GET`    | `/api/files/:id/links`              | Owner                    | `api`        | Planned — Phase 5                                |
| `POST`   | `/api/files/:id/links`              | Owner                    | `api`        | Planned — Phase 5                                |
| `DELETE` | `/api/links/:id`                    | Owner                    | `api`        | Planned — Phase 5                                |
| `GET`    | `/api/public/links/:token`          | Public (rate-limited)    | `api`        | Planned — Phase 5                                |
| `GET`    | `/api/public/links/:token/download` | Public (rate-limited)    | `api`        | Planned — Phase 5                                |
| `GET`    | `/api/audit-logs`                   | User                     | `api`        | Planned — Phase 6                                |
| `GET`    | `/api/admin/audit-logs`             | Admin                    | `api`        | Planned — Phase 6                                |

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
  callbackURL: `${window.location.origin}/home`,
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

### Admin User Management Endpoints — Available via Better Auth (UI & audit hooks Planned — Phase 6)

Requires an authenticated user with `role === "admin"`. Provided by Better Auth's `admin` plugin (`adminClient()` on frontend).

- **`GET /api/auth/admin/list-users`** — `authClient.admin.listUsers({ query: { limit, offset, searchValue } })`
- **`POST /api/auth/admin/set-role`** — `authClient.admin.setRole({ userId, role: "user" | "admin" })`
- **`POST /api/auth/admin/ban-user`** — `authClient.admin.banUser({ userId, banReason, banExpiresIn })`
- **`POST /api/auth/admin/unban-user`** — `authClient.admin.unbanUser({ userId })`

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

- **Auth:** Required (user)
- **Response `200`:** `{ "files": [ /* file metadata objects */ ] }`
- **Errors:** `401` unauthenticated

### `GET /api/files/shared-with-me` — Planned (Phase 4)

Lists files actively shared with the authenticated user (non-revoked, non-expired), including granted `permission` (`"view"` or `"download"`), expiry, and owner info.

- **Auth:** Required (user)
- **Response `200`:** `{ "files": [ /* shared file metadata objects */ ] }`

### `GET /api/files/:id` — **Implemented (Phase 3)**

Returns sanitized metadata (including `sha256`) for a single file. `:id` must be a valid UUID. Unauthorized access to an existing file logs `ACCESS_DENIED` while returning `404`.

- **Auth:** Owner (Phase 4 extends this to active shares)
- **Response `200`:** `{ "file": { /* sanitized file metadata */ } }`
- **Errors:** `400` `{ "error": "Invalid file ID" }`, `401` unauthenticated, `404` `{ "error": "Not found" }`

### `GET /api/files/:id/download` — **Implemented (Phase 3)**

Decrypts the stored ciphertext, verifies both the AES-GCM auth tag and plaintext SHA-256 (`timingSafeEqual`), and returns the plaintext bytes as an attachment. Audits `FILE_DOWNLOAD`, `ACCESS_DENIED` (if an existing file is requested without permission), or `INTEGRITY_FAILURE` on tampering/mismatch.

- **Auth:** Owner (Phase 4 extends this to active `download` shares; `view`-only shares return `404`)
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

### `GET /api/files/:id/preview` — Planned (Phase 4)

Same decrypt + verify pipeline as download, served with `Content-Disposition: inline` and a restrictive sandbox CSP header for safe types only (images, PDF, plain text). Audits `FILE_PREVIEW`.

- **Auth:** Owner or any active share (`view` or `download`)
- **Note:** `"view"` is an access-level distinction, not DRM.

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

## 5. User-to-User Sharing API (`Planned — Phase 4`)

All share management endpoints require the authenticated user to be the file owner (returns `404` otherwise).

### `GET /api/files/:id/shares` — Planned (Phase 4)

Lists shares for a file owned by the current user.

### `POST /api/files/:id/shares` — Planned (Phase 4)

Grants or updates (upserts) access for another registered user by email. Returns the same generic response whether or not the recipient email exists to limit account enumeration. Blocks sharing with self. Audits `SHARE_CREATE`.

**Request Body:**

```json
{
  "email": "recipient@example.com",
  "permission": "view",
  "expiresAt": "2026-12-31T23:59:59.000Z"
}
```

- `permission`: `"view"` or `"download"`
- `expiresAt`: optional ISO-8601 timestamp or `null` (no expiry)

### `PATCH /api/shares/:id` — Planned (Phase 4)

Updates an existing share's `permission` and/or `expiresAt`. Audits `SHARE_UPDATE`.

### `DELETE /api/shares/:id` — Planned (Phase 4)

Soft-revokes a share by setting `revokedAt` so history stays auditable. Access stops immediately. Audits `SHARE_REVOKE`.

---

## 6. Expiring Share Links API (`Planned — Phase 5`)

### `GET /api/files/:id/links` — Planned (Phase 5)

Lists expiring share links for an owned file. Returns metadata only (`id`, `permission`, `expiresAt`, `revokedAt`, `accessCount`, `createdAt`) — **never** the raw token.

### `POST /api/files/:id/links` — Planned (Phase 5)

Creates a share link with a 32-byte random base64url token. Stores only `SHA-256(token)` in Postgres and returns the raw `token` and share URL **once**. Audits `LINK_CREATE`.

**Request Body:**

```json
{
  "permission": "download",
  "expiresIn": "24h"
}
```

- `permission`: `"view"` or `"download"`
- `expiresIn`: preset `"1h"`, `"24h"`, or `"7d"` (capped at 7 days)

**Response `201 Created`:** Includes the one-time `token` / share URL plus link metadata.

### `DELETE /api/links/:id` — Planned (Phase 5)

Disables a share link by setting `revokedAt`. Audits `LINK_REVOKE`.

### `GET /api/public/links/:token` — Planned (Phase 5)

Public, strictly rate-limited endpoint returning metadata for a valid, non-expired, non-revoked share link. Returns `404` if invalid, expired, or revoked.

### `GET /api/public/links/:token/download` — Planned (Phase 5)

Public, strictly rate-limited endpoint that hashes `:token`, checks `revokedAt` / `expiresAt` / `permission`, runs the decrypt + integrity verification pipeline, increments `accessCount`, and audits `LINK_ACCESS`.

---

## 7. Audit Logs & Activity API (`Planned — Phase 6`)

`audit_logs` is append-only; no update or delete endpoints exist. Sensitive fields (`password`, `token`, `secret`, keys, IVs, auth tags, cookies, file content) and binary data are redacted server-side before storage.

### `GET /api/audit-logs` — Planned (Phase 6)

Returns the authenticated user's own activity records.

- **Auth:** Required (user)
- **Query params:** `page`, `limit`

### `GET /api/admin/audit-logs` — Planned (Phase 6)

Returns system-wide activity records across all users.

- **Auth:** Admin (`403` for non-admin users)
- **Query params:** `userId`, `action`, `from`, `to`, `page`, `limit`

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
