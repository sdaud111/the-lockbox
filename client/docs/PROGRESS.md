# The Lockbox — Frontend Progress

Checkbox tracker for the **frontend** (`client/`). Synchronized with [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md) and [REQUIREMENTS.md](./REQUIREMENTS.md).

Phases **T** and **0** are complete. Phase **1** was backend-only. The frontend API flows for Phases **2–6** are integrated. Manual verification with the configured database, storage bucket, and OAuth provider is pending.

---

## Phase Summary

| Phase | Scope                                            | Status                  | Notes                                                                   |
| ----- | ------------------------------------------------ | ----------------------- | ----------------------------------------------------------------------- |
| T     | Tooling (Vitest, RTL, ESLint, root Oxfmt)        | ✅ Complete             | Test harness, `useAuth.js` split, initial route/auth/theme tests        |
| 0     | Auth redirects & `VITE_API_URL` env              | ✅ Complete             | `Login`, `Signup`, `GoogleLoginButton`, `lib/env.js`                    |
| 1     | Audit logging foundation                         | ➖ Backend Only         | No frontend changes required                                            |
| 2     | File upload UI (FR-04)                           | 🟡 Verification pending | Multipart upload, button spinner, and centered confirmation             |
| 3     | File dashboard & verify integrity (FR-06/11)     | ✅ Integrated           | Owned files, metadata, downloads, delete confirmation, and verification |
| 4     | Share dialog & "Shared with me" (FR-07/08/10)    | ✅ Integrated           | Recipient permissions and browser-native previews                       |
| 5     | Share links UI & `/share/:token` page (FR-09/10) | ✅ Integrated           | Expiring links, one-time URL copy, link counts, and public share page   |
| 6     | Profile, Activity & Admin pages (FR-03/12/13)    | ✅ Integrated           | Profile editing, personal activity, and administrator tools             |
| 7     | Cleanup & final verification                     | 🟡 Verification pending | Removed redundant dependencies and starter files                        |

---

## Functional Requirements Checklist (Frontend)

- [x] **FR-01: User Registration and Authentication** — `Login.jsx`, `Signup.jsx`, and `GoogleLoginButton.jsx` implemented and tested.
- [x] **FR-02: Session Management** — `AuthContext`, `useAuth()`, `ProtectedRoute`, `AdminRoute`, and `SignoutButton` implemented and tested.
- [x] **FR-03: User Profile Management** — Profile shows file totals and recent sharing, edits display names, and changes passwords for credential accounts.
- [x] **FR-04: File Upload** — Home sends multipart uploads and shows the result in a dialog.
- [x] **FR-05: Secure File Storage (Client Boundary)** — No direct Supabase Storage access or keys in client code; all file operations route through backend `/api/*`.
- [x] **FR-06: File Management** — Owners can list, download, verify, and delete files.
- [x] **FR-07: File Sharing** — Owners can share by email. Recipients see active shares on All Files.
- [x] **FR-08: Sharing Permissions** — View and download permissions control the available actions. Preview tabs render supported images, text, CSV, PDF, Word, Excel, and PowerPoint files.
- [x] **FR-09: Expiring Share Links** — Owners can create and copy expiring links. Public links open at `/share/:token`.
- [x] **FR-10: Access Revocation** — Owners can revoke recipient and link access.
- [x] **FR-11: File Integrity Verification** — Users can copy SHA-256 values and run on-demand integrity checks from My Files.
- [x] **FR-12: Audit Logging** — Activity shows paginated account events, incoming grants and revocations, and link and share expiries.
- [x] **FR-13: Administrative Functionality** — Admin supports account roles and bans and filters the system audit log.

---

## Security & UX Checklist (Frontend)

- [x] No secrets stored in `VITE_*` env vars; `lib/env.js` validates `VITE_API_URL`.
- [x] Credentials enabled on both `authClient` and `api` (`withCredentials: true`).
- [x] Open-redirect protection on `Login.jsx` `state.from` path validation.
- [x] Client route guards (`ProtectedRoute`, `AdminRoute`) implemented for UX (server remains authoritative).
- [x] Consistent error UX for `401`, `404`, `413`, `429`, and integrity failures across file, share, link, and admin views.
- [x] One-time share link copy warning implemented (Phase 5).

---

## Detailed Phase Checklists

### Phase T: Tooling ✅ Complete

- [x] Vitest + React Testing Library + user-event + jsdom (`vitest.config.js`, `src/test/setup.js`)
- [x] Initial tests (`ProtectedRoute`, `AdminRoute`, `AuthContext`, `SignoutButton`, `ThemeToggle`)
- [x] Codebase formatted with shared root Oxfmt config
- [x] ESLint errors fixed (`useAuth` and context moved to `src/context/useAuth.js`)

### Phase 0: Auth Fixes and Env Configuration ✅ Complete

- [x] Profile is the default after signup and login
- [x] Email and Google sign-in honor the validated return path from a protected route
- [x] Added `lib/env.js` (`VITE_API_URL`) and `.env.example`
- [x] Verified public pages and the temporary notice for backend routes without `VITE_API_URL` in `src/App.test.jsx`
- [x] Added the Vercel SPA rewrite and verified a nested share link refresh in the local production preview
- [x] Added tests (`Login.test.jsx`, `Signup.test.jsx`, `GoogleLoginButton.test.jsx`, `lib/env.test.js`)

### Phase 1: Audit Logging Foundation ➖ Backend Only

- No frontend tasks in this phase.

### Phase 2: File Upload UI

- [x] Build the file picker and validation on `Home.jsx`
- [x] Connect the upload form to `api.post("/files", formData)`
- [x] Show validation/error messages (`400`, `401`, `413`, `429`, `500`)
- [x] Show a confirmation dialog and offer a copy action for the stored `sha256` digest in My Files
- [x] Add Vitest + RTL integration tests
- [ ] Verify live upload against a configured backend and Supabase Storage

### Phase 3: File Dashboard and Integrity Verification

- [x] List owned files below the upload form in `Home.jsx`
- [x] Implement download action (`responseType: "blob"` + `URL.revokeObjectURL`)
- [x] Implement delete action with confirmation dialog
- [x] Implement "Verify integrity" action (`POST /api/files/:id/verify`) with status display
- [x] Add Vitest + RTL tests

### Phase 4: User-to-User Sharing and Permissions UI

- [x] Access settings per owned file (email, `view`/`download`, optional expiry, generic response)
- [x] Edit permission/expiry and revoke controls for existing shares
- [x] List active incoming shares on All Files with the permitted preview and download controls
- [x] Add Vitest + RTL tests

### Phase 5: Expiring Share Links UI

- [x] Link management in file access settings (`1h`/`24h`/`7d` presets, one-time URL copy + warning, revoke)
- [x] Public `/share/:token` and `/s/:token` routes (`SharedLink.jsx`) outside `ProtectedRoute`
- [x] Handle `404` (invalid/expired/revoked) and `429` (rate limit) states
- [x] Add Vitest + RTL tests

### Phase 6: Profile, Activity and Admin Pages

- [x] Display signed-in account details on the protected `/profile` page
- [x] Add profile editing and password changes (`authClient.updateUser`, `authClient.changePassword`)
- [x] `/activity` page (paginated own audit events)
- [x] `/admin` page (user table with role/ban/unban + filterable audit log table)
- [x] Add nav links in `src/config/siteContent.js` / `Navbar.jsx`
- [x] Add Vitest + RTL tests

### Phase 7: Cleanup and Final Verification 🟡 In progress

- [x] Keep the light and dark mode toggle with one red accent across the site
- [x] Open a support email draft with the visitor's message and reply address on both contact forms
- [x] Remove duplicate `react-router` dependency from `client/package.json`
- [x] Run `npm test`, `npm run lint`, `npm run build` in `client/`, and root `npm run format:check`
- [ ] Complete manual end-to-end UX, theme, accessibility, and integration checks
