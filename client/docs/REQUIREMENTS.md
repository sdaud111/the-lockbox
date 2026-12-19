# The Lockbox — Frontend Requirements Specification

## 1. Overview & Objectives

The Lockbox is a university Information Security semester project demonstrating practical security mechanisms for uploading, storing, managing, and sharing files.

The frontend (`client/`) is responsible for providing a clear, responsive, and secure user interface for:

- User registration, login, Google OAuth, and logout.
- Profile management and personal activity history.
- File upload with size/type feedback and SHA-256 hash display.
- File management (list, download, delete confirmation, integrity verification).
- User-to-user sharing, permission management, and safe preview UX.
- Expiring share link creation/revocation and a public share-link page.
- Administrative user management and filterable audit log review.

## 2. User Roles

### 2.1 Registered User

- Register and log in via email/password or Google OAuth.
- Manage basic profile details (name, password for email accounts).
- Upload, list, download, verify integrity of, and delete personal files.
- Share personal files with other users and configure `view` / `download` permissions.
- Create, copy, and revoke expiring share links.
- View and (when permitted) download files shared with them.
- View their own activity/audit records.

### 2.2 Administrator

- Access the protected `/admin` workspace (UX guard via `AdminRoute`; enforced server-side).
- View users, change user roles, and ban/unban accounts.
- Filter and review system-wide audit logs.

## 3. Functional Requirements (Frontend Scope)

- **FR-01: User Registration and Authentication** — Provide `/signup`, `/login`, and Google OAuth sign-in button with clear loading and error states.
- **FR-02: Session Management** — Track active session via `AuthContext` / `useAuth()`, gate protected routes with `ProtectedRoute`, and support logout via `SignoutButton`.
- **FR-03: User Profile Management** — Provide a `/profile` page to view/edit display name (`authClient.updateUser`) and change password for email/password accounts (`authClient.changePassword`).
- **FR-04: File Upload** — Provide an upload form on `/home` using `api.post("/files", formData)` showing validation/size errors (`400`, `413`, `429`) and displaying the returned SHA-256 hash on success.
- **FR-05: Secure File Storage** — Never interact with Supabase Storage directly; route all file transfers exclusively through the backend API.
- **FR-06: File Management** — Replace the `/home` placeholder with a file dashboard displaying file metadata (name, size, date, SHA-256) with download, delete (with confirmation), and verify-integrity actions.
- **FR-07: File Sharing** — Provide a share dialog per owned file (recipient email, permission, optional expiry) and a "Shared with me" section on `/home`.
- **FR-08: Sharing Permissions** — Allow owners to configure `view` vs. `download` permissions and show inline preview controls for `view`-permitted files (noting "view-only" is not DRM).
- **FR-09: Expiring Share Links** — Provide link creation (`1h`, `24h`, `7d` presets), one-time link copy UX, and a public `/s/:token` page outside `ProtectedRoute`.
- **FR-10: Access Revocation** — Provide revoke buttons for existing user shares and active share links in the share dialog.
- **FR-11: File Integrity Verification** — Display stored SHA-256 hashes (so users can compare locally), provide a "Verify integrity" button calling `POST /api/files/:id/verify`, and clearly surface verification failures.
- **FR-12: Audit Logging** — Provide an `/activity` page displaying the user's own paginated audit events (`GET /api/audit-logs`).
- **FR-13: Administrative Functionality** — Replace the `/admin` placeholder with a user management table (role changes, ban/unban) and a filterable audit log table (`GET /api/admin/audit-logs`).

## 4. Security & UX Requirements

- Client route guards (`ProtectedRoute`, `AdminRoute`) are UX only — never assume client checks enforce authorization.
- Never place secrets in `VITE_*` env vars (they are embedded in the public client bundle).
- Never store or handle encryption keys in the browser.
- Always use cookie credentials (`authClient` and `api` with `withCredentials: true`).
- Validate redirect targets (e.g., `location.state?.from` in `Login.jsx` must be an in-app path starting with `/` and not `//`).
- Treat `404` on file/share/link endpoints as "not found or no longer accessible" without assuming resource existence.
- Display user-friendly messages for `401` (redirect to `/login`), `413` (10 MB limit), `429` (rate limit cooldown), and generic `500` errors.
- Warn users when a one-time share link token is displayed so they copy it immediately (it cannot be retrieved later).

## 5. Non-Functional Requirements

- **Usability:** Clear navigation, consistent dark/light styling, accessible form labels, loading spinners, and actionable error messages.
- **Maintainability:** Modular pages/components/hooks with colocated Vitest + React Testing Library tests and clean ESLint status.
- **Responsiveness:** Usable across desktop and mobile viewports.

## 6. Scope and Limitations

Out of scope:

- Real-time collaborative file editing.
- Client-side end-to-end encryption key management (encryption runs server-side per architecture).
- DRM guarantees for "view-only" previews (a user can always screenshot or save what their browser displays).
