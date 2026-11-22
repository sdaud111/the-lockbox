# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Context and Scope

**Project:** The Lockbox – Secure File Sharing System

**Purpose:** A web-based application that allows users to securely upload, store, manage and share files with controlled access. The primary focus is implementing practical information security mechanisms.

**Technology stack**
- Frontend: React 19, Vite, Tailwind CSS v4, React Router
- Backend: Node.js, Express 5 (JavaScript, ESM)
- Database: PostgreSQL
- ORM: Drizzle ORM
- Authentication: Better Auth
- OAuth: Google Authentication
- File storage: Supabase Storage
- File encryption: AES-256-GCM (planned)
- Tooling: Oxfmt (formatting, root), ESLint (client), Vitest + React Testing Library + jsdom (client tests), `node:test` + Supertest (backend tests)
- Approved backend dependencies (not yet installed): `multer` (multipart uploads), `helmet` (security headers), `express-rate-limit` (rate limiting on non-auth endpoints), `file-type` (magic-byte MIME detection)

**Planned features**
- User registration and login
- Google OAuth authentication
- User profile and session management
- File upload with size and MIME-type validation
- Secure file storage
- File management (view, download and delete)
- File sharing with other users
- Configurable sharing permissions
- Expiring share links
- Revocation of shared access
- File integrity verification using cryptographic hashes
- Audit logs for important security-related activities
- Administrative functionality and role-based access control

**Security objectives**
- Secure password hashing
- Authentication and authorization
- AES-256-GCM encryption for files
- HTTPS/TLS for data in transit
- File integrity verification
- Input validation and upload restrictions
- Rate limiting
- Secure session management
- Prevention of unauthorized file access

**Important instructions**
- This is a university semester project, not a production-grade commercial application.
- Prioritize correctness, security fundamentals and understandable implementation.
- Avoid unnecessary complexity and overengineering.
- Use JavaScript rather than TypeScript.
- Do not introduce additional technologies without discussing them first.
- Consult project documentation (see below) before implementing requirements.
- Do not assume a planned feature is already implemented.

## Project Documentation

- `docs/REQUIREMENTS.md` — software requirements specification (functional requirements FR-01–FR-13, security requirements, scope).
- `docs/ARCHITECTURE.md` — proposed system architecture: backend modules, API design, database entities, encryption/key management, sharing, integrity and audit logging, plus known gaps in the existing code.

Read both before implementing any feature. If requirements, architecture and existing code conflict, report the conflict to the user before proceeding rather than silently picking one.

## Overview

"The Lockbox" — a two-package JavaScript monorepo. The root `package.json` only holds the shared formatter; install and run app commands inside each package:

- `backend/` — Express 5 API (ESM), Better Auth for authentication, Drizzle ORM on Postgres.
- `client/` — React 19 + Vite SPA, Tailwind CSS v4, React Router.

## Commands

Root (formatting, shared by both packages; config in `.oxfmtrc.json`):
- `npm run format` — format files in place with Oxfmt
- `npm run format:check` — check formatting without writing
- Format specific files: `npx oxfmt path/to/file.js`. The existing codebase has not been mass-reformatted yet, so `format:check` currently reports pre-existing files; format only files you touch.

Backend (`cd backend`):
- `npm run dev` — start API on port 3000 with `node --watch`
- `npm test` — run all tests (`node:test` + Supertest)
- Single file: `node --import ./tests/setup.js --test tests/authMiddleware.test.js`; single test: add `--test-name-pattern="returns 401"`
- `npm run generate` — generate a Drizzle migration from `db/schema.js` into `drizzle/`
- `npm run migrate` — apply migrations to `DATABASE_URL`

Client (`cd client`):
- `npm run dev` — Vite dev server on port 5173
- `npm test` — run Vitest once; `npm run test:watch` for watch mode
- Single file / test: `npx vitest run src/routes/AdminRoute.test.jsx -t "redirects"`
- `npm run lint` — ESLint (has pre-existing errors in `AuthContext.jsx`, `Login.jsx`, `Signup.jsx`)
- `npm run build` / `npm run preview`

## Testing

- **Backend:** tests live in `backend/tests/*.test.js`. `backend/app.js` builds and exports the Express app without listening (`index.js` only calls `listen`), so import `app` into Supertest. `tests/setup.js` is preloaded with `--import` and sets dummy env vars (unreachable `DATABASE_URL`, fake Google/Supabase credentials) that take precedence over `backend/.env` — tests must never reach real Postgres, Google or Supabase. Stub Better Auth with `mock.method(auth.api, "getSession", ...)` from `node:test`.
- **Client:** Vitest + React Testing Library + user-event on jsdom (`client/vitest.config.js` merges `vite.config.js`). Test files sit next to their source as `*.test.jsx`. Globals are off: import `describe`/`it`/`expect`/`vi` from `vitest`. `src/test/setup.js` runs RTL cleanup and resets `localStorage` and the `<html>` class. Mock `useAuth` (`../context/AuthContext`) or `authClient` (`lib/auth-client`) with `vi.mock`; jsdom has no `window.matchMedia`, so stub it.

**After every implementation change:** add or update tests for the changed behavior, run `npm test` in each affected package, run `npm run lint` in `client/` if client code changed, and run `npx oxfmt --check` on the files you changed (format them with `npx oxfmt <files>`). Report any failures rather than skipping them.

## Environment

`backend/.env` must define: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`.

Origins are hardcoded, not env-driven: backend allows `http://localhost:5173` (CORS in `backend/app.js` and `trustedOrigins` in `backend/auth.js`), and the client points at `http://localhost:3000` (`client/lib/auth-client.js`, `client/lib/axios.js`). Change all of these together.

## Architecture

**Auth (Better Auth, cookie sessions)**
- `backend/auth.js` configures Better Auth with the Drizzle adapter, email/password, Google OAuth, and the `admin` plugin (adds `role`, `banned`, impersonation fields).
- `backend/app.js` mounts the handler at `/api/auth/{*any}` **before** `express.json()` — body parsing must stay after it or Better Auth breaks.
- `backend/db/schema.js` holds the Better Auth tables (`user`, `session`, `account`, `verification`). If auth plugins change, regenerate the schema to match and run `generate` + `migrate`.
- `backend/middleware/authMiddleware.js` exports `authenticate` and `authenticateAdmin` (checks `user.role === "admin"`); they set `req.user` / `req.session`. Use these on new API routes.
- `backend/routes/` and `backend/controllers/` are empty placeholders for app routes; `backend/config/supabase.js` exports a service-role Supabase client (not yet used).

**Client**
- `client/lib/` (outside `src/`) holds `auth-client.js` (Better Auth React client with `adminClient`) and `axios.js` (`api` instance with base `/api` and `withCredentials` for cookie auth).
- `src/context/AuthContext.jsx` wraps `authClient.useSession()`; consume via `useAuth()` → `{ user, isPending }`.
- `src/App.jsx` defines all routes under `MainLayout`; gated routes nest inside `ProtectedRoute` (logged-in) or `AdminRoute` (role `admin`) layout routes in `src/routes/`, which redirect to `/login` with `state.from`.
- Site-wide copy, nav items, and social links live in `src/config/siteContent.js`.
- Styling: Tailwind v4 via `@tailwindcss/vite` (no tailwind config file). Dark mode is class-based (`@custom-variant dark` in `src/index.css`), toggled via `src/utils/theme.js` and persisted in `localStorage.theme`. Components commonly define class strings in a local `styles` object.
