# The Lockbox — Frontend Architecture

## Context

This document describes the frontend architecture (`client/`) for **The Lockbox**, aligned with [REQUIREMENTS.md](./REQUIREMENTS.md) and [API_SPECIFICATION.md](./API_SPECIFICATION.md). Tooling (Phase T) and auth/redirect/env fixes (Phase 0) are complete. The protected workspace has a local transfer preview and a read-only profile. Live transfers, file management, profile editing, activity, and admin features remain planned.

---

## 1. Current Frontend State

| Area                                          | Status          | Where                                                                                               |
| --------------------------------------------- | --------------- | --------------------------------------------------------------------------------------------------- |
| Email/password login + signup (FR-01)         | **Implemented** | `src/pages/Login.jsx`, `src/pages/Signup.jsx`                                                       |
| Google OAuth button (FR-01)                   | **Implemented** | `src/components/GoogleLoginButton.jsx`                                                              |
| Session context & logout (FR-02)              | **Implemented** | `src/context/AuthContext.jsx`, `src/context/useAuth.js`, `SignoutButton.jsx`                        |
| Route guards (UX only)                        | **Implemented** | `src/routes/ProtectedRoute.jsx`, `src/routes/AdminRoute.jsx`                                        |
| Marketing / informational pages & layout      | **Implemented** | `MainLayout.jsx`, `Landing`, `About`, `Services`, `Contact`, `Faqs`, `Privacy`, `Terms`, `NotFound` |
| Light and dark appearance                     | **Implemented** | `src/pages/Settings.jsx`, `src/utils/theme.js`, `src/config/siteTheme.css`                          |
| Env validation & API clients                  | **Implemented** | `lib/env.js`, `lib/auth-client.js`, `lib/axios.js` (`api` currently unused)                         |
| Tooling & automated tests                     | **Implemented** | `vitest.config.js`, `src/test/setup.js`, colocated `*.test.jsx` / `*.test.js`                       |
| File upload UI (FR-04)                        | **Preview**     | `Home.jsx` and `FileUploadPicker.jsx` prepare a local transfer preview. API integration is pending. |
| File dashboard & integrity verify (FR-06/11)  | **Pending**     | Phase 3                                                                                             |
| Share dialog & Shared with me (FR-07/08/10)   | **Pending**     | Phase 4                                                                                             |
| Share link UI & `/s/:token` page (FR-09/10)   | **Pending**     | Phase 5                                                                                             |
| Profile, Activity & Admin pages (FR-03/12/13) | **Partial**     | `Profile.jsx` displays account details. Profile editing, activity, and full admin UI are pending.   |

---

## 2. Resolved Bugs & Open Hygiene Items

- **Resolved (Phase 0):**
  - `Signup.jsx` and `GoogleLoginButton.jsx` now redirect to `/home` instead of `/dashboard`.
  - `Login.jsx` declaratively redirects to validated in-app `state.from` (default `/home`) once `useAuth()` resolves a user.
  - Hardcoded backend URLs replaced with validated `VITE_API_URL` (`lib/env.js`).
- **Open hygiene (deferred to Phase 7):**
  - `client/package.json` lists both `react-router` (v8) and `react-router-dom` (v7); code imports only `react-router-dom`. Remove the duplicate `react-router` dependency in Phase 7.

---

## 3. Directory Structure

```
client/
  index.html
  vite.config.js
  vitest.config.js            # Merges vite.config.js, jsdom env, fake VITE_API_URL
  eslint.config.js            # ESLint flat config (react-hooks, react-refresh)
  .env.example                # VITE_API_URL template
  lib/
    env.js                    # Validates VITE_API_URL and exports API_URL
    auth-client.js            # Better Auth React client + adminClient
    axios.js                  # Axios instance (baseURL: `${API_URL}/api`, withCredentials, 15 s timeout)
    env.test.js               # Env validation unit tests
  src/
    main.jsx
    App.jsx                   # Route tree under MainLayout
    index.css                 # Tailwind v4 + @custom-variant dark + font defaults
    config/
      siteContent.js          # Page copy, UI labels, navigation, and links
      siteTheme.css           # Both palettes, font assets, and shared type styles
    context/
      AuthContext.jsx         # AuthProvider wrapping authClient.useSession()
      useAuth.js              # AuthContext object + useAuth() hook (separate file for react-refresh)
      AuthContext.test.jsx
    layouts/
      MainLayout.jsx          # Navbar + gradient main area + Footer
    routes/
      ProtectedRoute.jsx      # Redirects unauthenticated users to /login with state.from
      AdminRoute.jsx          # Redirects non-admins to /home
      *.test.jsx
    pages/                    # Route-level pages (Login, Signup, Home, Admin, marketing pages, NotFound)
    components/               # Reusable UI components + colocated tests
    utils/
      theme.js                # getInitialTheme, applyTheme (localStorage + prefers-color-scheme)
    test/
      setup.js                # RTL cleanup, localStorage & <html> class reset
```

---

## 4. Route Map

| Path                                                             | Guard            | Component       | Status                            |
| ---------------------------------------------------------------- | ---------------- | --------------- | --------------------------------- |
| `/`                                                              | Public           | `Landing`       | Implemented                       |
| `/login`                                                         | Public           | `Login`         | Implemented                       |
| `/signup`                                                        | Public           | `Signup`        | Implemented                       |
| `/settings`                                                      | Public           | `Settings`      | Light and dark appearance         |
| `/services`, `/about`, `/contact`, `/faqs`, `/privacy`, `/terms` | Public           | Marketing pages | Implemented                       |
| `/home`                                                          | `ProtectedRoute` | `Home`          | Upload and local transfer preview |
| `/admin`                                                         | `AdminRoute`     | `Admin`         | Placeholder (Phase 6)             |
| `/profile`                                                       | `ProtectedRoute` | `Profile`       | Read-only account details         |
| `/activity`                                                      | `ProtectedRoute` | `Activity`      | Planned (Phase 6)                 |
| `/s/:token`                                                      | Public           | `SharedLink`    | Planned (Phase 5)                 |
| `*`                                                              | Public           | `NotFound`      | Implemented                       |

The landing page reuses the Services, About, Contact, and FAQs sections from
their standalone routes. Landing sections size to their content, with a shared
responsive gap between sections. The contact form opens a draft in the
visitor's mail app using the site contact address or the optional public
`VITE_CONTACT_EMAIL` override.

The shared header uses session state to show either workspace or public links.
Settings and the public pages use the same layout and session as the workspace.
Settings has one appearance toggle and shows Sign out under Account for signed-in users.
The footer keeps public links available in both states. Upload uses two
viewport-sized panels on desktop and stacks them on narrow screens.

---

## 5. Auth & Data-Fetching Architecture

- **Auth & session:** Use `authClient` (`lib/auth-client.js`) for all `/api/auth/*` calls (sign-up, sign-in, Google OAuth, sign-out, `updateUser`, `changePassword`, and `admin.*`). Consume session state in components via `useAuth()` (`src/context/useAuth.js`).
- **App REST API:** Use `api` (`lib/axios.js`) for all `/api/*` resource calls (files, shares, links, audit logs). It attaches cookies via `withCredentials: true`.
- **Multipart uploads:** Pass a `FormData` object with field name `"file"` directly to `api.post("/files", formData)`; let the browser/Axios set the multipart boundary header.
- **Binary downloads:** Pass `{ responseType: "blob" }` to `api.get(...)`, trigger download via an object URL, and call `URL.revokeObjectURL(url)` afterward.
- **Error handling:** For `api`, read `err.response?.data?.error` with a generic fallback. For `authClient`, inspect `{ error }` (`error.message`). Handle `401` (redirect to `/login`), `404` (missing or revoked access), `413` (10 MB cap), and `429` (cooldown message).

---

## 6. Styling & Theming

- Tailwind CSS v4 loaded via `@tailwindcss/vite` (no `tailwind.config.js`).
- Class-based dark mode via `@custom-variant dark (&:where(.dark, .dark *));` in `src/index.css`.
- Edit page copy and UI labels in `src/config/siteContent.js`. Page components use those values in their layouts.
- Edit both palettes and shared typography in `src/config/siteTheme.css`. Components use semantic color tokens and the binary background reads the accent color from the active palette.
- The navbar gear links to `/settings`. An explicit Light or Dark choice updates the root palette and is saved in `localStorage.theme`. On load, the app reads that preference or uses the system color scheme.
- Reusable Tailwind class strings are commonly grouped in a local `styles` object inside each component file.
- Login and Sign up share `src/components/Auth.jsx` for the binary background, account panel, and form styling. The landing CTAs, navbar account links, and auth submit buttons share the transitions in `src/components/Button.jsx`.

---

## 7. Planned UI Modules by Phase

- **Phase 2** — Connect the upload form in `Home.jsx` to the API, show backend errors, and display the returned SHA-256 digest. The file picker and transfer preview keep draft data in page state.
- **Phase 3:** Owned files table/list on `Home.jsx` (name, size, MIME, upload date, SHA-256, download button, verify-integrity button with status feedback, delete button with confirmation).
- **Phase 4:** Share modal/dialog per file (recipient email, `view`/`download` permission, optional expiry, current shares list with edit/revoke) and "Shared with me" section with safe preview UX.
- **Phase 5:** Expiring link section inside the share dialog (`1h`/`24h`/`7d` presets, one-time URL display + copy, revoke) and public `/s/:token` page outside `ProtectedRoute`.
- **Phase 6** — Add profile editing, the `Activity` page for paginated audit logs, and the `Admin` tables for user management and audit logs.

See [API_SPECIFICATION.md](./API_SPECIFICATION.md) for all backend endpoints, payloads, errors, and rate limits.
