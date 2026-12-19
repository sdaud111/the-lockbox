# AGENTS.md (Backend)

Guidance for AI coding agents working in `backend/` for **The Lockbox** — a university Information Security semester project (Node.js, Express 5, JavaScript/ESM, PostgreSQL + Drizzle ORM, Better Auth, Supabase Storage, `node:crypto`).

Prioritize correctness, security fundamentals, and understandable simplicity over overengineering. Consult `docs/` before implementing requirements, and never assume a planned feature is already implemented.

## Documentation

Read the relevant files in `docs/` before planning or modifying backend features (architecture, schema, middleware order, security requirements, pipelines, and API contracts live there rather than being duplicated here):

- `docs/REQUIREMENTS.md` — backend requirements (FR-01–FR-13), security requirements (§5), and scope. Read before planning or implementing any requirement.
- `docs/ARCHITECTURE.md` — backend state, directory structure, DB schema, middleware order, encryption/key management, upload/download pipelines, sharing, Supabase Storage isolation, and audit logging.
- `docs/IMPLEMENTATION_PLAN.md` — phased roadmap (Phases T and 0–7) with dependencies and verification criteria. Update as phases advance.
- `docs/PROGRESS.md` — checkbox tracker for phases, FRs, and security requirements. Keep synchronized as work is completed and verified.
- `docs/API_SPECIFICATION.md` — complete API contract shared with the frontend. Keep both this file and `../client/docs/API_SPECIFICATION.md` updated whenever endpoints, payloads, errors, rate limits, or statuses change.

If documentation files conflict with each other or with existing code, report the conflict to the user before proceeding rather than silently picking one.

## Agent Workflow

- **Phase planning & approval:** Before implementing any phase (or substantial feature), plan it first: divide it into clear tasks, list files to be created, modified, or deleted, highlight key design and security decisions, and wait for explicit user approval before writing code or running migrations.
- **Git:** This repository is a monorepo with `.git` at the project root (`..`), not inside `backend/`. Run git commands against the monorepo root (e.g., `git -C .. status` or from `..`). Before starting a substantial task, check `git status`; if significant completed work is uncommitted, propose committing it first in logical groups. Create a new branch for every feature, and commit/merge into `main` only after user review and before starting the next feature.
- **During changes:** Do not introduce new technologies or dependencies without discussing them first. Do not overwrite existing functionality without justification. Report incomplete work and known limitations.
- **Keep docs synchronized:** Update `docs/ARCHITECTURE.md`, `docs/IMPLEMENTATION_PLAN.md`, `docs/PROGRESS.md`, and both copies of `API_SPECIFICATION.md` whenever architecture, implementation, or API contracts change.
- **Explain code concisely:** Summarize the purpose of new modules, key functions/middleware/DB operations, request-response flows for new endpoints, and security decisions with their rationale.

## Commands

Run inside `backend/` unless noted (the monorepo root is `..`, where `.git` and `.oxfmtrc.json` live):

- `npm run dev` — start API on port 3000 with `node --watch`
- `npm test` — run all tests (`node:test` + Supertest)
- Single file/test: `node --import ./tests/setup.js --test tests/authMiddleware.test.js` (add `--test-name-pattern="returns 401"`)
- `npm run generate` — generate a Drizzle migration from `db/schema.js` into `drizzle/`
- `npm run migrate` — apply migrations to `DATABASE_URL`

Formatting (shared Oxfmt config at repo root `../.oxfmtrc.json`, run from repo root):

- Check: `npm run format:check` or `npx oxfmt --check backend/path/to/file.js`
- Format: `npx oxfmt backend/path/to/file.js`

## Testing

- Tests live in `tests/*.test.js` and import `app` from `app.js` into Supertest (`index.js` only calls `listen()`).
- `tests/setup.js` is preloaded via `--import` with dummy env vars that override `.env` — tests must never reach real Postgres, Google, or Supabase.
- Stub Better Auth with `mock.method(auth.api, "getSession", ...)` (`node:test`); mock DB operations and `storageService` methods in route/controller tests.
- **After every implementation change:** add or update tests, run `npm test` in `backend/`, and check formatting with `npx oxfmt --check` from the repo root (format with `npx oxfmt` if needed). Report failures rather than skipping them.

## Code Conventions & Guardrails

- **Language & modules:** JavaScript only (no TypeScript). ESM (`"type": "module"`); relative imports must include explicit `.js` extensions.
- **Formatting:** Shared root Oxfmt config (`../.oxfmtrc.json`: 2-space indent, 80-col width, double quotes, semicolons, trailing commas, LF).
- **Naming:**
  - Files: `<feature>.routes.js`, `<feature>.controller.js`, `<name>.service.js`, `<name>.hooks.js`, `<name>Middleware.js` / `upload.js`, `tests/*.test.js`.
  - Identifiers: `camelCase` for functions/variables; `UPPER_SNAKE_CASE` for constants and `AUDIT_ACTIONS`.
  - Database: `snake_case` SQL names mapped to `camelCase` Drizzle properties.
- **Layering & invariants:**
  - Follow `routes/` → `controllers/` → `services/`.
  - Read config only from `config/env.js`, never from `process.env` directly (except `drizzle.config.js`). `.env` is gitignored; keep `.env.example` in sync and never echo secret values in validation errors.
  - Keep all Supabase Storage calls inside `services/storage.service.js`.
  - Never hand-edit files in `drizzle/`; always generate migrations with `npm run generate` (adding an audit action = edit `AUDIT_ACTIONS` + `npm run generate`).
  - Errors: throw or call `next(err)` for generic status/5xx handling via `middleware/errorHandler.js` (Express 5 forwards async rejections), or respond directly with `res.status(4xx).json({ error: "<message>" })` when the client needs a specific message. Return `404` (not `403`) on unauthorized file/share/link access.
  - Audit logging: `await logEvent(req, action, options)` without `try/catch` (it never throws, and `audit_logs` is append-only).
- **Readability & comments:**
  - Prefer clear, descriptive names, single-responsibility functions, intermediate variables, and straightforward logic over clever one-liners or unnecessary abstractions.
  - Write a concise one-line comment (`// ...`) above each function summarizing what it does — no multi-line JSDoc blocks. Add brief inline comments only when the "why" is not obvious, and avoid redundant comments that restate the code.
