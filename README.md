# SpotLock — Event Ticket Booking System

SpotLock is a full-stack Event Ticket Booking System built with strict Test-Driven Development (Red–Green–Refactor) and clean, modular TypeScript across an independent Express/PostgreSQL backend and React/Tailwind CSS frontend.

For detailed product rules and technical design, see [docs/requirements.md](docs/requirements.md) and [docs/architecture.md](docs/architecture.md).

---

## Features

### User Capabilities
- **Authentication:** Register, log in, log out, and persist session state via an `HttpOnly` JWT cookie (`access_token`).
- **Event Discovery & Search:** Browse upcoming events and search/filter across all non-deleted events by name, venue, category, date range, price range (INR), and multi-select derived status (`Available`, `Full`, `Started`, `Ended`).
- **Ticket Booking:** Book one or more tickets for upcoming events with real-time total calculation and atomic seat decrements. Booking is disabled when an event is `Full`, `Started`, or `Done`.
- **My Bookings & Cancellation:** View personal booking history with booking-time total price snapshots and cancel eligible `confirmed` bookings before the event starts (atomically restoring seats once).

### Admin Capabilities
- **Event Management:** Create, update (without altering seat capacity), and delete events (rejected with `409 Conflict` if any bookings exist).
- **Capacity Management:** Atomically add seats to an event via `POST /api/events/:id/add-seats`.
- **Role Protection:** All admin routes and UI views are guarded by server-side authentication and PostgreSQL-backed role authorization.

### Domain Conventions
- **Currency:** Indian Rupee (INR) stored as integer **paise** (`ticketPrice * tickets`) with no floating-point rounding.
- **Time Zone:** Event start (`dateTime`) and end (`endsAt`) times are stored and displayed in **IST (`Asia/Kolkata`, UTC+05:30)**.
- **Derived Statuses:** `Available` (upcoming with seats > 0), `Full` (upcoming with 0 seats), `Started` (start ≤ now < end), `Ended` (now ≥ end).

---

## Architecture & Tech Stack

The repository contains two independent npm applications with no root `package.json` or shared workspace package:

| Layer | Technology |
|---|---|
| **Backend** | Node.js (`>=26`), TypeScript, Express 5, Zod, Argon2, `jsonwebtoken` |
| **Database & ORM** | PostgreSQL 17 (Docker Compose), Prisma 7 (versioned migrations + seed) |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Axios |
| **Testing & Coverage** | Vitest, Supertest, React Testing Library, jsdom, `@vitest/coverage-v8` |
| **Code Quality** | Independent ESLint, Prettier, and TypeScript configs per app |

### Repository Layout

```text
spot-lock/
├── backend/                 # Express REST API, Prisma schema/migrations, unit & integration tests
├── frontend/                # React SPA, Tailwind CSS v4, component unit tests
├── docs/                    # Requirements, architecture, folder structure, and screenshots
├── prompts/                 # Complete, unedited AI session exports
├── .github/workflows/       # Backend and frontend CI workflows
└── AGENTS.md                # Project-specific TDD and engineering guidelines
```

---

## API Overview

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/health` | Public | Database connectivity health check |
| `POST` | `/api/auth/register` | Public | Register a new `user` account |
| `POST` | `/api/auth/login` | Public | Authenticate and set `access_token` cookie |
| `POST` | `/api/auth/logout` | Public | Clear `access_token` cookie |
| `GET` | `/api/auth/me` | Authenticated | Return current user's `name` and `role` |
| `GET` | `/api/events` | Authenticated | List upcoming events |
| `GET` | `/api/events/search` | Authenticated | Search/filter all non-deleted events |
| `POST` | `/api/events` | Admin | Create an event |
| `PUT` | `/api/events/:id` | Admin | Update event details (excluding seat counts) |
| `DELETE` | `/api/events/:id` | Admin | Delete an event with no bookings |
| `POST` | `/api/events/:id/add-seats` | Admin | Atomically increment `totalSeats` and `availableSeats` |
| `POST` | `/api/events/:id/book` | Authenticated | Atomically book tickets (`{ "tickets": number }`) |
| `GET` | `/api/bookings/me` | Authenticated | List current user's bookings |
| `POST` | `/api/bookings/:id/cancel` | Authenticated | Cancel an owned booking before event start |

---

## Local Setup & Running

### Prerequisites
- **Node.js** `>= 26`
- **Docker** and **Docker Compose** (for isolated development and test PostgreSQL databases)

### 1. Backend Setup

```bash
cd backend
cp .env.example .env
```

Review `backend/.env` and update `JWT_SECRET` and `ADMIN_PASSWORD` as needed. Then start the PostgreSQL containers, install dependencies, apply migrations, seed the initial admin, and start the API server:

```bash
docker compose up -d
npm install
npm run prisma:migrate:deploy
npm run prisma:seed
npm run dev
```

The backend API runs at `http://localhost:3000`.

### 2. Frontend Setup

In a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

The frontend runs at `http://localhost:5173` and proxies `/api` requests to `http://localhost:3000`.

### 3. Running Tests, Lint, and Typechecks

**Backend (`cd backend`):**

```bash
npm run lint
npm run test                 # Unit tests
npm run prisma:migrate:test  # Apply migrations to dedicated test DB (port 5433)
npm run test:integration     # Integration tests against real PostgreSQL
npm run test:coverage        # Unit test coverage
```

**Frontend (`cd frontend`):**

```bash
npm run lint
npm run typecheck
npm run test
npm run test:coverage
```

---

## Screenshots

Screenshots of the running application will be placed in `docs/screenshots/` and linked here once captured.

---

## My AI Usage

### AI Tools Used
- **Antigravity**
- **GitHub Copilot**

### How AI Was Used
- **Planning & Documentation:** Used GitHub Copilot AI to structure and refine [docs/requirements.md](docs/requirements.md), [docs/architecture.md](docs/architecture.md), and [AGENTS.md](AGENTS.md) from the kata specification.
- **Backend Development:** Used AI to scaffold the Express app factory, Prisma schema/migrations, environment validation, Zod schemas, Argon2/JWT cookie authentication, atomic Prisma booking/cancellation transactions, and unit + PostgreSQL integration tests following Red–Green–Refactor.
- **Frontend Development:** Used AI to build the React SPA pages, protected/admin route guards, IST/INR formatting utilities, reusable UI components (`Navbar`, `EventCard`, `EventFilters`, `BookingModal`, `AdminEventForm`, `ErrorAlert`), and React Testing Library tests.
- **QA & Refactoring:** Used AI to audit the codebase against the kata specification, identify missing deliverables, and review test coverage and SOLID/Clean Code improvements.

### Reflection on Impact
Using AI in strict one-test-at-a-time Red–Green–Refactor cycles kept changes small, verifiable, and well-tested while accelerating boilerplate, test setup, and UI iteration. Human oversight remained essential for enforcing domain invariants (atomic seat updates, snapshot pricing, IST handling, and authorization boundaries) and verifying every test and architecture decision.

Complete, unedited AI session exports are preserved in the [`prompts/`](prompts/) directory, and AI-assisted commits include `Co-authored-by` trailers.
