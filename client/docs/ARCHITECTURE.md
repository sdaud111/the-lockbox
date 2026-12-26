# The Lockbox — Frontend Architecture

## Context

This document describes the frontend architecture (`client/`) for **The Lockbox**, aligned with [REQUIREMENTS.md](./REQUIREMENTS.md) and [API_SPECIFICATION.md](./API_SPECIFICATION.md). Tooling (Phase T) and auth/redirect/env fixes (Phase 0) are complete. The workspace connects live transfers, file access management, profile editing, activity, and administration to the backend APIs.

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
| Env validation & API clients                  | **Implemented** | `lib/env.js`, `lib/auth-client.js`, `lib/axios.js`                                                  |
| Tooling & automated tests                     | **Implemented** | `vitest.config.js`, `src/test/setup.js`, colocated `*.test.jsx` / `*.test.js`                       |
| File upload UI (FR-04)                        | **Integrated**  | Home.jsx submits one file with multipart form data and shows the result in a dialog.                |
| File dashboard & integrity verify (FR-06/11)  | **Integrated**  | AllFiles.jsx lists uploaded and received files. Owned rows offer six icon actions.                  |
| Sharing (FR-07/08/10)                         | **Integrated**  | FileAccess.jsx manages permissions. Shared with me shows the recipient's permitted actions.         |
| Expiring links & public share page (FR-09/10) | **Integrated**  | FileAccess.jsx issues links and SharedLink.jsx handles public access.                               |
| Profile, Activity & Admin (FR-03/12/13)       | **Integrated**  | Profile.jsx uses Better Auth. Activity.jsx and Admin.jsx use the audit APIs.                        |

---

## 2. Resolved Bugs & Open Hygiene Items

- **Resolved (Phase 0):**
  - Profile is the default workspace entry after email login, signup, or Google sign-in and from the landing page's Open workspace link.
  - `Login.jsx` validates the in-app `state.from` path for email and Google sign-in so they can return the user to a requested protected page.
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

Use `client` as the Vercel project root. The rewrite in `vercel.json` serves
`index.html` for direct visits and refreshes so `BrowserRouter` can resolve
the original path, including nested share links.

| Path                                                             | Guard            | Component       | Status                                          |
| ---------------------------------------------------------------- | ---------------- | --------------- | ----------------------------------------------- |
| `/`                                                              | Public           | `Landing`       | Implemented                                     |
| `/login`                                                         | Public           | `Login`         | Implemented                                     |
| `/signup`                                                        | Public           | `Signup`        | Implemented                                     |
| `/settings`                                                      | Public           | `Settings`      | Light and dark appearance                       |
| `/services`, `/about`, `/contact`, `/faqs`, `/privacy`, `/terms` | Public           | Marketing pages | Implemented                                     |
| `/home`                                                          | `ProtectedRoute` | `Home`          | Upload and file workspace                       |
| `/files`                                                         | `ProtectedRoute` | `AllFiles`      | My files and active incoming shares             |
| `/files/:fileId/access`                                          | `ProtectedRoute` | `ManageAccess`  | Owner's file access overview and sharing        |
| `/files/:fileId/preview`                                         | `ProtectedRoute` | `PreviewFile`   | Preview for owners and active recipients        |
| `/admin`                                                         | `AdminRoute`     | `Admin`         | User management and system activity             |
| `/profile`                                                       | `ProtectedRoute` | `Profile`       | Account details and editing                     |
| `/activity`                                                      | `ProtectedRoute` | `Activity`      | Personal activity                               |
| `/share/:token`, `/s/:token`                                     | Public           | `SharedLink`    | Share metadata, preview, and permitted download |
| `/share/:token/preview`, `/s/:token/preview`                     | Public           | `PreviewFile`   | Preview for an active share link                |
| `*`                                                              | Public           | `NotFound`      | Implemented                                     |

The landing page reuses the Services, About, Contact, and FAQs sections from
their standalone routes. Landing sections size to their content, with a shared
responsive gap between sections. The contact form opens a draft in the
visitor's mail app using the site contact address or the optional public
`VITE_CONTACT_EMAIL` override.

The shared header reserves space for navigation during the first session check.
It keeps the public menu visible during login and shows workspace links once the
session is confirmed. Settings stays in the same position across those states.
The layout displays breadcrumbs using labels from `siteContent.js`.
On smaller screens the header uses a hamburger menu for navigation and account
links. The Settings gear remains accessible in the header.
Settings and the public pages use the same layout and session as the workspace.
Settings has one appearance toggle and shows Sign out under Account for signed-in users.
The footer keeps public links available in both states. Upload groups the compact
file picker and access settings in one form. Activity uses plain-language labels,
displays weekdays with timestamps, and loads 10 records per page.

---

## 5. Auth & Data-Fetching Architecture

- **Local development** — Copy `.env.example` to `.env.development.local` inside `client/`. The default API origin is `http://localhost:3000`. Keep the local origin out of `.env` and `.env.local` because Vite also loads those files for production builds.
- **Deployment** — Leave `VITE_API_URL` unset until the backend is ready. Then set it in the hosting provider's build environment to the backend's HTTPS origin without `/api` and rebuild. Match the backend's `BETTER_AUTH_URL` to that origin and `CLIENT_URL` to the deployed frontend origin. All `VITE_*` values are public. Keep Supabase credentials and other secrets on the server.
- **Missing or invalid origin** — Both clients stay uninitialized. `AuthProvider` supplies a signed-out state without checking the session. `BackendRoute` shows a temporary notice for account, workspace, admin and shared-file routes. Visitors can still browse the public pages and change appearance settings.
- **Auth & session:** Use `authClient` (`lib/auth-client.js`) for all `/api/auth/*` calls (sign-up, sign-in, Google OAuth, sign-out, `updateUser`, `changePassword`, and `admin.*`). Consume session state in components via `useAuth()` (`src/context/useAuth.js`).
- Login and signup translate known auth failures into messages with a next step. Unknown failures keep their backend details out of the dialog.
- Session checks retry temporary startup connection failures and server errors. If the retry window is exhausted, `MainLayout.jsx` offers an inline retry while the public page stays usable.
- **App REST API:** Use `api` (`lib/axios.js`) for all `/api/*` resource calls (files, shares, links, audit logs). It attaches cookies via `withCredentials: true`. The public share page uses requests without credentials.
- **Workspace reads:** REST metadata and activity pages reuse an in-memory cache scoped to the signed-in session. Within 60 seconds, reopening a page reuses its data. Older reads refresh in the background when reopened, with existing rows visible. Uploads and access changes refresh the affected data. Better Auth checks the session separately when a browser tab regains focus.
- **Multipart uploads:** Pass a `FormData` object with field name `"file"` directly to `api.post("/files", formData)`; let the browser/Axios set the multipart boundary header.
- **Binary downloads:** Pass `{ responseType: "blob" }` to `api.get(...)`, trigger download via an object URL, and call `URL.revokeObjectURL(url)` afterward.
- **Error handling:** Request failures open centered information dialogs with friendly messages. Failed reads retain their retry buttons. The route boundary can recover a failed page within the shared layout. Handle `401` (redirect to `/login`), `404` (missing or revoked access), `413` (10 MB cap), and `429` (cooldown message).
- **Action confirmations:** Copy, integrity checks, access grants, and account edits use centered confirmation dialogs that leave rows and forms at their current height.
- **Loading feedback:** Request buttons keep their labels and show a spinner until the action settles. Initial reads use section loaders. Pagination keeps the previous rows visible while the selected page button loads.

---

## 6. Styling & Theming

- Tailwind CSS v4 loaded via `@tailwindcss/vite` (no `tailwind.config.js`).
- Class-based dark mode via `@custom-variant dark (&:where(.dark, .dark *));` in `src/index.css`.
- Edit page copy and UI labels in `src/config/siteContent.js`. Page components use those values in their layouts.
- Edit both palettes and shared typography in `src/config/siteTheme.css`. `MainLayout` shares one interactive binary canvas across public and protected pages. The canvas reads the accent color from the active palette.
- Standalone page headings use the shared `type-route-title` typography. The landing hero and its embedded sections have their own heading styles.
- The navbar gear links to `/settings`. An explicit Light or Dark choice updates the document root and is saved in `localStorage.theme`. The Green or Blue accent is saved separately in `localStorage.accent`. The page applies both preferences before rendering and defaults to the system color scheme with a green accent. `siteTheme.css` maps the selected accent and mode to the shared color tokens.
- Reusable Tailwind class strings are commonly grouped in a local `styles` object inside each component file.
- Login and Sign up share `src/components/Auth.jsx` for the binary background, account panel, and form styling. The landing CTAs, navbar account links, and auth submit buttons share the transitions in `src/components/Button.jsx`.

---

## 7. Workspace API Flows

- The upload form first posts multipart file data. It uses the returned file ID to apply the requested share or link. If that second request fails, the uploaded file stays in the owned list and the owner can check access settings there.
- `FileWorkspace.jsx` lists owned files on Upload and All Files. Owned rows show the upload date and offer preview, download, access, hash copy, verification, and deletion. Deletion requires confirmation in a themed dialog.
- Manage access opens an owner-only file page under All Files. It uses file metadata, current recipient grants, and previews and downloads recorded by share links for the overview. Current access uses the same rows and icon actions as My files. Recipient permissions and expiry are editable in a centered dialog. New access contains the email and link creation forms. Results and errors appear as centered dialogs.
- The Shared with me section on All Files loads active incoming shares from `GET /api/files/shared-with-me`. Rows show the sender, share date, permission, and any expiry. Recipients can preview supported files or download files where the owner allowed it. A `404` during an action in the list refreshes that list. The backend authorizes each request.
- `FileUploadPicker.jsx` uses the same icon controls to preview, replace, and remove the selected file. Images and text use the local preview dialog. PDF and modern Office files open the document viewer using the selected file directly.
- `FileAccess.jsx` manages recipient and link access. The full link is kept only in component state when created. Existing links show the server's access count.
- `SharedLink.jsx` accepts the API-issued `/share/:token` URL and the `/s/:token` alias. The preview action opens a new Lockbox tab from either route or from the workspace. `PreviewFile.jsx` resolves metadata and fetches a fresh, verified blob through the appropriate preview endpoint.
- `DocumentViewer.jsx` lazy-loads `@files-preview-app/preview-file`, registers the renderer for the stored MIME type, and displays it in a script-disabled sandbox. The viewer supports the backend allowlist and omits export controls. The PDF worker is served with the app. The spreadsheet renderer uses the patched SheetJS build from its publisher.
- `Profile.jsx` uses Better Auth to edit the name and change credential passwords. `ProfileOverview.jsx` shows recent uploads by default, with a Shared filter and a separate Received list. Each list pages in groups of three using the workspace cache. Refresh files checks for changes from other accounts. The avatar shares its initials treatment with About.
- `Activity.jsx` queries `/api/audit-logs/activity` for personal and recipient events. Rows show the filename and identify the sender or recipient on email access events when those details are available. `Admin.jsx` continues to use the filterable admin audit API.

See [API_SPECIFICATION.md](./API_SPECIFICATION.md) for all backend endpoints, payloads, errors, and rate limits.
