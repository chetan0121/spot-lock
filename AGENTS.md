# AI Agent Instructions

## 1. Read First
- Read `docs/requirements.md` and `docs/architecture.md`.
- Read relevant documents in `docs/decisions/`.
- Inspect relevant source files, tests, project structure, and `git status`.
- Treat project documentation as the source of truth. Never invent requirements or silently change approved decisions.

## 2. Mandatory TDD

Follow one Red-Green-Refactor cycle at a time.

**RED**
- Write exactly ONE focused test for the smallest next behavior.
- Run it and confirm it fails for the expected behavioral reason.
- Compilation errors, missing modules, configuration issues, and unrelated failures are invalid RED results.
- Stop and report the test and suggested `test:` commit message.

**GREEN**
- Implement the minimum production code to pass the test.
- Do not modify or weaken the test to make it pass.
- Run the test and confirm it passes.
- Stop and report the changes and suggested `feat:` or `fix:` commit message.

**REFACTOR**
- Optional. Refactor only when meaningfully beneficial.
- Preserve behavior and run relevant tests.
- Suggest a `refactor:` commit message.

**Rules**
- Never implement behavior before its failing test exists.
- Never write multiple test cases in advance or implement multiple behaviors in one cycle.
- Tests must verify observable behavior.
- Add regression tests for bug fixes.
- Never skip tests or claim unverified results.
- Documentation-only changes do not require TDD.

## 3. Code Quality
- Follow Clean Code principles and SOLID where appropriate.
- Keep functions, classes, and modules focused on clear responsibilities.
- Use meaningful names and keep code readable and straightforward.
- Avoid duplication, unnecessary complexity, deep nesting, and oversized functions.
- Prefer composition and clear interfaces over tightly coupled implementations.
- Apply dependency inversion and dependency injection where they provide genuine value.
- Avoid premature abstractions, overengineering, and unnecessary design patterns.
- Keep business logic independent of infrastructure where the approved architecture allows it.
- Handle errors explicitly and maintain consistent coding conventions.

## 4. Implementation
- Follow the approved architecture, existing patterns, and project conventions.
- Make only requested or necessary changes.
- Avoid unnecessary dependencies, abstractions, and scope creep.
- Preserve security, authorization, validation, and database transaction guarantees.
- Ask before significant product, architecture, security, or database decisions.
- Never overwrite unrelated user changes or expose secrets.

## 5. Git
- Suggest meaningful commit messages after each phase.
- Follow commit conventions and AI co-author requirements in `docs/requirements.md`.
- Never commit, amend, rebase, push, or modify Git history without explicit permission.

## 6. Verification
- Run relevant tests, type checks, and linters.
- Review the final diff and Git status.
- Report changed files, commands executed, actual results, and unresolved issues.
- Never claim checks passed unless they were actually executed.

## 7. Communication
- Keep updates concise.
- State the current TDD phase.
- Complete only the requested phase, then stop and wait for instructions.

## 8. Session Learnings & Project Conventions
- **Shell & Cross-Platform Scripts:** On Windows PowerShell, use `npm.cmd` / `npx.cmd` when `npm.ps1` is blocked. Use forward slashes (`../.gitignore`) in `package.json` scripts and `--env-file-if-exists=.env` in Node scripts so they run identically on Windows and Linux CI.
- **Git Commit Format:** Use `git commit --cleanup=verbatim -F -` with **two empty lines** before `Co-authored-by: Antigravity <noreply@google.com>`. Do not write redundant "with assistance from Antigravity" text in the commit body.
- **Safe Edits & RED Tests:** Include unique surrounding context in `edit_file` targets so a single edit never hits multiple blocks. For a new module's first RED test, add a minimal pass-through/no-op stub so Vitest fails for the expected behavioral assertion rather than a missing-module error.
- **API & Product Conventions (for Frontend & Backend):**
  - Status codes: `400` invalid input, `404` missing resource, `409` state/capacity conflict.
  - Currency is INR in integer **paise**; event `dateTime` and `endsAt` are in **IST (`Asia/Kolkata`)** with no user/admin timezone switching.
  - Event statuses are derived (`Available`, `Full`, `Started`, `Ended`); event cancellation is out of scope (only booking cancellation exists).
  - `GET /api/auth/me` returns `{ user: { name, role } }` loaded from PostgreSQL.
  - Bounds to prevent PostgreSQL `INT4` overflow: `MAX_TICKET_PRICE_PAISE_PER_BOOKING = 10_000_000`, `MAX_BOOKING_TOTAL_PAISE = 2_000_000_000`, `MAX_POSSIBLE_TOTAL_SEATS = 10_000_000`.
  - Event `dateTime` must be strictly in the future (`> now`) on both create and update, with `endsAt > dateTime`.