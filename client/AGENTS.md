# AGENTS.md (Frontend)

This file provides guidance to AI coding agents when working in `client/` for **The Lockbox**.

## Project Context and Scope

**Project:** The Lockbox – Secure File Sharing System (Frontend SPA)

**Purpose:** React single-page application providing authentication, file upload/management, sharing, expiring share links, activity logs, profile management, and administration for The Lockbox.

**Technology stack**

- Framework & build: React 19, Vite (JavaScript, ESM)
- Routing: React Router (`react-router-dom`)
- Styling: Tailwind CSS v4 via `@tailwindcss/vite` (class-based dark mode)
- Auth client: Better Auth React client + `adminClient` (`lib/auth-client.js`)
- HTTP client: Axios (`lib/axios.js`, `withCredentials: true`)
- Icons & fonts: `react-icons`, `@fontsource/google-sans`, `@fontsource-variable/manrope`, `@fontsource/poppins`
- Testing & linting: Vitest, React Testing Library, `@testing-library/user-event`, jsdom, ESLint (`react-hooks`, `react-refresh`), shared Oxfmt config at repo root (`../.oxfmtrc.json`)

**Security objectives**

- Treat client route guards (`ProtectedRoute`, `AdminRoute`) as UX only — real authorization is enforced by the backend
- Never place secrets in `VITE_*` environment variables (they are embedded in the public bundle)
- Always send credentials (HttpOnly session cookies) via `authClient` and `api`
- Validate in-app redirect targets (e.g., `from` path in `Login.jsx`) to prevent open redirects
- Display clear, safe error messages without assuming file/share existence on `404`
- Never handle encryption keys in the browser

**Important instructions**

- This is a university semester project, not a production-grade commercial application.
- Prioritize correctness, security fundamentals, usability, and understandable implementation.
- Avoid unnecessary complexity and overengineering.
- Use JavaScript rather than TypeScript.
- Do not introduce additional technologies or dependencies without discussing them first.
- Consult `docs/` before implementing requirements, and do not assume a planned feature is already implemented.
- Before starting a new substantial task, check `git status` for significant completed work that is still uncommitted. If there is any, propose committing it first in logically grouped commits so new work starts from a clean, recoverable state.

## Agent Workflow and Behaviour

**Git workflow**

- Create a new branch for every feature.
- Commit and merge into `main` only after the user has reviewed the changes, and before starting the next feature.

**Explain the code concisely**

- Explain the purpose of every new component, page, hook, and utility.
- Explain important state flows, API calls, and error handling.
- Explain security/UX decisions and their rationale.
- Prefer straightforward, readable implementations over unnecessary abstractions.

**Agent behaviour**

- Explain your implementation plan before making changes.
- List files that will be created, modified, or deleted.
- Do not silently introduce new dependencies.
- Do not overwrite existing functionality without justification.
- Update documentation when architecture or implementation changes.
- Maintain `docs/IMPLEMENTATION_PLAN.md` as the frontend implementation roadmap.
- Keep `docs/PROGRESS.md` checkboxes synchronized with completed frontend work.
- Keep `docs/API_SPECIFICATION.md` aligned with `../backend/docs/API_SPECIFICATION.md` whenever API contracts or statuses change.
- Report incomplete work and known limitations.

## Project Documentation

Read the relevant files in `client/docs/` before implementing or changing frontend features:

- `docs/REQUIREMENTS.md` — frontend software requirements specification (FR-01–FR-13 UI scope, security/UX rules, NFRs). Read before planning or implementing any feature.
- `docs/ARCHITECTURE.md` — frontend directory structure, route map, auth/session flow, API client architecture, styling/theming conventions, and planned UI modules. Read when designing or modifying pages, components, routes, or state.
- `docs/IMPLEMENTATION_PLAN.md` — frontend phased roadmap (Phase T and Phases 0–7) with backend API dependencies and verification criteria. Read before starting a phase and update as phases advance.
- `docs/PROGRESS.md` — frontend checkbox tracker for phases, functional requirements, and security/UX requirements. Read for a quick status snapshot and check off items when completed and verified.
- `docs/API_SPECIFICATION.md` — complete API reference mirrored with `../backend/docs/API_SPECIFICATION.md` (Better Auth and `/api/*` endpoints, payloads, errors, rate limits, and statuses). Read whenever integrating API calls.

If any documentation files conflict with each other or with the existing code, report the conflict to the user before proceeding rather than silently picking one.

## Commands

Run inside `client/` unless noted:

- `npm run dev` — Vite dev server on port 5173
- `npm test` — run Vitest once
- `npm run test:watch` — run Vitest in watch mode
- Single file / test: `npx vitest run src/routes/AdminRoute.test.jsx -t "redirects"`
- `npm run lint` — ESLint
- `npm run build` / `npm run preview`

Formatting (shared Oxfmt config at repo root `../.oxfmtrc.json`):

- Check from repo root: `npm run format:check` (or `npx oxfmt --check client/src/path/to/File.jsx`)
- Format from repo root: `npx oxfmt client/src/path/to/File.jsx`

## Testing

- Vitest + React Testing Library + user-event on jsdom (`vitest.config.js` merges `vite.config.js`).
- Test files sit next to their source as `*.test.jsx` / `*.test.js` (includes `src/**/*.test.{js,jsx}` and `lib/**/*.test.{js,jsx}`).
- Globals are off: import `describe`, `it`, `expect`, and `vi` from `vitest`.
- `src/test/setup.js` runs RTL cleanup and resets `localStorage` and the `<html>` class.
- Mock `useAuth` (`../context/useAuth`), `authClient` (`lib/auth-client`), or `api` (`lib/axios`) with `vi.mock`.
- jsdom has no `window.matchMedia`, so stub it in tests that touch theme code.
- `vitest.config.js` pins `test.env.VITE_API_URL` to a fake origin so tests never depend on `.env`.

**After every implementation change:** add or update tests for the changed behavior, run `npm test` and `npm run lint` in `client/`, and run `npx oxfmt --check` on the changed files from the repo root (format them with `npx oxfmt` if needed). Report any failures rather than skipping them.

## Environment

`client/.env` must define `VITE_API_URL` (template: `.env.example`). `.env` is gitignored; `.env.example` is committed.

- `lib/env.js` validates `VITE_API_URL` and exports `API_URL` (normalized origin).
- `VITE_*` variables are embedded in the public bundle — never put secrets there.
- Google's `callbackURL` uses `window.location.origin`, so it must equal the backend's `CLIENT_URL`.

## Architecture

- **`lib/` (outside `src/`):**
  - `lib/auth-client.js` — Better Auth React client (`authClient`) configured with `baseURL: API_URL` and `adminClient()`.
  - `lib/axios.js` — Axios instance (`api`) configured with `baseURL: "${API_URL}/api"`, `timeout: 15000`, and `withCredentials: true`.
  - `lib/env.js` — validates `VITE_API_URL`.
- **Auth state:** `src/context/AuthContext.jsx` (`AuthProvider`) wraps `authClient.useSession()`; consume via `useAuth()` from `src/context/useAuth.js` → `{ user, isPending }`. The context object and hook live in the `.js` file so the `.jsx` file exports only components (required by `react-refresh`).
- **Routing:** `src/App.jsx` nests all routes inside `MainLayout`. Gated routes nest inside `ProtectedRoute` (logged-in) or `AdminRoute` (`role === "admin"`) in `src/routes/`, which redirect to `/login` preserving `state.from`.
- **Content & theming:** Site-wide copy, nav items, and social links live in `src/config/siteContent.js`. Styling uses Tailwind v4 via `@tailwindcss/vite` (no Tailwind config file). Dark mode is class-based (`@custom-variant dark` in `src/index.css`), toggled via `src/utils/theme.js` and persisted in `localStorage.theme`.

## Project Conventions

- **Language & Modules:** JavaScript only (no TypeScript). ESM (`"type": "module"`).
- **Formatting & Linting:** Shared Oxfmt config (`../.oxfmtrc.json`: 2-space indent, 80-column print width, double quotes, semicolons, trailing commas, LF line endings). ESLint enforces `react-hooks` and `react-refresh` — keep non-component exports (contexts, hooks) in `.js` files separate from `.jsx` component files.
- **Naming Conventions:**
  - Files: `PascalCase.jsx` for components, pages, layouts, and route guards; `camelCase.js` for hooks, utilities, and config; colocated `*.test.jsx` / `*.test.js` test files.
  - Identifiers: `PascalCase` for React components, `camelCase` for functions, hooks, and variables, `UPPER_SNAKE_CASE` for constants.
- **API & State Conventions:** Call `/api/auth/*` via `lib/auth-client.js` (`authClient`) and app REST endpoints via `lib/axios.js` (`api`). Consume auth state via `useAuth()` (`src/context/useAuth.js`). For multipart uploads, pass `FormData` directly to `api.post(...)` without manually hardcoding `Content-Type`. For binary downloads, pass `{ responseType: "blob" }` and revoke object URLs afterward. Read Axios error messages from `err.response?.data?.error` with a safe fallback.
- **Styling Conventions:** Use Tailwind v4 utility classes with class-based dark mode and define reusable class strings in a local `styles` object per component. Keep shared copy, nav items, and links in `src/config/siteContent.js`.
- **Comments & Function Documentation:** Write a concise **one-line description comment** (`// ...`) above each function summarizing what it does. Do **not** write long multi-line JSDoc blocks or verbose paragraph comments. Add brief inline comments only when the reasoning ("why") is not obvious, and avoid redundant comments that merely restate the code.

### Code Readability

- Prioritize clean, readable, and maintainable code over overly compact or clever solutions.
- Use clear, descriptive variable and function names.
- Keep components and functions focused on a single responsibility.
- Prefer straightforward logic over unnecessary abstractions or nested expressions.
- Use intermediate variables when they make operations or intent easier to understand.
- Avoid cryptic shorthand and unnecessary one-liners.
- Keep function header comments to a single line describing what the function does, not long multi-line blocks.
- Use consistent formatting and follow the existing project conventions.
- Avoid redundant comments that simply repeat what the code already says.
- Keep implementations simple without sacrificing correctness or security.
