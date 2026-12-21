# The Lockbox — Frontend Progress

Checkbox tracker for the **frontend** (`client/`). Synchronized with [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md) and [REQUIREMENTS.md](./REQUIREMENTS.md).

Phases **T** and **0** are complete. Phase **1** was backend-only. The protected workspace has a local transfer preview and a read-only profile. Phases **2–7** still have work pending.

---

## Phase Summary

| Phase | Scope                                         | Status          | Notes                                                                |
| ----- | --------------------------------------------- | --------------- | -------------------------------------------------------------------- |
| T     | Tooling (Vitest, RTL, ESLint, root Oxfmt)     | ✅ Complete     | Test harness, `useAuth.js` split, initial route/auth/theme tests     |
| 0     | Auth redirects & `VITE_API_URL` env           | ✅ Complete     | `Login`, `Signup`, `GoogleLoginButton`, `lib/env.js`                 |
| 1     | Audit logging foundation                      | ➖ Backend Only | No frontend changes required                                         |
| 2     | File upload UI (FR-04)                        | 🟡 Partial      | Local transfer preview on `Home`. API integration pending            |
| 3     | File dashboard & verify integrity (FR-06/11)  | ⬜ Pending      | List, download, delete confirmation, verify button on `Home`         |
| 4     | Share dialog & "Shared with me" (FR-07/08/10) | ⬜ Pending      | Share management modal, permissions, safe preview UX                 |
| 5     | Share links UI & `/s/:token` page (FR-09/10)  | ⬜ Pending      | Presets, one-time copy URL, revoke, public link page                 |
| 6     | Profile, Activity & Admin pages (FR-03/12/13) | 🟡 Partial      | Read-only `/profile`. Profile editing, activity, and admin pending   |
| 7     | Cleanup & final verification                  | ⬜ Pending      | Remove duplicate `react-router`, lint/test/build/manual verification |

---

## Functional Requirements Checklist (Frontend)

- [x] **FR-01: User Registration and Authentication** — `Login.jsx`, `Signup.jsx`, and `GoogleLoginButton.jsx` implemented and tested.
- [x] **FR-02: Session Management** — `AuthContext`, `useAuth()`, `ProtectedRoute`, `AdminRoute`, and `SignoutButton` implemented and tested.
- [ ] **FR-03: User Profile Management** — `/profile` shows account details. Editing and password changes are pending (Phase 6).
- [ ] **FR-04: File Upload** — `Home.jsx` previews a transfer locally. Connecting the form to `api.post("/files", formData)` is pending (Phase 2).
- [x] **FR-05: Secure File Storage (Client Boundary)** — No direct Supabase Storage access or keys in client code; all file operations route through backend `/api/*`.
- [ ] **FR-06: File Management** — File list, download, and delete confirmation UI on `Home.jsx` pending (Phase 3).
- [ ] **FR-07: File Sharing** — Share dialog and "Shared with me" section pending (Phase 4).
- [ ] **FR-08: Sharing Permissions** — Permission controls (`view` / `download`) and inline preview UX pending (Phase 4).
- [ ] **FR-09: Expiring Share Links** — Link creation/copy UI and public `/s/:token` page pending (Phase 5).
- [ ] **FR-10: Access Revocation** — Revoke controls for user shares and share links pending (Phases 4–5).
- [ ] **FR-11: File Integrity Verification** — SHA-256 display and "Verify integrity" action pending (Phases 2–3).
- [ ] **FR-12: Audit Logging** — `/activity` page for user's own events pending (Phase 6).
- [ ] **FR-13: Administrative Functionality** — `AdminRoute` done; full `/admin` user management and audit log tables pending (Phase 6).

---

## Security & UX Checklist (Frontend)

- [x] No secrets stored in `VITE_*` env vars; `lib/env.js` validates `VITE_API_URL`.
- [x] Credentials enabled on both `authClient` and `api` (`withCredentials: true`).
- [x] Open-redirect protection on `Login.jsx` `state.from` path validation.
- [x] Client route guards (`ProtectedRoute`, `AdminRoute`) implemented for UX (server remains authoritative).
- [ ] Consistent error UX for `401`, `404`, `413`, `429`, and integrity failures across upcoming file/share/link/admin views.
- [ ] One-time share link copy warning implemented (Phase 5).

---

## Detailed Phase Checklists

### Phase T: Tooling ✅ Complete

- [x] Vitest + React Testing Library + user-event + jsdom (`vitest.config.js`, `src/test/setup.js`)
- [x] Initial tests (`ProtectedRoute`, `AdminRoute`, `AuthContext`, `SignoutButton`, `ThemeToggle`)
- [x] Codebase formatted with shared root Oxfmt config
- [x] ESLint errors fixed (`useAuth` and context moved to `src/context/useAuth.js`)

### Phase 0: Auth Fixes and Env Configuration ✅ Complete

- [x] `Signup.jsx` and `GoogleLoginButton.jsx` redirect to `/home`
- [x] `Login.jsx` declaratively redirects to validated `from` path (default `/home`)
- [x] Added `lib/env.js` (`VITE_API_URL`) and `.env.example`
- [x] Added tests (`Login.test.jsx`, `Signup.test.jsx`, `GoogleLoginButton.test.jsx`, `lib/env.test.js`)

### Phase 1: Audit Logging Foundation ➖ Backend Only

- No frontend tasks in this phase.

### Phase 2: File Upload UI 🟡 Partial

- [x] Build the local file picker, validation, and transfer preview on `Home.jsx`
- [ ] Connect the upload form to `api.post("/files", formData)`
- [ ] Show validation/error messages (`400`, `401`, `413`, `429`, `500`)
- [ ] Display returned `sha256` digest on successful upload
- [ ] Add Vitest + RTL tests and verify live upload against backend

### Phase 3: File Dashboard and Integrity Verification ⬜ Pending

- [ ] Replace `Home.jsx` placeholder with owned files list/table
- [ ] Implement download action (`responseType: "blob"` + `URL.revokeObjectURL`)
- [ ] Implement delete action with confirmation dialog
- [ ] Implement "Verify integrity" action (`POST /api/files/:id/verify`) with status display
- [ ] Add Vitest + RTL tests

### Phase 4: User-to-User Sharing and Permissions UI ⬜ Pending

- [ ] Share dialog per owned file (email, `view`/`download`, optional expiry, generic response)
- [ ] Edit permission/expiry and revoke controls for existing shares
- [ ] "Shared with me" section on `Home.jsx` with permission badge and preview/download buttons
- [ ] Add Vitest + RTL tests

### Phase 5: Expiring Share Links UI ⬜ Pending

- [ ] Link management section in share dialog (`1h`/`24h`/`7d` presets, one-time URL copy + warning, revoke)
- [ ] Public `/s/:token` page (`SharedLink.jsx`) outside `ProtectedRoute`
- [ ] Handle `404` (invalid/expired/revoked) and `429` (rate limit) states
- [ ] Add Vitest + RTL tests

### Phase 6: Profile, Activity and Admin Pages 🟡 Partial

- [x] Display signed-in account details on the protected `/profile` page
- [ ] Add profile editing and password changes (`authClient.updateUser`, `authClient.changePassword`)
- [ ] `/activity` page (paginated own audit events)
- [ ] `/admin` page (user table with role/ban/unban + filterable audit log table)
- [ ] Add nav links in `src/config/siteContent.js` / `Navbar.jsx`
- [ ] Add Vitest + RTL tests

### Phase 7: Cleanup and Final Verification ⬜ Pending

- [ ] Remove duplicate `react-router` dependency from `client/package.json`
- [ ] Run `npm test`, `npm run lint`, `npm run build` in `client/`, and root `npm run format:check`
- [ ] Complete manual end-to-end UX, theme, accessibility, and integration checks
