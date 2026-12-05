# AGENTS.md

This file provides guidance to AI coding agents when working with code in this repository.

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
- File encryption: AES-256-GCM (`crypto.service.js`)
- Tooling: Oxfmt (formatting, root), ESLint (client), Vitest + React Testing Library + jsdom (client tests), `node:test` + Supertest (backend tests)
- Security middleware (installed): `helmet` (security headers), `express-rate-limit` (sign-in/sign-up and other credential endpoints, `/api` routes, and file uploads)
- Backend upload dependencies (installed): `multer` (multipart uploads), `file-type` (magic-byte MIME detection)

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
- Before starting a new substantial task, check `git status` for significant completed work that is still uncommitted (e.g. a finished phase or feature with passing tests). If there is any, propose committing it first, in logically grouped commits, so new work starts from a clean, recoverable state.

## Agent Workflow and Behaviour

**Git workflow**

- Create a new branch for every feature.
- Commit and merge into `main` only after the user has reviewed the changes, and before starting the next feature.

**Explain the code concisely**

- Explain the purpose of every new module and its responsibilities.
- Explain important functions, middleware and database operations.
- Explain the request-response flow for new API endpoints.
- Explain security decisions and their rationale.
- Prefer straightforward, readable implementations over unnecessary abstractions.

**Agent behaviour**

- Explain your implementation plan before making changes.
- List files that will be created, modified or deleted.
- Do not silently introduce new dependencies.
- Do not overwrite existing functionality without justification.
- Update documentation when architecture or implementation changes.
- Maintain `docs/implementation_plan.md` as the implementation roadmap.
- Report incomplete work and known limitations.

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
- Format specific files: `npx oxfmt path/to/file.js`. The whole codebase is formatted, so `format:check` must stay clean.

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
- `npm run lint` — ESLint (currently clean)
- `npm run build` / `npm run preview`

## Testing

- **Backend:** tests live in `backend/tests/*.test.js`. `backend/app.js` builds and exports the Express app without listening (`index.js` only calls `listen`), so import `app` into Supertest. `tests/setup.js` is preloaded with `--import` and sets dummy env vars (unreachable `DATABASE_URL`, fake Google/Supabase credentials) that take precedence over `backend/.env` — tests must never reach real Postgres, Google or Supabase. Stub Better Auth with `mock.method(auth.api, "getSession", ...)` from `node:test`.
- **Client:** Vitest + React Testing Library + user-event on jsdom (`client/vitest.config.js` merges `vite.config.js`). Test files sit next to their source as `*.test.jsx`. Globals are off: import `describe`/`it`/`expect`/`vi` from `vitest`. `src/test/setup.js` runs RTL cleanup and resets `localStorage` and the `<html>` class. Mock `useAuth` (`../context/useAuth`) or `authClient` (`lib/auth-client`) with `vi.mock`; jsdom has no `window.matchMedia`, so stub it.

**After every implementation change:** add or update tests for the changed behavior, run `npm test` in each affected package, run `npm run lint` in `client/` if client code changed, and run `npx oxfmt --check` on the files you changed (format them with `npx oxfmt <files>`). Report any failures rather than skipping them.

## Environment

`backend/.env` must define: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `CLIENT_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `FILE_ENCRYPTION_KEY` (32-byte base64 master key; plus optional `SUPABASE_STORAGE_BUCKET`, defaulting to `secure-files`; template: `backend/.env.example`). `client/.env` must define `VITE_API_URL` (template: `client/.env.example`). `.env` files are gitignored; `.env.example` files are committed.

Origins are env-driven:

- Backend: `backend/config/env.js` validates **all** backend env vars at import (Postgres URL, `BETTER_AUTH_SECRET` ≥ 32 chars, http(s) origins normalized to origin form, optional `PORT` default 3000, https required for `BETTER_AUTH_URL`/`CLIENT_URL` when `NODE_ENV=production`) and exports a frozen `env` object. Read config from `env`, never from `process.env` directly (only `drizzle.config.js` does, since drizzle-kit needs just `DATABASE_URL`). Errors list every problem and never echo secret values.
- Client: `client/lib/env.js` reads `VITE_API_URL` (used by `lib/auth-client.js` and `lib/axios.js`, which appends `/api`). `VITE_` values are public — never put secrets there. Google's `callbackURL` uses `window.location.origin`, so it must equal the backend's `CLIENT_URL`.
- Tests use fixed fake origins: `backend/tests/setup.js` (`CLIENT_URL`, `BETTER_AUTH_URL`) and `test.env.VITE_API_URL` in `client/vitest.config.js` (which also runs `lib/**/*.test.js`).

## Architecture

**Auth (Better Auth, cookie sessions)**

- `backend/auth.js` configures Better Auth with the Drizzle adapter, email/password, Google OAuth, its built-in rate limiter (`rateLimit.enabled: true` in all environments), and the `admin` plugin (`defaultRole: "user"`, `adminRoles: ["admin"]`; adds `role`, `banned`, impersonation fields). Better Auth takes the client IP from `X-Forwarded-For`, so `forwardTrustedClientIp` overwrites it with `req.ip`; if deployed behind a reverse proxy, set Express `trust proxy` so `req.ip` is the real client.
- `backend/app.js` mounts the handler at `/api/auth/{*any}` **before** `express.json()` — body parsing must stay after it or Better Auth breaks.
- Middleware order in `backend/app.js` (tested in `tests/app.test.js`): `helmet` → `cors` → auth rate limiter on `AUTH_RATE_LIMITED_PATHS` → `forwardTrustedClientIp` on `/api/auth` → Better Auth handler → `/api` rate limiter → `express.json({ limit: "100kb" })` → app routers → `notFound` → `errorHandler`. Mount new routers where the "App routers go here" comment is. Limiters come from factories in `middleware/rateLimit.js` (in-memory store, per IP); tests build fresh instances with small limits.
- `middleware/errorHandler.js`: throw or `next(err)` from routes (async rejections are forwarded by Express 5). Clients get only `{ error: <status text> }` for 4xx (`err.status`) or `{ error: "Internal server error" }`; 5xx details are logged with `console.error`. Respond directly with `res.status(4xx).json({ error })` when the client needs a specific message.
- `backend/db/schema.js` holds the Better Auth tables (`user`, `session`, `account`, `verification`). If auth plugins change, regenerate the schema to match and run `generate` + `migrate`. It also holds app tables: `audit_logs` (uuid PK; nullable `actor_user_id` → `user.id` `ON DELETE SET NULL`; `action` is the `audit_action` pgEnum built from the exported `AUDIT_ACTIONS`; `resource_type`/`resource_id` text with no FK so logs survive deletes; `success`, `ip_address`, `user_agent`, `details` jsonb, `created_at` timestamptz; indexes on `(actor_user_id, created_at)`, `created_at`, `action`) and `files` (uuid PK; `owner_id` → `user.id` `ON DELETE CASCADE`; `original_name`, `mime_type`, `size_bytes`, unique `storage_path`, `sha256` `char(64)`, `is_encrypted` boolean default `false`, nullable encryption metadata `iv`/`auth_tag`/`encrypted_key`/`key_iv`/`key_auth_tag`, `created_at`/`updated_at` timestamptz; index on `(owner_id, created_at)`). Migrations in `drizzle/` are generated, never hand-edited. Adding an audit action = edit `AUDIT_ACTIONS` + `generate`.
- Audit logging: call `logEvent(req, action, { resourceType, resourceId, success, details, actorUserId })` from `backend/services/audit.service.js`. It takes the actor from `actorUserId` or `req.user.id` (else null), the IP from `req.ip` (never raw `X-Forwarded-For`), and the user agent from the header; it redacts sensitive `details` keys (passwords, tokens, secrets, keys/IV/auth tags, cookies, content) and binary data via `sanitizeDetails`. It never throws (resolves `false` and logs on failure), so `await` it without try/catch. `audit_logs` is append-only: no update/delete code paths. Tests mock `db.insert` with `mock.method(db, "insert", ...)`. Better Auth sign-up, sign-in, and sign-out events are audited via `backend/services/authAudit.hooks.js` wired into `backend/auth.js` (`hooks.before` / `hooks.after`).
- `backend/middleware/authMiddleware.js` exports `authenticate` and `authenticateAdmin` (checks `user.role === "admin"`); they set `req.user` / `req.session`. Use these on new API routes.
- File upload & storage: `POST /api/files` (`backend/routes/files.routes.js` → `backend/controllers/files.controller.js`) chains `authenticate` → `createUploadLimiter()` → `uploadSingleFile` (`backend/middleware/upload.js`, Multer `memoryStorage()` capped at 10 MB / 1 file) → `validateUploadedFile` (`backend/services/fileValidation.service.js`, sanitizes filenames and validates extension + magic-byte/UTF-8 content for PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, TXT, CSV, JPEG, PNG, WEBP, GIF) → computes plaintext `sha256` and encrypts with AES-256-GCM envelope encryption via `backend/services/crypto.service.js` (`FILE_ENCRYPTION_KEY` wraps a random per-file DEK) → uploads ciphertext (`application/octet-stream`) to the private `SUPABASE_STORAGE_BUCKET` (`secure-files` by default) at `<ownerId>/<fileId>.enc` via `backend/services/storage.service.js` (the only module importing `backend/config/supabase.js`) → inserts the `files` row with `is_encrypted: true` and wrapped key/IV/tag metadata (deleting the storage object if DB insert fails).

**Client**

- `client/lib/` (outside `src/`) holds `auth-client.js` (Better Auth React client with `adminClient`) and `axios.js` (`api` instance with base `/api` and `withCredentials` for cookie auth).
- `src/context/AuthContext.jsx` (`AuthProvider`) wraps `authClient.useSession()`; consume via `useAuth()` from `src/context/useAuth.js` → `{ user, isPending }`. The context object and hook live in the `.js` file so the `.jsx` file exports only components (required by the `react-refresh` lint rule).
- `src/App.jsx` defines all routes under `MainLayout`; gated routes nest inside `ProtectedRoute` (logged-in) or `AdminRoute` (role `admin`) layout routes in `src/routes/`, which redirect to `/login` with `state.from`.
- Site-wide copy, nav items, and social links live in `src/config/siteContent.js`.
- Styling: Tailwind v4 via `@tailwindcss/vite` (no tailwind config file). Dark mode is class-based (`@custom-variant dark` in `src/index.css`), toggled via `src/utils/theme.js` and persisted in `localStorage.theme`. Components commonly define class strings in a local `styles` object.

### Code Readability

- Prioritize clean, readable, and maintainable code over overly compact or clever solutions.
- Use clear, descriptive variable and function names.
- Keep functions focused on a single responsibility.
- Prefer straightforward logic over unnecessary abstractions or nested expressions.
- Use intermediate variables when they make operations or intent easier to understand.
- Avoid cryptic shorthand and unnecessary one-liners.
- Add concise comments when the reasoning behind a piece of code is not immediately obvious.
- Use consistent formatting and follow the existing project conventions.
- Avoid redundant comments that simply repeat what the code already says.
- Keep implementations simple without sacrificing correctness or security.
