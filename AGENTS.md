# Project Instructions for AI Agents

## 1. Project scope and source of truth

- Read `docs/requirements.md` first for required and optional product behavior, then `docs/architecture.md` for the agreed technical design. Read `docs/folder-struct.md` when relevant; it is an estimate, not a fixed blueprint. If a document has moved, locate the current copy. If the requirements are missing or conflict, ask before proceeding.
- This is an event-ticket-booking monorepo: an Express/TypeScript API and a React/TypeScript SPA backed by PostgreSQL and Prisma. Product requirements and architecture are documented separately; do not change either without the user's approval.
- Keep backend and frontend as separate npm packages, each with its own package manifest, lockfile, `node_modules`, TypeScript, ESLint, and Prettier configuration. Do not add a root package manifest, root dependencies, npm workspaces, or shared tooling configurations.
- Implement only the event browsing/search, authentication, admin event management, booking, and cancellation scope in the requirements. Do not add payments, refresh tokens, a session table, or optional features unless requested.
- The current workspace contains project documentation and partial backend setup; do not assume product features or the frontend are implemented. Treat the folder structure as an estimate and inspect the actual tree before assuming code or tools exist.

## 2. Required development workflow

- For behavior changes, follow **Red → Green → Refactor**:
  1. Write a focused test for the expected behavior and run it to confirm it fails for the intended reason.
  2. Implement the smallest change that makes it pass.
  3. Refactor only when useful, then rerun relevant tests.
- Do not create empty commits or tests that merely restate implementation details. Documentation-only changes do not require tests unless documentation tests exist.
- Before editing, inspect relevant code, tests, and `git status`. Preserve unrelated work and never overwrite or revert changes you did not make.
- If context depends on prior work or a decision is unclear, inspect relevant recent commit history as well as the current files. Current requirements and code take precedence over assumptions based on history.

## 3. Testing standards

- Use the tools and test commands configured in the relevant app package: Vitest for both apps, Supertest for backend HTTP integration tests, and React Testing Library with jsdom for frontend component tests.
- Keep unit tests isolated and focused on rules, schemas, and helpers. Cover valid and invalid inputs, boundary conditions, authorization failures, and regression cases.
- Backend integration tests must use the dedicated PostgreSQL test database via `TEST_DATABASE_URL`. Verify the target before running destructive setup or cleanup. Never use development or production data, and do not mock Prisma in database integration tests.
- Test booking and cancellation atomicity, including overselling and duplicate/concurrent cancellation. Frontend tests should assert visible user behavior, including validation, loading, empty, success, and error states.
- Maintain at least **85% coverage separately for backend and frontend** for statements, branches, functions, and lines. Exclude tests, generated code, and configuration from the measured application code; report all four metrics and explain exclusions. Do not add meaningless tests to reach the target.
- End-to-end tests and CI are optional; do not add them unless requested or needed to meet an agreed requirement.

## 4. Architecture and code quality

- Respect the backend/frontend boundary and each app's independent dependencies and configuration. Do not introduce shared packages, layers, or abstractions without a concrete need.
- Keep HTTP handling, validation, business rules, persistence, authentication, and authorization responsibilities clear. Authentication verifies the JWT and loads the current user; authorization checks the current database role.
- Follow SOLID principles proportionately. Prefer small, readable modules and existing project patterns over speculative abstractions or premature generalization.
- Validate all client input on the server with Zod; frontend validation improves usability but is not a security boundary. Keep types explicit and avoid unsafe casts.
- Surface failures clearly using established error handling. Do not silently swallow exceptions or return success-shaped fallbacks. Never log passwords, tokens, secrets, or unredacted connection strings.

## 5. Security, persistence, and concurrency

- Follow the JWT, cookie, CORS, and CSRF rules in `docs/architecture.md`. Never trust a user ID, role, or ownership claim supplied by the client.
- Store password hashes, never plaintext passwords. Public registration must not grant admin access; use the documented idempotent admin seed.
- Preserve database constraints, foreign keys, and committed Prisma migrations. Keep development, test, and optional production databases isolated.
- Booking and cancellation must be atomic. Use transactions and conditional database updates so concurrent requests cannot oversell seats or restore seats more than once.
- Do not choose destructive event-deletion behavior for events with existing bookings, or invent currency/rounding/time-zone rules. Ask the user when implementation reaches these unspecified product or data decisions.

## 6. Git and documentation

- Never commit, amend, rebase, push, or otherwise change Git history unless the user explicitly asks. Do not use destructive Git commands to discard work.
- Follow the commit format and AI co-author requirements in `docs/requirements.md`. After each coherent change set, provide a suggested commit message, but do not commit it.
- Treat `docs/requirements.md` as the source of truth for product behavior and `docs/architecture.md` as the record of approved technical decisions. Update directly related documentation when asked or when a code change makes it necessary; avoid duplicating requirements across documents. Ask before adding decision-record documents.
- Treat `docs/folder-struct.md` as an estimate. Update it only when the intended layout changes; do not force implementation to match speculative filenames.

## 7. Agent behavior and verification

- First identify the requested outcome, relevant files, and the smallest safe change. For multi-step work, state a brief plan; do not create unrelated tracking or planning files.
- Ask before making significant product, security, database, or architectural decisions. For optional features, scope changes, or conflicting requirements, pause and ask rather than silently choosing.
- Make only requested or directly necessary changes. Avoid overengineering, dependency additions, unrelated cleanup, and scope creep.
- Run the smallest relevant tests, type checks, or linters after changes. Review the final diff and report changed files, checks run, results, and any limitations. Never claim verification that was not performed.
