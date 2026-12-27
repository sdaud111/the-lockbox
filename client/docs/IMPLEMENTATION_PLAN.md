# The Lockbox — Frontend Implementation Plan

Phased frontend roadmap derived from [REQUIREMENTS.md](./REQUIREMENTS.md), [ARCHITECTURE.md](./ARCHITECTURE.md), and [API_SPECIFICATION.md](./API_SPECIFICATION.md).

## Current Frontend Status

| Functionality                                                               | Status                                               |
| --------------------------------------------------------------------------- | ---------------------------------------------------- |
| Tooling: Oxfmt (root), Vitest + RTL + jsdom, ESLint cleanup                 | ✅ Implemented (Phase T)                             |
| Auth redirects (`Login`, `Signup`, `GoogleLoginButton`), `VITE_API_URL` env | ✅ Implemented (Phase 0)                             |
| `AuthContext` / `useAuth`, `ProtectedRoute`, `AdminRoute`, `SignoutButton`  | ✅ Implemented                                       |
| Marketing pages and `MainLayout`                                            | ✅ Implemented                                       |
| Contact forms open a prefilled support draft in the visitor's email app     | ✅ Implemented                                       |
| Light and dark appearance with a single red accent in Settings              | ✅ Implemented                                       |
| `lib/axios.js` API client                                                   | 🟡 Used by the file, sharing, and activity screens   |
| File upload form on `Home` (FR-04)                                          | 🟡 Multipart upload integrated (Phase 2)             |
| File dashboard, download, delete, verify integrity (FR-06, FR-11)           | ✅ Integrated (Phase 3)                              |
| Share dialog, permissions, preview, "Shared with me" (FR-07, FR-08, FR-10)  | ✅ Integrated (Phase 4)                              |
| Expiring share link UI & public `/share/:token` page (FR-09, FR-10)         | ✅ Integrated (Phase 5)                              |
| Profile, Activity, and Admin pages (FR-03, FR-12, FR-13)                    | 🟡 Profile, activity, and admin integrated (Phase 6) |
| Dependency cleanup and final verification                                   | 🟡 Manual verification pending (Phase 7)             |

## Phase Dependencies

```
Phase T (tooling: Vitest + RTL + ESLint + Oxfmt)  ✅ done
   └─> Phase 0 (auth redirects + VITE_API_URL)  ✅ done
          ├─> Phase 1 (backend audit logging — no frontend work)  ➖
          └─> Phase 2 (upload form on Home)  [backend POST /api/files ready]
                 └─> Phase 3 (file dashboard + verify integrity)  [uses backend Phase 3]
                        ├─> Phase 4 (share dialog + Shared with me)  [uses backend Phase 4]
                        │      └─> Phase 5 (share links + /s/:token)  [uses backend Phase 5]
                        └─> Phase 6 (Profile, Activity, Admin pages)  [uses backend Phase 6 for audit tables]
                                                                └─> Phase 7 (cleanup + final verification)
```

---

## Phase T: Tooling — Formatting and Automated Testing ✅ Complete

- Configured Vitest, jsdom, `@testing-library/react`, `@testing-library/dom`, and `@testing-library/user-event` (`vitest.config.js` merging `vite.config.js`, `src/test/setup.js`).
- Added initial tests: `ProtectedRoute.test.jsx`, `AdminRoute.test.jsx`, `AuthContext.test.jsx`, `SignoutButton.test.jsx`, `ThemeToggle.test.jsx`.
- Formatted codebase with shared root Oxfmt config and fixed pre-existing ESLint errors (moved `AuthContext` and `useAuth` to `src/context/useAuth.js`).

**Applies to every phase:** add/update colocated Vitest + RTL tests mocking `useAuth`, `authClient`, or `api`; run `npm test` and `npm run lint` in `client/`; run `npx oxfmt --check` from repo root on changed files.

---

## Phase 0: Auth Fixes and Env Configuration ✅ Complete

- Open Profile after signup and as the default for email and Google sign-in. When login started at a protected route, return to its validated in-app path.
- Added `lib/env.js` reading/validating `VITE_API_URL` (used by `lib/auth-client.js` and `lib/axios.js`) and `.env.example`.
- Isolated the local API origin in `.env.development.local`. Production builds without a valid HTTPS backend origin keep public pages available and skip API requests.
- Google `callbackURL` uses `window.location.origin`.
- Tests: `Login.test.jsx`, `Signup.test.jsx`, `GoogleLoginButton.test.jsx`, `lib/env.test.js`.

---

## Phase 1: Audit Logging Foundation (Backend Only) ➖ No Frontend Work

Audit schema, `logEvent` service, and Better Auth audit hooks live entirely in `backend/`. Frontend audit views come in Phase 6.

---

## Phase 2: File Upload UI (FR-04)

**Backend status:** `POST /api/files` is already implemented and tested (see [API_SPECIFICATION.md](./API_SPECIFICATION.md)).

- `Home.jsx` submits the selected file directly through `api.post("/files", formData)` and applies access settings after upload.
- Display clear validation/error states for `400`, `401`, `413` (10 MB limit), `429` (rate limit), and `500`.
- On `201 Created`, show a centered confirmation. The SHA-256 copy action is available on each row in My Files.
- Add Vitest + RTL tests covering valid upload, validation error, `413` oversized error, and loading state.
- **Verify:** live upload against backend + Supabase Storage shows ciphertext in bucket and displays matching SHA-256 in UI.

---

## Phase 3: File Dashboard and Integrity Verification (FR-06, FR-11)

**Depends on:** Phase 2 + backend Phase 3 endpoints.

- List owned files across the workspace with their names, upload dates, and icon actions. The SHA-256 action copies the hash to the clipboard.
- Implement download action (`api.get("/files/:id/download", { responseType: "blob" })`), safe blob URL trigger + `URL.revokeObjectURL`.
- Implement delete action with confirmation dialog (`DELETE /api/files/:id`).
- Implement "Verify integrity" action (`POST /api/files/:id/verify`) with clear pass/fail feedback.
- Add Vitest + RTL tests for list rendering, empty state, download, delete confirmation, verify pass/fail, and `404` handling.

---

## Phase 4: User-to-User Sharing and Permissions UI (FR-07, FR-08, FR-10)

**Depends on:** Phase 3 + backend Phase 4 endpoints.

- Build share dialog per owned file: recipient email input, `view` / `download` permission selector, optional expiry picker, generic confirmation message (matching anti-enumeration backend response).
- List current shares in the dialog with edit permission/expiry (`PATCH /api/shares/:id`) and revoke (`DELETE /api/shares/:id`) actions.
- Show incoming shares on the protected All Files page using `GET /api/files/shared-with-me`. Render supported previews and offer downloads when the share grants that permission.
- Open stored previews in a dedicated tab with `@files-preview-app/preview-file`, using the verified blob returned by the preview API and the stored MIME type to select the renderer.
- Add Vitest + RTL tests.

---

## Phase 5: Expiring Share Links UI (FR-09, FR-10)

**Depends on:** Phase 4 + backend Phase 5 endpoints.

- Add share-link section inside the share dialog: create link with `1h` / `24h` / `7d` expiry preset and `view` / `download` permission (`POST /api/files/:id/links`), show one-time full URL with copy button and warning, list existing links (`GET /api/files/:id/links`), revoke button (`DELETE /api/links/:id`).
- Create the public `/share/:token` page (`SharedLink.jsx`) and `/s/:token` alias. Use the public metadata and download endpoints and open `/share/:token/preview` for an in-app preview.
- Handle invalid/expired/revoked (`404`) and rate-limited (`429`) states cleanly.
- Add Vitest + RTL tests.

---

## Phase 6: Profile, Activity and Admin Pages (FR-03, FR-12, FR-13)

**Depends on:** backend Phase 6 audit endpoints & hooks (Profile UI can start earlier using Better Auth `authClient`).

- Extend the protected `/profile` page with display-name editing via `authClient.updateUser` and password changes for email/password accounts via `authClient.changePassword`.
- Show uploaded, actively shared, and received file totals in Profile. Page each recent file list in groups of three.
- Paginate account events, incoming access changes, and expiries in protected `/activity` using `GET /api/audit-logs/activity`.
- Show the filename on file activity and the sender or recipient on email access events.
- Build out `/admin` page (`AdminRoute`): user table (`authClient.admin.listUsers`, `setRole`, `banUser`, `unbanUser`) and filterable, paginated audit log table (`GET /api/admin/audit-logs`).
- Add navigation links in `src/config/siteContent.js` / `Navbar.jsx` as pages go live.
- Add Vitest + RTL tests for all three pages.

---

## Phase 7: Cleanup and Final Verification

**Depends on:** all previous phases.

- Removed the duplicate router dependency, the unused Poppins package and leftover starter files.
- Run `npm test`, `npm run lint`, `npm run build` in `client/`, and `npm run format:check` at repo root.
- Verify responsive layouts, dark/light theme contrast, keyboard/label accessibility, and manual end-to-end flows with the backend (OAuth, upload, download hash match, sharing, expiring link in incognito, admin RBAC).
