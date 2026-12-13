# Event Ticket Booking System — Architecture

This document records the agreed technical design. `requirements.md` defines the required and optional product behavior; this file describes the selected implementation approach. Follow the reading order in the root `AGENTS.md`.

Treat the structure as a guide, not a rigid blueprint. Do not change a confirmed architectural decision or settle an open product decision without the user's approval.

## 1. Application structure

Build one Git repository containing two independent npm applications:

- `backend/`: REST API.
- `frontend/`: React single-page application.

Each application owns its `package.json`, lockfile, `node_modules`, TypeScript, ESLint, and Prettier configuration. Run package installation and scripts from the relevant application directory. Do not add a root package manifest, root dependencies, npm workspaces, shared tooling configuration, or shared-code package without approval. See the repository layout in [README.md](../README.md) for the current directory structure.

## 2. Agreed technology stack

| Area | Choice |
|---|---|
| Runtime and language | Node.js LTS and TypeScript |
| Backend | Express |
| Database | PostgreSQL |
| ORM and migrations | Prisma |
| Input validation | Zod |
| Password hashing | Argon2 |
| Authentication | Signed JWT using `jsonwebtoken`, carried in an `HttpOnly` cookie |
| Backend tests | Vitest and Supertest |
| Frontend | React, TypeScript, and Vite |
| Styling | Tailwind CSS v4 |
| Routing | React Router |
| HTTP client | Axios |
| Frontend tests | Vitest, jsdom, React Testing Library, jest-dom, and user-event |
| Coverage | `@vitest/coverage-v8` in both applications |
| Code quality | Independent TypeScript, ESLint, and Prettier dependencies/configuration in each application |

Use React as a client-side SPA; do not introduce Next.js.

## 3. Application boundaries

Keep the backend and frontend independently understandable and configured.

- The backend owns HTTP routing, server-side validation, authentication, authorization, business rules, Prisma persistence, and safe error responses.
- The frontend owns presentation, client-side navigation, form usability, and API calls. Client-side checks are for user experience and never replace server validation.
- Keep authentication (verify the token and load the current user) distinct from authorization (check the user's current database role).
- Introduce shared packages, layers, or abstractions only for a concrete need and with the user's approval.

## 4. Authentication and browser security

### 4.1 Stateless access tokens

- Use signed JWT access tokens without a server-side session table, refresh token, or token-revocation field.
- Put only the user ID in the JWT `sub` claim; do not include the full user record or role.
- Set a 24-hour token expiry. Verify its signature and expiry on every protected request; do not merely decode it.
- Load the user and current role from PostgreSQL for protected requests. The database is authoritative for roles.
- Public registration always creates a normal user and never accepts a role from the request. Create the initial admin using an idempotent Prisma seed.
- On logout, clear the browser cookie. With no server-side revocation, a copied token remains valid until it expires.

### 4.2 Cookie and cross-origin configuration

Store the access token in a cookie named `access_token`, with a 24-hour `Max-Age`, `httpOnly: true`, and `path: "/"`.

- Local development over HTTP: `sameSite: "lax"` and `secure: false`.
- If deployed over HTTPS using the default Vercel frontend and Render API domains: `sameSite: "none"` and `secure: true`. `SameSite=None` requires `Secure`.

Set Axios `withCredentials: true`. Configure credentialed CORS with the exact frontend origin; never combine credentials with `Access-Control-Allow-Origin: *`. Protect state-changing requests by validating the request `Origin`; do not rely on `SameSite` alone.

## 5. Database and environment design

- Use PostgreSQL for development and integration tests. Run separate local Docker Compose databases for development and tests; never use development or production data for integration tests.
- Use Prisma for schema management and persistence. Commit versioned migrations so databases can be set up and updated reproducibly.
- A Docker named volume may persist development data across container restarts. Keep the test database separate from development and, if configured, production.
- Keep local environment values in `backend/.env` (from `backend/.env.example`) and `frontend/.env` (from `frontend/.env.example`). The backend development process uses `DATABASE_URL`; integration tests must connect using the dedicated local `TEST_DATABASE_URL` (`backend/compose.yaml`). On the frontend, `VITE_API_BASE_URL` is optional and defaults to `/api` (Vite dev proxy) when empty. Do not commit real credentials.
- Use `NODE_ENV=development` locally and `NODE_ENV=production` when deployed. Test tooling may set `NODE_ENV=test`; it is not an application behavior mode or a separate flag. Select the dedicated test database explicitly.
- Validate required configuration at startup. Before running database integration tests, fail if the test URL is missing, invalid, unreachable, or not the dedicated test database.
- Verify database reachability before the API accepts requests. Log a safe error and exit non-zero if startup cannot connect.
- Never log passwords, tokens, secrets, or unredacted connection strings. In production, return generic API errors and keep safe diagnostic details in server logs.

## 6. Booking and cancellation integrity

Booking and cancellation must be atomic, using Prisma transactions and conditional database updates:

- Booking must only reduce available seats when enough seats remain; do not rely on a prior read followed by an unconditional write.
- Cancellation must update only a still-confirmed booking and restore seats within the same transaction.
- Preserve database constraints and foreign keys. A booking stores the total price at booking time so later event price changes do not alter historical bookings.

Approved product rules:
- Deleting an event (`DELETE /api/events/:id`) is allowed only when no booking records exist for that event; if any confirmed or cancelled bookings exist, reject with `409 Conflict`.
- Currency is Indian Rupee (INR) stored as integer paise; event date/time values (`dateTime`, `endsAt`) are stored and handled in IST (`Asia/Kolkata`, UTC+05:30) without user/admin time-zone switching.
- Event statuses (`Available`, `Full`, `Started`, `Ended`) are derived from `dateTime`, `endsAt`, and `availableSeats`. Event cancellation is out of scope; only individual booking cancellation is supported.
- `PUT /api/events/:id` must not modify `totalSeats` or `availableSeats`; `POST /api/events/:id/add-seats` atomically increments both `totalSeats` and `availableSeats`.

## 7. Testing architecture

- Use Vitest for both apps. Use Supertest for backend HTTP integration tests and React Testing Library with jsdom for frontend component tests.
- Backend database integration tests use the real, dedicated PostgreSQL test database and must not mock Prisma. Unit tests may isolate logic and mock external dependencies.
- Frontend component tests may mock API responses and should assert visible user behavior.
- Maintain the separate backend and frontend coverage targets and report metrics as specified in `requirements.md`.
- End-to-end testing and CI are optional; add them only if requested or needed to meet an agreed requirement.

## 8. Optional hosting

Deployment is optional. If the user chooses to deploy, the current provider choices are:

- Frontend: Vercel (configured with `frontend/vercel.json` SPA rewrites and `VITE_API_BASE_URL` pointing to the deployed API origin).
- Backend: Render (Build Command runs `npm install && npm run build && npm run prisma:migrate:deploy && npm run prisma:seed`, Start Command runs `npm run start`).
- Production PostgreSQL: Neon

Keep production configuration in the hosting providers' environment settings, not in committed files. A `GET /health` endpoint is optional and is useful if deployment or monitoring requires it.
