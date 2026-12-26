# The Lockbox — Project Description & Reference Guide

**The Lockbox** is a university Information Security web application for encrypted file storage, controlled sharing, integrity verification, and security auditing. It is built around a simple practical question: _how can file owners stay in control of sensitive files even after sharing them?_ Rather than relying on a single safeguard, the platform applies defense-in-depth protections across the entire file lifecycle—from authenticated upload and encrypted storage to safe previewing, permissioned sharing, revocation, and append-only audit logging.

---

## 1. Project Overview

### Problem Statement

Conventional file-sharing methods such as email attachments, unencrypted cloud folders, and permanent public links expose sensitive data to several common risks:

- **Loss of control after sharing:** Once a file is sent or linked, owners often cannot easily downgrade permissions, set short expiration windows, or revoke access immediately.
- **Unprotected files at rest:** Storing files in plaintext means anyone who gains unauthorized access to the storage bucket or backups can read the contents directly.
- **Undetected tampering or corruption:** Without cryptographic verification, recipients and owners have no reliable way to confirm that a stored or downloaded file still matches what was originally uploaded.
- **Privacy leaks and enumeration:** Poorly designed sharing systems can accidentally reveal whether a user email is registered or whether a private file identifier exists.
- **Limited accountability:** Without structured, tamper-resistant logs, users and administrators cannot track who accessed, shared, modified, or attempted to access resources.

### Purpose

The Lockbox provides a secure, full-stack file-sharing platform that demonstrates practical, real-world Information Security mechanisms in an accessible web workspace. Every sensitive decision—authentication, authorization, validation, encryption, decryption, integrity checking, and auditing—is enforced on the server side rather than trusted to the browser.

### Objectives

- Authenticate users securely using salted password hashing and Google OAuth, backed by server-side sessions and role-based access control (standard users and administrators).
- Protect all stored files at rest using authenticated envelope encryption inside a private cloud storage bucket accessible only through the backend.
- Detect accidental corruption or deliberate tampering using both authenticated encryption tags and SHA-256 cryptographic checksums.
- Give file owners fine-grained sharing controls (view-only vs. download permissions, expiration times, and immediate revocation) for both registered recipients and temporary public links.
- Reduce attack surface through strict file-content validation, sandboxed document previews, layered rate limiting, hardened browser headers, and anti-enumeration responses.
- Maintain an append-only security audit trail that supports both personal user transparency and system-wide administrative oversight.

### Key Features

#### Implemented Features

- **Authentication & Sessions:** Email/password sign-up and sign-in, Google OAuth sign-in, server-backed session cookies, and safe return-path redirection after login.
- **Profile & Account Controls:** Overview of uploaded, shared, and received file counts; recent file lists; display-name updates; and password changes for email/password accounts (which automatically end other active sessions).
- **Validated & Encrypted File Upload:** Single-file uploads up to 10 MB with drag-and-drop selection, optional local pre-upload preview, base-filename renaming, content validation, and initial access choice (private, share with a registered user, or generate an expiring link).
- **Private Encrypted Cloud Storage:** Every uploaded file is encrypted before storage and kept in a private cloud bucket under opaque identifiers, never exposed directly to browsers.
- **Owned File Workspace:** Dashboard to list owned files, inspect metadata, copy the stored SHA-256 checksum, run on-demand integrity verification, manage sharing, preview, download, and permanently delete files.
- **User-to-User Sharing:** Share owned files by recipient email with `view` or `download` permissions, optional future expiration, permission/expiry editing, immediate revocation, and a dedicated "Shared with me" list for recipients.
- **Expiring Public Share Links:** Create temporary, unauthenticated links with `view` or `download` permissions and mandatory expiration presets (1 hour, 24 hours, or 7 days). Each raw link is shown only once on creation, tracks combined preview/download accesses, and can be revoked early.
- **Sandboxed In-Browser Preview:** Safely preview 10 supported file types (common images, PDFs, plain text, CSV, and modern Office documents) without granting download access on view-only shares.
- **Personal Activity History:** Paginated timeline showing the user's own security events, incoming share grants/updates/revocations (without exposing the sender's network details), and elapsed share/link expirations.
- **Administrator Console:** Role-protected dashboard for searching users by email, changing user roles, banning/unbanning accounts, and filtering system-wide audit logs by user, action type, and date range.
- **Interface Preferences:** Light/dark appearance toggle and selectable accent color themes.

#### Planned, Incomplete, or Placeholder Items

- **Selectable Encryption Options:** The upload form displays an encryption selector, but it is currently fixed to AES-256-GCM. Support for choosing among multiple encryption options is planned.
- **Email Verification & Password-Reset Delivery:** The authentication framework and database include verification support and rate limits for password-reset requests, but outbound email delivery and verification workflows are not currently wired up.
- **Contact Form Submission:** The Contact page opens a pre-filled draft in the visitor's local email client rather than submitting messages through the backend.
- **Transfer Demo Video:** The Services page contains a placeholder terminal frame reserved for a planned transfer demo video.
- **Decorative Landing Badge:** The landing page hero shows an illustrative "Example verification record" badge for visual presentation; real file verification relies strictly on SHA-256 and AES-256-GCM.
- **Final Frontend Cleanup & Live Verification:** Removing a redundant router package dependency and completing full live end-to-end verification against configured cloud services (database, storage bucket, and Google OAuth) remain pending.

---

## 2. Technology Stack

| Layer                 | Technology                                                                             | Role in the System                                                                                                                                                                                                       |
| :-------------------- | :------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Frontend**          | React 19 & Vite 8                                                                      | Component-based single-page web interface, fast development server, and optimized production bundling.                                                                                                                   |
| **Frontend**          | React Router                                                                           | Client-side navigation across public pages, protected workspaces, public share links, and administrator views.                                                                                                           |
| **Frontend**          | Tailwind CSS 4                                                                         | Responsive layout styling, accessible contrast states, light/dark themes, and customizable accent palettes.                                                                                                              |
| **Frontend**          | Axios & Better Auth Client                                                             | Credentialed communication with the backend API and synchronized authentication/session state in React.                                                                                                                  |
| **Frontend**          | Document Preview Libraries (`@files-preview-app/preview-file`, PDF.js, `pptx-preview`) | In-browser rendering of PDFs (on canvas) and Word, Excel, PowerPoint, text, CSV, and image files (inside a sandboxed viewer).                                                                                            |
| **Backend**           | Node.js (with built-in Cryptography module)                                            | Runtime environment and native cryptographic primitives for AES-256-GCM encryption, SHA-256 hashing, random token generation, and constant-time comparison.                                                              |
| **Backend**           | Express 5                                                                              | HTTP application server, ordered security middleware pipeline, routing, and centralized sanitized error handling.                                                                                                        |
| **Backend**           | Better Auth                                                                            | Email/password authentication (scrypt password hashing), Google OAuth integration, database-backed session cookies, built-in burst rate limiting, and admin user-management plugin.                                      |
| **Backend**           | Drizzle ORM & PostgreSQL Driver                                                        | Type-safe relational queries, schema definition, and versioned SQL migrations.                                                                                                                                           |
| **Backend**           | Multer & `file-type`                                                                   | Bounded in-memory handling of single multipart file uploads and magic-byte inspection to verify true file formats.                                                                                                       |
| **Backend**           | Helmet, CORS & `express-rate-limit`                                                    | Security HTTP headers, origin-restricted credentialed cross-origin rules, and layered per-IP rate limiting.                                                                                                              |
| **Backend**           | Supabase JavaScript SDK                                                                | Server-only client for storing, retrieving, and deleting encrypted file objects in private cloud storage.                                                                                                                |
| **Data & Storage**    | PostgreSQL (Supabase-hosted)                                                           | Relational database storing users, sessions, file metadata, wrapped encryption keys, sharing records, hashed link tokens, and append-only audit logs (supports verified TLS connections with a provider CA certificate). |
| **Data & Storage**    | Supabase Storage (Private Bucket)                                                      | Isolated cloud object storage holding only encrypted file ciphertext with no public access or direct browser URLs.                                                                                                       |
| **Testing & Quality** | Node Test Runner & Supertest (Backend); Vitest & React Testing Library (Frontend)      | Automated unit, cryptographic tamper, security hardening, and UI/API integration tests.                                                                                                                                  |
| **Testing & Quality** | ESLint & Oxfmt                                                                         | Static linting and consistent formatting across the repository.                                                                                                                                                          |

---

## 3. System Architecture

The Lockbox follows a **decoupled three-tier client–server architecture** with a strict security boundary at the backend API.

```text
+-----------------------------------+        Google OAuth
|         Browser / Client          | <------------------------+
|    React Single-Page App (SPA)    |                          |
|  UI, Route Guards, Local Preview, |                          |
|     Sandboxed Document Viewer     |                          |
+-----------------+-----------------+                          |
                  |  HTTPS (Credentials / Cookies)             |
                  v                                            |
+-----------------------------------+                          |
|    Express Backend API Server     | -------------------------+
|   (Application & Security Gate)   |
|                                   |
|  1. Security Headers & CORS       |
|  2. Layered Rate Limiters & IP    |
|  3. Authentication & RBAC         |
|  4. Input & File Content Checks   |
|  5. Encryption, Decrypt & Verify  |
|  6. Authorization & Audit Logging |
+--------+-----------------+--------+
         |                 |
   TLS   |                 |   Service Credentials (Server-Only)
         v                 v
+-----------------+  +----------------------+
|   PostgreSQL    |  |   Supabase Storage   |
|    Database     |  |   (Private Bucket)   |
| Users, Sessions |  |                      |
| Keys, Metadata, |  | Encrypted Ciphertext |
| Shares, Links,  |  |  Under Opaque Paths  |
|   Audit Logs    |  |                      |
+-----------------+  +----------------------+
```

### Major Components

1. **Client Tier (React SPA):** Renders the public landing pages, authentication screens, file workspace, access-management UI, public share-link viewer, activity log, and admin panel. Client-side route guards improve navigation experience, but the client never holds encryption keys or cloud storage credentials and is never trusted for security decisions.
2. **Backend Tier (Express API):** Acts as the sole gatekeeper for all data and files. It is structured into clear responsibilities:
   - **Middleware Layer:** Enforces security headers, CORS restrictions, rate limits, trusted client IP resolution, session authentication, administrator authorization, parameter validation, upload bounds, and safe error formatting.
   - **Application Controllers & Routes:** Coordinate user requests for files, user shares, public share links, activity/audit logs, and administrative views without embedding low-level storage or cryptographic logic.
   - **Domain Services:** Encapsulate reusable core logic for envelope encryption and hashing, file-type validation, centralized access evaluation, unified decrypt-and-verify retrieval, private cloud storage calls, and redacted audit logging.
3. **Data & Storage Tier:** Separates structured security state (PostgreSQL) from raw binary payloads (private Supabase Storage). Even if the object storage bucket were exposed on its own, its contents would remain unreadable ciphertext without the database metadata and the backend's master key.

### Key Design Decisions and Rationale

- **Backend as the sole storage gateway:** Browsers never communicate directly with Supabase Storage and never receive signed cloud URLs. Because stored objects are encrypted and every access must be authorized, decrypted, integrity-checked, and logged, mediating all transfers through the backend prevents unauthorized bypassing of controls.
- **Deliberate middleware ordering:** Security headers and CORS run _before_ rate limiters so that even blocked or error responses carry hardened headers and remain readable by the legitimate frontend. Authentication rate limits and trusted client-IP normalization run _before_ the authentication handler so brute-force protection applies uniformly. Private API responses disable browser caching, and the central error handler sits last to ensure internal stack traces or database details never leak to clients.
- **Fail-fast configuration validation:** The backend validates all required secrets, URLs, database settings, proxy hop counts, and the 32-byte master encryption key once at startup. In production mode, HTTPS is strictly required for frontend, backend, and storage origins. This prevents the server from running silently with weak or misconfigured settings.
- **Session-scoped client read caching:** The frontend briefly caches authenticated reads per active user session and refreshes affected views after mutations. This reduces redundant network requests while keeping public share-link reads strictly isolated from signed-in account state.

---

## 4. Core Functionality & User Workflows

### Authentication & Account Management

Users can register with email and password or sign in with Google. Protected pages redirect unauthenticated visitors to login and validate any saved return path against the same website origin to block open-redirect attacks. Inside the **Profile** page, users view file totals (uploaded, shared, and received), browse recent files, update their display name, and—for email/password accounts—change their password while automatically signing out all other active sessions.

### File Upload, Validation, Encryption & Storage

1. **Selection & Pre-Upload Checks:** The user selects or drags a single file (up to 10 MB), may preview supported types locally in a dialog, can rename the file stem while keeping its extension, and chooses initial access: private, shared with a specific email, or shared via an expiring link.
2. **Server-Side Validation:** The backend checks that the upload is non-empty, within the 10 MB cap, uses a sanitized filename without directory traversal or control characters, matches a 14-extension allowlist (13 MIME types), and passes real content inspection (binary magic-byte checks for documents and images; strict UTF-8 without null bytes for text and CSV files).
3. **Hashing & Envelope Encryption:** The server computes the SHA-256 checksum of the plaintext file, generates a fresh per-file encryption key and random initialization vectors, encrypts the file with AES-256-GCM, and wraps the per-file key using the server's master key.
4. **Storage & Atomic Cleanup:** Encrypted ciphertext is uploaded to the private storage bucket under an opaque owner-and-file identifier path. Metadata and wrapped key parameters are then saved to PostgreSQL. If saving metadata fails, the server deletes the newly uploaded ciphertext immediately so orphaned objects do not accumulate.
5. **Post-Upload Sharing (Optional):** If the user chose initial sharing on upload, the frontend performs the share-grant or link-creation step right after the encrypted upload succeeds, showing the result in a confirmation dialog (including a one-time URL receipt for new links).

### File Management & Deletion

In the workspace, owners can view all uploaded files, inspect metadata, copy a file's SHA-256 checksum, trigger on-demand integrity verification, open access management, preview, download, or delete files. When deleting a file, the backend removes the encrypted blob from cloud storage _first_ and only then deletes the database record. This order avoids leaving unreachable encrypted files behind if a transient storage error occurs. Deleting a file record automatically cascades to remove its shares and public links, while preserving historical audit entries.

### User-to-User Sharing

Owners share files with other registered users by entering an email address, choosing `view` or `download` permission, and optionally picking a future expiration date. The server blocks self-sharing and returns an identical, account-neutral confirmation message whether or not the entered email matches a registered account. Sharing again with a user who already had (or previously lost) access cleanly updates and reactivates that share record. Owners can edit permissions or expiration dates and revoke access immediately at any time. Recipients see only active (non-revoked, non-expired) shares under "Shared with me" alongside the sender's name, granted permission, and any expiration timestamp.

### Expiring Public Share Links

Owners can generate shareable links for users without accounts by choosing a permission (`view` or `download`) and a mandatory expiration preset: **1 hour**, **24 hours**, or **7 days**. The raw link URL is returned **once** at creation—because only a cryptographic hash of the token is stored, the server cannot display it again later. Each link tracks its combined preview and download access count and can be revoked early by the owner. Opening an active link displays safe file metadata along with allowed preview or download actions; invalid, expired, or revoked links always display the same generic unavailable message.

### File Preview

Authorized users (owners, active share recipients, and valid public link visitors) can preview supported files in a dedicated tab. Previews are strictly limited to 10 safe formats: JPEG, PNG, WebP, GIF, PDF, plain text, CSV, DOCX, XLSX, and PPTX. Legacy binary Office formats (`.doc`, `.xls`, `.ppt`) can still be uploaded and downloaded, but are intentionally excluded from inline preview. On delivery, the backend fetches, decrypts, and verifies the file, returning it with non-caching and sandbox security headers. On the frontend, PDFs render via canvas while HTML-based Office, text, CSV, presentation, and image previews render inside a script-disabled sandboxed frame with embedded link navigation blocked and built-in download/print/copy toolbar controls hidden.

### File Download & On-Demand Integrity Verification

Downloads are restricted strictly to file owners and active recipients or public links with `download` permission; `view`-only access is rejected server-side. For every download, the backend retrieves the ciphertext, unwraps the per-file key, decrypts the content while verifying GCM authentication tags, checks the plaintext SHA-256 digest in constant time, records an audit entry, and sends the file as a safe attachment using a sanitized filename. Owners can also run an **on-demand verification** check from the dashboard, which executes the same retrieve, decrypt, and checksum pipeline without sending the file bytes back.

### Activity History & Administration

- **Personal Activity Feed:** Signed-in users view a paginated log combining their own actions, incoming share grants/updates/revocations addressed to them (with the other party's private IP address and browser details stripped), and elapsed expiration entries computed at read time for expired shares and links.
- **Administrator Console:** Accessible exclusively to users with the `admin` role. Administrators can search accounts by email, promote or demote roles between standard user and admin, ban or unban accounts (while preventing self-demotion or self-banning), and query system-wide audit logs filtered by user ID, action type, and UTC date range.

---

## 5. Security Implementation

### Encryption at Rest (Envelope Encryption)

The Lockbox protects stored files using **AES-256-GCM envelope encryption**, a standard industry pattern that combines strong confidentiality with built-in authentication:

1. For each uploaded file, the server generates a **unique 256-bit Data Encryption Key (DEK)** and a **fresh 96-bit random initialization vector (IV)**.
2. The file contents are encrypted with the DEK, producing ciphertext and a **128-bit GCM authentication tag**.
3. The DEK itself is encrypted ("wrapped") using the server's **256-bit Master Key / Key Encryption Key (KEK)** with its own separate random IV and authentication tag.
4. Only the encrypted ciphertext goes to cloud storage, while the wrapped DEK, IVs, and authentication tags stay in PostgreSQL.

**Why envelope encryption?** Each file is cryptographically isolated with its own key and nonce, eliminating key-reuse risks. It also enables future master-key rotation by re-wrapping small DEKs instead of decrypting and re-encrypting every stored file. Once encryption or decryption finishes, the plaintext DEK buffer is explicitly wiped to zeroes in memory.

### Key Management & Secret Protection

- The master KEK is supplied via server environment configuration as a base64-encoded 32-byte key and is strictly validated at startup (without ever echoing secret values in errors).
- Database responses returned to clients intentionally omit wrapped keys, IVs, authentication tags, and cloud storage paths.
- In production mode, HTTPS is enforced across the frontend, backend, and storage URLs, and PostgreSQL connections support certificate-authority verification to prevent man-in-the-middle interception.

### File Integrity Protection

Integrity is enforced at **two independent layers** whenever a file is downloaded, previewed, or verified on demand:

1. **Authenticated Decryption:** AES-256-GCM verifies the authentication tag on both the wrapped DEK and the file ciphertext. Any altered bit in the stored blob, wrapped key, IV, or tag causes decryption to fail immediately.
2. **SHA-256 Digest Verification:** The plaintext SHA-256 checksum recorded at upload is recomputed after decryption and compared against the stored digest using a **constant-time comparison** to prevent timing side-channel leaks.

If encryption metadata is missing, decryption fails, or the hash does not match, the request is aborted with a generic integrity failure message and logged as a security event.

### Authentication & Session Security

- **Password Storage:** Better Auth hashes user passwords using `scrypt` (a memory-hard password hashing algorithm) and enforces an 8–128 character length range.
- **Session Cookies:** Sessions are stored in PostgreSQL and referenced via HttpOnly cookies (marked secure over HTTPS in production), preventing client-side scripts from reading session tokens. Signing out deletes the session record on the server.
- **Active Ban Enforcement:** Every protected backend request checks whether the user has an active permanent or unexpired temporary ban, immediately revoking access even if a session cookie still exists.
- **Session Revocation on Password Change:** Updating a password automatically revokes all other active sessions for that account.

### Authorization, RBAC & Anti-Enumeration

- **Centralized Access Control:** Every file operation passes through a single server-side access check that resolves the caller's role as `owner`, `download`, `view`, or none—checking ownership first and then active (non-revoked, non-expired) shares.
- **Resource Hiding:** Unauthorized attempts to access existing files, shares, or links return a uniform **"Not found"** response instead of "Forbidden," preventing attackers from confirming whether an identifier exists. When the resource exists, the denied attempt is still recorded in the audit log.
- **Account Anti-Enumeration:** Sharing a file by email always returns the same generic confirmation message regardless of whether the target email is registered.
- **Server-Side RBAC:** Administrator routes strictly verify that the authenticated user's role equals `admin` (missing or blank roles are always treated as non-admin).

### Public Share Link Security

- Link tokens contain **256 bits of cryptographic randomness**, encoded safely for URLs.
- Only the **SHA-256 hash** of the token is stored in PostgreSQL, so even a database leak does not expose usable live share links.
- Links require an expiration window capped at 7 days, support immediate soft revocation, validate token format without leaking format-based clues, set non-caching headers, apply `no-referrer` metadata on public pages (preventing token leakage via browser referrer headers), and atomically verify active status when incrementing access counts.

### Input Validation & Preview Sandboxing

- Uploads are capped at 1 file and 10 MB per request, with strict limits on accompanying multipart fields and JSON request bodies (100 KB).
- Filenames are stripped of directory paths and control characters, truncated safely to 255 characters while preserving extensions, and rejected if empty or dot-only.
- File content is validated using magic bytes for binaries and strict UTF-8 decoding (rejecting null bytes) for plain text and CSV, blocking disguised executables or scripts.
- All route identifiers are validated as proper UUIDs before querying the database.
- Inline previews block active web formats (such as HTML, SVG, or JavaScript) and legacy binary Office formats, attach `nosniff` and restrictive Content Security Policy headers, and render inside a script-disabled frame on the client.

### Hardening & Auditability

- **Layered Rate Limiting:** Separate per-IP windows protect credential authentication (20 requests per 15 minutes, plus Better Auth's stricter 3 requests per 10 seconds burst limit), general API traffic (300 per 15 minutes), file uploads (30 per 15 minutes), and public share links (30 per 15 minutes).
- **Spoof-Resistant Client IPs:** The backend requires an explicit numeric reverse-proxy hop count (defaulting to zero and rejecting permissive boolean settings) and overwrites untrusted forwarded headers before authentication processing so rate limiters and audit logs record accurate client addresses.
- **Hardened Responses & Safe Errors:** Helmet sets standard protective HTTP headers on every response (including errors and rate-limit replies), private API routes disable caching, CORS restricts credentialed access strictly to the configured frontend origin, and errors return generic status text without exposing stack traces or internal details.
- **Append-Only, Redacted Audit Logging:** The system records 19 distinct security event types covering authentication, uploads (accepted and rejected), downloads, previews, deletions, shares, links, integrity failures, denied access, and admin role/ban actions. Logged context recursively redacts passwords, tokens, secrets, keys, IVs, authentication tags, and binary buffers, and audit write failures never crash or interrupt user requests.

---

## 6. Database Design

The relational PostgreSQL database is managed with Drizzle ORM and versioned SQL migrations. It consists of **8 tables** and **2 enumerated types** (`share_permission` with `view`/`download`, and `audit_action` with 19 security event categories), cleanly separated into identity/authentication tables and application/security tables.

### Important Entities

| Entity           | Purpose                                                | Key Stored Attributes                                                                                                                                                                                      |
| :--------------- | :----------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **User**         | Account identity and privilege state.                  | Unique ID, name, unique email, verification flag, role (`user`/`admin`), ban status, ban reason, ban expiry, timestamps.                                                                                   |
| **Session**      | Active authenticated browser sessions.                 | Unique ID, user reference, unique session token, expiry timestamp, client IP address, user agent, timestamps.                                                                                              |
| **Account**      | Linked sign-in methods per user.                       | Unique ID, user reference, provider ID (credential or Google), hashed password (for email/password) or OAuth tokens, expiry fields.                                                                        |
| **Verification** | Verification token storage provisioned by Better Auth. | Unique ID, identifier, value, expiry timestamp (schema present; email verification workflow not currently active).                                                                                         |
| **Files**        | Encrypted file metadata and key-wrapping envelope.     | UUID, owner reference, sanitized original filename, MIME type, byte size, unique opaque storage path, 64-char SHA-256 digest, encryption flag, file IV/auth tag, wrapped DEK, key IV/auth tag, timestamps. |
| **File Shares**  | Direct user-to-user access grants.                     | UUID, file reference, recipient user reference, grantor user reference, permission (`view`/`download`), optional expiry, soft-revocation timestamp, timestamps. Unique per `(file, recipient)`.            |
| **Share Links**  | Expiring unauthenticated public links.                 | UUID, file reference, creator user reference, unique 64-char SHA-256 token hash, permission (`view`/`download`), required expiry, soft-revocation timestamp, access counter, creation timestamp.           |
| **Audit Logs**   | Append-only security event history.                    | UUID, nullable actor user reference, action enum, resource type, resource ID, success flag, IP address, user agent, redacted JSON metadata details, timestamp.                                             |

### Entity Relationships

```text
user (1) ----< (N) session
user (1) ----< (N) account
user (1) ----< (N) files          [owns]
user (1) ----< (N) file_shares    [grants & receives]
user (1) ----< (N) share_links    [creates]
user (1) ----< (N) audit_logs     [nullable actor; preserved on delete]

files (1) ---< (N) file_shares    [cascade delete]
files (1) ---< (N) share_links    [cascade delete]
```

_(The `verification` table stands independently for authentication verification tokens.)_

### Key Schema Design Decisions

- **Cascading cleanup on operational records:** Deleting a user removes their sessions, linked accounts, owned files, shares, and links; deleting a file removes its shares and share links automatically so no dangling access rules survive.
- **Forensic preservation for audit logs:** Deleting a user sets the log entry's actor reference to null rather than deleting the history, and audit entries intentionally have no foreign key to files, shares, or links. Security records therefore outlive deleted accounts and deleted files.
- **Soft revocation for access history:** Revoking a user share or share link sets a revocation timestamp rather than deleting the row. Access stops instantly while owners and activity timelines retain a clear record of past access.
- **Composite uniqueness and targeted indexing:** A unique constraint on file + recipient prevents duplicate share grants and enables clean reactivation. Indexes on owner + time, recipient + time, file + time, actor + time, action type, and timestamps keep paginated file lists, sharing lookups, and filtered admin audit searches fast.

---

## 7. Limitations and Future Improvements

### Current Limitations

- **Environment-stored master key & no automated rotation:** The master KEK resides in a server environment variable rather than a dedicated Key Management Service (KMS) or Hardware Security Module (HSM). Losing or replacing the key without re-wrapping existing DEKs would make all stored files permanently unrecoverable.
- **Server-side (not zero-knowledge) encryption:** Because the backend validates, encrypts, decrypts, and serves file previews, it temporarily handles plaintext file bytes in server memory during uploads, previews, and downloads. Users must trust the application server.
- **Non-DRM view-only access:** The `view` permission strictly blocks download endpoints and hides viewer download controls, but cannot stop a recipient from taking screenshots or capturing content displayed in their browser.
- **In-memory buffering & 10 MB single-file limit:** Uploads and decrypted transfers are buffered in Node.js memory, restricting uploads to one file at a time and a maximum size of 10 MB.
- **Single-process rate limiting:** Rate-limit counters are held in server memory, meaning they reset on restart and do not synchronize across multiple horizontally scaled server instances.
- **Minimal account-verification & password policy:** There is no active email verification flow, no password-reset email delivery, no multi-factor authentication (MFA), and no password complexity rules beyond the 8–128 character bounds.
- **Basic file organization & pending placeholders:** Files are stored in a flat list without folders, tags, or search; selectable encryption algorithms, backend contact submission, and the transfer demo video remain planned/placeholder items; and final frontend cleanup and full live cloud verification are still open.

### Potential Future Improvements

- **External KMS / HSM & Key Rotation:** Move the master KEK into a managed KMS/HSM (such as AWS KMS, Google Cloud KMS, or HashiCorp Vault) with key versioning and background DEK re-wrapping for zero-downtime key rotation.
- **Optional End-to-End (Zero-Knowledge) Encryption:** Add a client-side encryption mode for highly sensitive files where the server stores only opaque ciphertext and never sees plaintext bytes or decryption keys.
- **Streaming & Multi-File Uploads:** Replace in-memory buffering with streaming AES-GCM encryption/decryption and chunked uploads to safely support larger files and batch transfers.
- **Distributed Rate Limiting:** Back rate limiters with a shared store such as Redis so limits persist across restarts and scale cleanly across multiple server instances.
- **Stronger Account Security:** Enable email verification, password-reset email flows, optional multi-factor authentication (authenticator apps or passkeys), and breached-password/strength checks.
- **Malware Scanning:** Scan uploaded files with an antivirus engine before encryption and storage to prevent sharing infected documents.
- **Usability, Governance & Watermarking:** Introduce folders, search/sorting, per-user storage quotas, exportable audit reports (CSV/JSON), automated retention/cleanup jobs for expired records, and optional dynamic watermarking on view-only previews.
