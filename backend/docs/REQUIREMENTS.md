# The Lockbox — Backend Requirements Specification

## 1. Overview & Objectives

The Lockbox is a university Information Security semester project demonstrating practical security mechanisms for uploading, storing, managing, and sharing files.

The backend (`backend/`) is responsible for:

- Secure authentication, OAuth integration, and DB-backed session management.
- Server-side authorization and role-based access control (RBAC).
- Strict upload validation, filename sanitization, and private encrypted storage.
- File integrity verification using AES-256-GCM authentication tags and SHA-256 hashes.
- Controlled user-to-user sharing, expiring share links, and immediate access revocation.
- Append-only audit logging of security-relevant events with sensitive-field redaction.
- Hardening controls including rate limiting, security headers, safe error responses, and fail-fast env validation.

## 2. User Roles (Enforced Server-Side)

### 2.1 Registered User

- Register and authenticate via email/password or Google OAuth.
- Manage profile details and active sessions.
- Upload, list, view metadata, preview, download, verify, and delete owned files.
- Share owned files with other registered users and configure `view` / `download` permissions.
- Create and revoke expiring share links for owned files.
- Access files shared with them according to active permissions.
- View their own audit activity records.

### 2.2 Administrator

- Hold `role === "admin"` (checked server-side via `authenticateAdmin` and Better Auth's `admin` plugin).
- List users, change user roles, and ban/unban accounts.
- Review system-wide audit logs with filtering and pagination.

## 3. Functional Requirements (Backend Scope)

- **FR-01: User Registration and Authentication** — Support email/password registration and login plus Google OAuth through Better Auth with secure password hashing.
- **FR-02: Session Management** — Maintain DB-backed HttpOnly cookie sessions and securely delete sessions on logout.
- **FR-03: User Profile Management** — Expose Better Auth profile update and password-change endpoints with rate limiting.
- **FR-04: File Upload** — Accept single multipart uploads up to 10 MB; validate non-empty payload, sanitized filename, extension allowlist, and magic-byte / UTF-8 content before storing.
- **FR-05: Secure File Storage** — Store encrypted ciphertext in a private Supabase Storage bucket using opaque UUID paths (`<ownerId>/<fileId>.enc`) accessed exclusively via the backend service-role key.
- **FR-06: File Management** — Provide endpoints to list owned files, inspect metadata, decrypt and download owned files, and delete both storage objects and database rows.
- **FR-07: File Sharing** — Allow file owners to share files with other registered users by email while limiting account enumeration and blocking self-sharing.
- **FR-08: Sharing Permissions** — Enforce `view` (metadata + safe inline preview) and `download` (includes attachment download) permissions on the backend.
- **FR-09: Expiring Share Links** — Generate high-entropy tokens stored only as SHA-256 hashes, enforce required expiry presets (`1h`, `24h`, `7d`), and serve public rate-limited metadata, download, and inline preview endpoints.
- **FR-10: Access Revocation** — Support soft revocation (`revoked_at`) of user shares and share links so access stops immediately while audit history remains intact.
- **FR-11: File Integrity Verification** — Compute and store plaintext SHA-256 on upload; verify AES-GCM tag and SHA-256 (constant-time `timingSafeEqual`) on download and on-demand via `POST /api/files/:id/verify`.
- **FR-12: Audit Logging** — Persist append-only records for auth, file, share, link, integrity, access-denied, and admin events without leaking passwords, tokens, keys, or file contents.
- **FR-13: Administrative Functionality** — Restrict user management and global audit log endpoints to `role === "admin"`, logging role changes and bans.

## 4. Security Requirements (§5)

### §5.1 Authentication

- Hash passwords securely (Better Auth scrypt default).
- Manage DB-backed HttpOnly cookie sessions (`Secure` in production over HTTPS).
- Require authentication middleware (`authenticate`) on all protected endpoints.

### §5.2 Authorization

- Users may only access files they own or hold an active share for; return `404` (not `403`) on unauthorized file/share/link access to avoid revealing resource existence.
- Administrative routes must require `authenticateAdmin` (`403` for non-admins).
- All file permissions and ownership checks must be enforced server-side.

### §5.3 Data Encryption

- Encrypt file contents at rest with AES-256-GCM envelope encryption (per-file DEK wrapped by `FILE_ENCRYPTION_KEY`).
- Protect data in transit with HTTPS/TLS in production (`config/env.js` enforces `https://` when `NODE_ENV=production`).
- Never expose master keys, DEKs, IVs, or auth tags in API responses or logs.

### §5.4 File Integrity

- Compute SHA-256 digests of plaintext at upload.
- Verify AES-GCM authentication tags and compare SHA-256 digests using `crypto.timingSafeEqual` on download and on-demand verification; record `INTEGRITY_FAILURE` on mismatch.

### §5.5 Input and File Validation

- Enforce upload size limits (10 MB, 1 file) and extension + magic-byte / UTF-8 validation.
- Sanitize filenames (basename only, strip control characters, max 255 chars, reject empty / `.` / `..`).
- Validate UUID route parameters, enums, email formats, and request body sizes (`100kb` JSON limit).

### §5.6 Additional Protections

- Apply rate limiting to credential auth routes, general `/api` routes, file uploads, and public share links (using trusted `req.ip`).
- Set security headers with `helmet` and restrictive sandbox CSP on inline previews.
- Return generic client error messages and never leak stack traces or internal database errors.
- Record important security-related events in `audit_logs`.

## 5. Non-Functional Requirements

- **Security:** Defense-in-depth across auth, authZ, encryption, validation, headers, rate limits, and logging.
- **Reliability:** Clean up orphaned storage objects when database metadata persistence fails; audit logging failures must never break user requests.
- **Maintainability:** Thin, modular `routes/` → `controllers/` → `services/` architecture with automated `node:test` + Supertest coverage.
- **Performance:** In-memory buffering capped at 10 MB keeps implementation simple and responsive for semester-project scope.

## 6. Scope and Limitations

Out of scope:

- Real-time collaborative editing.
- Large-scale enterprise storage management or streaming multi-GB uploads.
- Distributed infrastructure (in-memory rate limiters are acceptable for a single process).
- External KMS/HSM key management (master KEK lives in `FILE_ENCRYPTION_KEY`).

### Known Limitations

- **Environment-stored master key:** `FILE_ENCRYPTION_KEY` is stored in the server environment rather than an external KMS or HSM.
- **Irrecoverable key loss:** Losing or rotating `FILE_ENCRYPTION_KEY` without re-wrapping existing DEKs makes all stored files permanently unrecoverable.
- **Non-DRM `view` permission:** `"view"` enforces access control by blocking attachment download endpoints, but cannot prevent recipients from saving or screenshotting previewed content in the browser.
- **In-memory upload buffering:** Uploads are buffered in memory via Multer and capped at 10 MB per file (1 file per request).
- **Single-process rate limiters:** `express-rate-limit` counters live in process memory and reset on server restart.
- **Minimal password & verification policy:** No email verification flow or custom password complexity rules beyond Better Auth's built-in 8–128 character bounds.
