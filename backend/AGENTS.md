# AGENTS.md (Backend)

This file provides guidance to AI coding agents when working in `backend/` for **The Lockbox**.

## Project Context and Scope

**Project:** The Lockbox – Secure File Sharing System (Backend API)

**Purpose:** Express 5 REST API that powers authentication, authorization, encrypted file storage, controlled file sharing, integrity verification, audit logging, and administration for The Lockbox.

**Technology stack**

- Runtime & framework: Node.js, Express 5 (JavaScript, ESM)
- Database & ORM: PostgreSQL, Drizzle ORM (`drizzle-kit` for migrations)
- Authentication: Better Auth (email/password, Google OAuth, `admin` plugin, cookie sessions)
- File storage: Supabase Storage (private bucket, service-role access only)
- File encryption: AES-256-GCM envelope encryption via built-in `node:crypto` (`services/crypto.service.js`)
- Security middleware: `helmet` (security headers), `express-rate-limit` (auth, `/api`, and upload limiters)
- Upload & validation: `multer` (`memoryStorage`), `file-type` (magic-byte MIME detection)
- Testing & formatting: `node:test` + Supertest, shared Oxfmt config at repo root (`../.oxfmtrc.json`)

**Security objectives**

- Secure password hashing (Better Auth scrypt default)
- Authentication and server-side authorization (`404` on unauthorized file/share/link access)
- AES-256-GCM envelope encryption for files at rest
- HTTPS/TLS for data in transit (`https://` required when `NODE_ENV=production`)
- File integrity verification (SHA-256 + AES-GCM auth tags)
- Input validation, filename sanitization, and upload restrictions
- Rate limiting on sensitive endpoints
- Secure DB-backed HttpOnly cookie sessions
- Append-only audit logging with sensitive-field redaction

**Important instructions**

- This is a university semester project, not a production-grade commercial application.
- Prioritize correctness, security fundamentals, and understandable implementation.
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

- Explain the purpose of every new module and its responsibilities.
- Explain important functions, middleware, and database operations.
- Explain the request-response flow for new API endpoints.
- Explain security decisions and their rationale.
- Prefer straightforward, readable implementations over unnecessary abstractions.

**Agent behaviour**

- Explain your implementation plan before making changes.
- List files that will be created, modified, or deleted.
- Do not silently introduce new dependencies.
- Do not overwrite existing functionality without justification.
- Update documentation when architecture or implementation changes.
- Maintain `docs/IMPLEMENTATION_PLAN.md` as the backend implementation roadmap.
- Keep `docs/PROGRESS.md` checkboxes synchronized with completed backend work.
- Keep `docs/API_SPECIFICATION.md` updated whenever API endpoints, payloads, errors, or implementation statuses change, and keep it synchronized with `../client/docs/API_SPECIFICATION.md`.
- Report incomplete work and known limitations.

## Project Documentation

Read the relevant files in `backend/docs/` before implementing or changing backend features:

- `docs/REQUIREMENTS.md` — backend software requirements specification (FR-01–FR-13, security requirements §5, scope). Read before planning or implementing any requirement.
- `docs/ARCHITECTURE.md` — backend architecture, layering, database schema, encryption/key management, sharing, integrity verification, Supabase Storage isolation, and audit logging. Read when designing or modifying backend modules, schema, or security controls.
- `docs/IMPLEMENTATION_PLAN.md` — backend phased roadmap (Phase T and Phases 0–7) with dependencies and verification criteria. Read before starting a phase and update as phases advance.
- `docs/PROGRESS.md` — backend checkbox tracker for phases, functional requirements, and security requirements. Read for a quick status snapshot and check off items when completed and verified.
- `docs/API_SPECIFICATION.md` — complete API contract shared with the frontend (Better Auth and `/api/*` endpoints, payloads, error responses, rate limits, and statuses). Read when building endpoints and update both this file and `../client/docs/API_SPECIFICATION.md` whenever endpoints change.

If any documentation files conflict with each other or with the existing code, report the conflict to the user before proceeding rather than silently picking one.

## Commands

Run inside `backend/` unless noted:

- `npm run dev` — start API on port 3000 with `node --watch`
- `npm test` — run all tests (`node:test` + Supertest)
- Single file: `node --import ./tests/setup.js --test tests/authMiddleware.test.js`; single test: add `--test-name-pattern="returns 401"`
- `npm run generate` — generate a Drizzle migration from `db/schema.js` into `drizzle/`
- `npm run migrate` — apply migrations to `DATABASE_URL`

Formatting (shared Oxfmt config at repo root `../.oxfmtrc.json`):

- Check from repo root: `npm run format:check` (or `npx oxfmt --check backend/path/to/file.js`)
- Format from repo root: `npx oxfmt backend/path/to/file.js`

## Testing

- Tests live in `backend/tests/*.test.js`.
- `app.js` builds and exports the Express app without listening (`index.js` only calls `listen`), so import `app` into Supertest.
- `tests/setup.js` is preloaded with `--import` and sets dummy env vars (unreachable `DATABASE_URL`, fake Google/Supabase credentials, test `FILE_ENCRYPTION_KEY`) that take precedence over `.env` — tests must never reach real Postgres, Google, or Supabase.
- Stub Better Auth with `mock.method(auth.api, "getSession", ...)` from `node:test`.
- Mock `db.insert` / DB operations and `storageService` methods in route/controller tests.

**After every implementation change:** add or update tests for the changed behavior, run `npm test` in `backend/`, and run `npx oxfmt --check` on the changed files from the repo root (format them with `npx oxfmt` if needed). Report any failures rather than skipping them.

## Environment

`backend/.env` must define: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `CLIENT_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `FILE_ENCRYPTION_KEY` (32-byte base64 master key; plus optional `SUPABASE_STORAGE_BUCKET`, defaulting to `secure-files`; template: `.env.example`). `.env` is gitignored; `.env.example` is committed.

- `config/env.js` validates all env vars at import time (Postgres URL, `BETTER_AUTH_SECRET` ≥ 32 chars, http(s) origins normalized to origin form, optional `PORT` default 3000, 32-byte base64 `FILE_ENCRYPTION_KEY`, `https://` required for `BETTER_AUTH_URL`/`CLIENT_URL` when `NODE_ENV=production`) and exports a frozen `env` object.
- Always read config from `config/env.js`, never from `process.env` directly (only `drizzle.config.js` does, since `drizzle-kit` needs just `DATABASE_URL`).
- Validation errors list every problem and never echo secret values.

## Architecture

- **Auth (Better Auth, cookie sessions):** `auth.js` configures Better Auth with the Drizzle adapter, email/password, Google OAuth, `rateLimit: { enabled: true }` in all environments, the `admin` plugin (`defaultRole: "user"`, `adminRoles: ["admin"]`), and audit hooks (`services/authAudit.hooks.js`). `forwardTrustedClientIp` overwrites `X-Forwarded-For` with `req.ip` before the handler; if deployed behind a reverse proxy, set Express `trust proxy` so `req.ip` reflects the real client.
- **Middleware order in `app.js`** (tested in `tests/app.test.js`): `helmet` → `cors` → auth rate limiter on `AUTH_RATE_LIMITED_PATHS` → `forwardTrustedClientIp` on `/api/auth` → Better Auth handler at `/api/auth/{*any}` (must stay **before** `express.json()`) → `/api` rate limiter → `express.json({ limit: "100kb" })` → app routers → `notFound` → `errorHandler`. Limiters come from factories in `middleware/rateLimit.js`.
- **Errors (`middleware/errorHandler.js`):** Throw or call `next(err)` from routes (async rejections are forwarded by Express 5). Clients get `{ error: <status text> }` for 4xx (`err.status`) or `{ error: "Internal server error" }` for 5xx; 5xx details are logged via `console.error`. Respond directly with `res.status(4xx).json({ error })` when the client needs a specific message.
- **Database (`db/schema.js`):** Holds Better Auth tables (`user`, `session`, `account`, `verification`), `audit_logs` (uuid PK, nullable `actor_user_id` `ON DELETE SET NULL`, `audit_action` enum built from `AUDIT_ACTIONS`, `resource_type`/`resource_id` text without FK, `success`, `ip_address`, `user_agent`, `details` jsonb, `created_at` timestamptz; indexes on `(actor_user_id, created_at)`, `created_at`, `action`), and `files` (uuid PK, `owner_id` `ON DELETE CASCADE`, `original_name`, `mime_type`, `size_bytes`, unique `storage_path`, `sha256` `char(64)`, `is_encrypted`, nullable `iv`/`auth_tag`/`encrypted_key`/`key_iv`/`key_auth_tag`, timestamps; index on `(owner_id, created_at)`). Migrations in `drizzle/` are generated, never hand-edited. Adding an audit action = edit `AUDIT_ACTIONS` + `npm run generate`.
- **Audit logging:** Call `await logEvent(req, action, { resourceType, resourceId, success, details, actorUserId })` from `services/audit.service.js`. It reads actor from `actorUserId` or `req.user.id` (else `null`), IP from `req.ip`, and user agent from the header; redacts sensitive keys and binary data via `sanitizeDetails`; and never throws (resolves `false` and logs on failure). `audit_logs` is append-only (no update/delete code paths).
- **Auth middleware (`middleware/authMiddleware.js`):** Exports `authenticate` and `authenticateAdmin` (checks `user.role === "admin"`); both set `req.user` and `req.session`.
- **File upload & storage (`POST /api/files`):** `routes/files.routes.js` → `controllers/files.controller.js` chains `authenticate` → `createUploadLimiter()` → `uploadSingleFile` (`middleware/upload.js`, Multer `memoryStorage()`, 10 MB / 1 file) → `validateUploadedFile` (`services/fileValidation.service.js`, 13 MIME types / 14 extensions, magic-byte & UTF-8 checks, filename sanitization) → plaintext `sha256` + AES-256-GCM envelope encryption (`services/crypto.service.js`) → upload ciphertext (`application/octet-stream`) to private `SUPABASE_STORAGE_BUCKET` (`secure-files` by default) at `<ownerId>/<fileId>.enc` via `services/storage.service.js` (the sole importer of `config/supabase.js`) → insert `files` row (deletes storage object on DB failure) → audit `FILE_UPLOAD` / `FILE_UPLOAD_REJECTED`.

## Project Conventions

- **Language & Modules:** JavaScript only (no TypeScript). ESM (`"type": "module"`); relative imports must include explicit `.js` extensions.
- **Formatting:** Shared Oxfmt config (`../.oxfmtrc.json`: 2-space indent, 80-column print width, double quotes, semicolons, trailing commas, LF line endings).
- **Naming Conventions:**
  - Files: `<feature>.routes.js`, `<feature>.controller.js`, `<name>.service.js`, `<name>.hooks.js`, `<name>Middleware.js` / `upload.js`, tests in `tests/*.test.js`.
  - Identifiers: `camelCase` for functions and variables, `UPPER_SNAKE_CASE` for constants and `AUDIT_ACTIONS`.
  - Database: `snake_case` SQL table/column names mapped to `camelCase` Drizzle properties. Always generate migrations via `npm run generate`; never hand-edit files in `drizzle/`.
- **Layering & API Conventions:** Follow `routes/` → `controllers/` → `services/`. Read backend config only from `config/env.js` (except `drizzle.config.js`). Keep all Supabase Storage calls inside `services/storage.service.js`. Return JSON errors as `{ error: "<message>" }`. Return `404` (not `403`) for unauthorized file/share/link access to avoid revealing resource existence. Always `await logEvent(...)` without `try/catch` (it never throws).
- **Comments & Function Documentation:** Write a concise **one-line description comment** (`// ...`) above each function summarizing what it does. Do **not** write long multi-line JSDoc blocks or verbose paragraph comments. Add brief inline comments only when the reasoning ("why") is not obvious, and avoid redundant comments that merely restate the code.

### Code Readability

- Prioritize clean, readable, and maintainable code over overly compact or clever solutions.
- Use clear, descriptive variable and function names.
- Keep functions focused on a single responsibility.
- Prefer straightforward logic over unnecessary abstractions or nested expressions.
- Use intermediate variables when they make operations or intent easier to understand.
- Avoid cryptic shorthand and unnecessary one-liners.
- Keep function header comments to a single line describing what the function does, not long multi-line blocks.
- Use consistent formatting and follow the existing project conventions.
- Avoid redundant comments that simply repeat what the code already says.
- Keep implementations simple without sacrificing correctness or security.
