# SpotLock — Event Ticket Booking System

SpotLock is a full-stack Event Ticket Booking System built with strict Test-Driven Development (Red–Green–Refactor) and clean, modular TypeScript across an independent Express/PostgreSQL backend and React/Tailwind CSS frontend.

For detailed product rules and technical design, see [docs/requirements.md](docs/requirements.md) and [docs/architecture.md](docs/architecture.md).

## Contents

- [Live Deployment](#live-deployment)
- [Features](#features)
  - [User Capabilities](#user-capabilities)
  - [Admin Capabilities](#admin-capabilities)
  - [Domain Conventions and Bounds](#domain-conventions-and-bounds)
- [Architecture and Tech Stack](#architecture-and-tech-stack)
- [Project Structure](#project-structure)
- [Database Schema Design](#database-schema-design)
- [API Overview](#api-overview)
- [Local Setup and Running](#local-setup-and-running)
- [Test Report](#test-report)
- [Screenshots](#screenshots)
- [My AI Usage](#my-ai-usage)

---

## Live Deployment

- **Frontend (Vercel):** https://spot-lock-frontend-pi.vercel.app/
- **Backend API (Render):** https://spot-lock.onrender.com (`GET /health` for service status)
- **Database:** PostgreSQL hosted on **Neon**

---

## Features

### User Capabilities
- **Authentication:** Register, log in, log out, and persist session state via an `HttpOnly` JWT cookie (`access_token`).
- **Event Discovery & Search:** Browse upcoming events and search/filter across all non-deleted events by name, venue, category, date range, price range (INR), and multi-select derived status (`Available`, `Full`, `Started`, `Ended`).
- **Ticket Booking:** Book tickets for upcoming events with real-time total calculation and atomic seat decrements. Booking is disabled when an event is `Full`, `Started`, or `Ended`.
- **My Bookings & Cancellation:** View personal booking history with booking-time total price snapshots and cancel eligible `confirmed` bookings before the event starts (atomically restoring seats once).

### Admin Capabilities
- **Event Management:** Create, update (without altering seat capacity), and delete events (rejected with `409 Conflict` if any bookings exist, including under concurrent booking races).
- **Capacity Management:** Atomically add seats to an event via `POST /api/events/:id/add-seats` up to the `10,000,000` total-seat cap.
- **Demo Data & Reset Controls:** Reset all events and bookings (`POST /api/admin/events/reset`) and seed a realistic Indian/IST demo dataset (`POST /api/admin/events/demo`) covering all 4 derived statuses (`Available`, `Full`, `Started`, `Ended`) and all 7 categories.
- **Role Protection:** All admin routes and UI views are guarded by server-side authentication and PostgreSQL-backed role authorization.

### Domain Conventions and Bounds
- **Currency:** Indian Rupee (INR) stored as integer **paise** (`ticketPrice * tickets`) with no floating-point rounding.
- **Time Zone:** Event start (`dateTime`) and end (`endsAt`) times are stored and displayed in **IST (`Asia/Kolkata`, UTC+05:30)**.
- **Schedule Rules:** Event `dateTime` must be strictly in the future (`> now`) on both creation and update, and `endsAt` must be strictly after `dateTime` (> 0 minutes).
- **Derived Statuses:** `Available` (upcoming with seats > 0), `Full` (upcoming with 0 seats), `Started` (start ≤ now < end), `Ended` (now ≥ end).
- **Integer Overflow Guards (PostgreSQL `INT4`):**
  - Max ticket price: `10,000,000` paise (`₹1,00,000.00`)
  - Max total seats per event: `10,000,000`
  - Max booking total per transaction: `2,000,000,000` paise (`₹2,00,00,000.00`)

---

## Architecture and Tech Stack

The repository contains two independent npm applications with no root `package.json` or shared workspace package:

| Layer | Technology |
|---|---|
| **Backend** | Node.js (`>=26`), TypeScript, Express 5, Zod, Argon2, `jsonwebtoken` |
| **Database & ORM** | PostgreSQL 17 (Docker Compose / Neon), Prisma 7 (versioned migrations + seed) |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Axios |
| **Testing & Coverage** | Vitest, Supertest, React Testing Library, jsdom, `@vitest/coverage-v8` |
| **Code Quality** | Independent ESLint, Prettier, and TypeScript configs per app |

---

## Project Structure

The codebase is organized as two self-contained applications (`backend/` and `frontend/`) plus project documentation, CI workflows, and unedited AI prompt logs:

```text
spot-lock/
├── backend/                       # Express REST API & PostgreSQL persistence
│   ├── prisma/                    # Schema, versioned migrations, and admin seed script
│   ├── src/
│   │   ├── config/                # Startup env validation (DATABASE_URL, JWT_SECRET, CORS)
│   │   ├── middlewares/           # JWT auth, DB-backed role guard, and safe error handler
│   │   ├── modules/
│   │   │   ├── admin/             # Admin reset-events, India/IST demo-events generator & routes
│   │   │   ├── auth/              # Registration, login, logout, /me (routes + service)
│   │   │   ├── events/            # Event CRUD, search filters, seat limits, add-seats
│   │   │   └── bookings/          # Atomic booking & cancellation transactions
│   │   ├── utils/                 # Prisma client, Prisma error helpers, admin seed helper
│   │   ├── app.ts                 # Express app factory (CORS, Origin check, routers, /health)
│   │   ├── startup.ts             # Pre-listen database reachability check
│   │   └── server.ts              # Production/dev server entry point
│   ├── tests/
│   │   ├── unit/                  # Isolated route, middleware, and service unit tests
│   │   └── integration/           # Real PostgreSQL integration & concurrency tests
│   └── compose.yaml               # Isolated dev (5432) and test (5433) PostgreSQL containers
├── frontend/                      # React 19 SPA with Tailwind CSS v4
│   ├── src/
│   │   ├── api/                   # Credentialed Axios client (VITE_API_BASE_URL) & API modules
│   │   ├── components/            # Navbar, EventCard, EventFilters, BookingModal, AdminEventForm, ConfirmResetModal, LoadingSkeleton, SuccessAlert, ErrorAlert
│   │   ├── context/               # AuthContext session & role state
│   │   ├── pages/                 # LoginPage, RegisterPage, EventsPage, MyBookingsPage, AdminPage
│   │   ├── types/                 # Shared TypeScript interfaces, categories, and limit constants
│   │   ├── utils/                 # Derived event status, IST/INR paise formatters, useCurrentTime, useModalDismiss
│   │   └── App.tsx                # React Router with protected & admin-only routes
│   ├── tests/unit/                # React Testing Library component & behavior tests
│   ├── .env.example               # Optional VITE_API_BASE_URL configuration
│   └── vercel.json                # SPA rewrite rule for Vercel deployments
├── .github/workflows/             # Separate backend and frontend CI pipelines
├── docs/                          # Product requirements, architecture, and screenshots (desktop/ & mobile/)
├── prompts/                       # Complete, unedited AI session exports
└── AGENTS.md                      # Strict TDD and engineering conventions
```

How the layers work together:
- **Backend modules** separate HTTP routing/Zod validation (`*.routes.ts`) from domain logic and Prisma transactions (`*.service.ts`).
- **Frontend pages** compose reusable UI components (`components/`) and talk to the backend through `api/client.ts` (`withCredentials: true`), falling back to `/api` (Vite dev proxy) when `VITE_API_BASE_URL` is empty.

---

## Database Schema Design

Defined in [backend/prisma/schema.prisma](backend/prisma/schema.prisma) using PostgreSQL + Prisma:

```mermaid
erDiagram
    USER ||--o{ BOOKING : places
    EVENT ||--o{ BOOKING : receives

    USER {
        uuid id PK
        string name
        string email
        string passwordHash
        string role
        datetime createdAt
    }

    EVENT {
        uuid id PK
        string eventCode
        string name
        string venue
        string category
        datetime dateTime
        datetime endsAt
        int ticketPrice
        int totalSeats
        int availableSeats
        datetime createdAt
        datetime updatedAt
    }

    BOOKING {
        uuid id PK
        uuid userId FK
        uuid eventId FK
        int tickets
        int totalPrice
        string status
        datetime createdAt
        datetime updatedAt
    }
```

- **Unique Constraints:** `User.email` and `Event.eventCode` are unique at the database level.
- **Enums:** `User.role` uses `UserRole` (`user` | `admin`, default `user`); `Booking.status` uses `BookingStatus` (`confirmed` | `cancelled`, default `confirmed`).
- **Foreign Keys & Delete Guard:** `Booking.userId → User.id` and `Booking.eventId → Event.id` enforce referential integrity; deleting an event with any confirmed or cancelled bookings is rejected with `409 Conflict`.
- **Snapshot Pricing & Atomicity:** `Booking.totalPrice` captures `ticketPrice * tickets` at booking time (≤ `2,000,000,000` paise). Booking decrements, seat additions, and cancellation restorations run inside Prisma `$transaction` blocks with conditional `updateMany` guards.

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
| `POST` | `/api/admin/events/reset` | Admin | Atomically delete all bookings and events |
| `POST` | `/api/admin/events/demo` | Admin | Seed India/IST demo events covering all statuses |

---

## Local Setup and Running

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
cp .env.example .env
npm install
npm run dev
```

Leave `VITE_API_BASE_URL=` empty in local development to use Vite's `/api` proxy to `http://localhost:3000`. The frontend runs at `http://localhost:5173`.

### 3. Running Tests, Lint, and Typechecks

**Backend (`cd backend`):**

```bash
npm run lint
npm run typecheck
npm run test                 # Unit tests
npm run prisma:migrate:test  # Apply migrations to dedicated test DB (port 5433)
npm run test:integration     # Integration tests against real PostgreSQL
npm run test:coverage        # Unit test coverage
npm run test:coverage:all    # Combined unit + integration coverage
```

**Frontend (`cd frontend`):**

```bash
npm run lint
npm run typecheck
npm run test
npm run test:coverage
```

---

## Test Report

All test suites, type checks, and linters pass with coverage exceeding the 85% target across all four metrics:

| Suite | Command | Files | Tests | Statements | Branches | Functions | Lines |
|---|---|---|---|---|---|---|---|
| **Backend Unit** | `npm run test:coverage` | 15 passed | 89 passed | 93.38% | 91.01% | 98.66% | 93.36% |
| **Backend All (Unit + Integration)** | `npm run test:coverage:all` | 18 passed | 100 passed | 93.63% | 91.57% | 98.66% | 93.62% |
| **Backend Integration** (PostgreSQL) | `npm run test:integration` | 3 passed | 11 passed | — | — | — | — |
| **Frontend Unit & Component** | `npm run test:coverage` | 14 passed | 65 passed | 95.27% | 90.98% | 95.53% | 95.16% |

- **Backend Integration** verifies real PostgreSQL constraints, migrations, auth/role guards, concurrent seat booking, and atomic cancellation/seat restoration against the dedicated test database (`port 5433`).

---

## Screenshots

Desktop (`1440×900`) and Mobile (`390×844`) views are organized in [`docs/screenshots/desktop/`](docs/screenshots/desktop/) and [`docs/screenshots/mobile/`](docs/screenshots/mobile/).

### 1. Login
| Laptop (`1440×900`) | Phone (`390×844`) |
|---|---|
| <img src="docs/screenshots/desktop/01-login-desktop.png" alt="Login Desktop" width="600" /> | <img src="docs/screenshots/mobile/01-login-mobile.png" alt="Login Mobile" width="220" /> |

### 2. Register
| Laptop (`1440×900`) | Phone (`390×844`) |
|---|---|
| <img src="docs/screenshots/desktop/02-register-desktop.png" alt="Register Desktop" width="600" /> | <img src="docs/screenshots/mobile/02-register-mobile.png" alt="Register Mobile" width="220" /> |

### 3. Events Discovery
| Laptop (`1440×900`) | Phone (`390×844`) |
|---|---|
| <img src="docs/screenshots/desktop/03-events-desktop.png" alt="Events Discovery Desktop" width="600" /> | <img src="docs/screenshots/mobile/03-events-mobile.png" alt="Events Discovery Mobile" width="220" /> |

### 4. Events Search & Status Filters
| Laptop (`1440×900`) | Phone (`390×844`) |
|---|---|
| <img src="docs/screenshots/desktop/04-events-search-desktop.png" alt="Events Search Desktop" width="600" /> | <img src="docs/screenshots/mobile/04-events-search-mobile.png" alt="Events Search Mobile" width="220" /> |

### 5. Book Tickets Modal
| Laptop (`1440×900`) | Phone (`390×844`) |
|---|---|
| <img src="docs/screenshots/desktop/05-book-modal-desktop.png" alt="Book Tickets Modal Desktop" width="600" /> | <img src="docs/screenshots/mobile/05-book-modal-mobile.png" alt="Book Tickets Modal Mobile" width="220" /> |

### 6. Booking Confirmed Modal
| Laptop (`1440×900`) | Phone (`390×844`) |
|---|---|
| <img src="docs/screenshots/desktop/06-booking-confirmed-desktop.png" alt="Booking Confirmed Desktop" width="600" /> | <img src="docs/screenshots/mobile/06-booking-confirmed-mobile.png" alt="Booking Confirmed Mobile" width="220" /> |

### 7. My Bookings & Cancellation
| Laptop (`1440×900`) | Phone (`390×844`) |
|---|---|
| <img src="docs/screenshots/desktop/07-my-bookings-desktop.png" alt="My Bookings Desktop" width="600" /> | <img src="docs/screenshots/mobile/07-my-bookings-mobile.png" alt="My Bookings Mobile" width="220" /> |

### 8. Admin Events & Demo Data Controls
| Laptop (`1440×900`) | Phone (`390×844`) |
|---|---|
| <img src="docs/screenshots/desktop/08-admin-events-desktop.png" alt="Admin Events Desktop" width="600" /> | <img src="docs/screenshots/mobile/08-admin-events-mobile.png" alt="Admin Events Mobile" width="220" /> |

### 9. Admin Add Seats Modal
| Laptop (`1440×900`) | Phone (`390×844`) |
|---|---|
| <img src="docs/screenshots/desktop/09-admin-add-seats-desktop.png" alt="Admin Add Seats Desktop" width="600" /> | <img src="docs/screenshots/mobile/09-admin-add-seats-mobile.png" alt="Admin Add Seats Mobile" width="220" /> |

---

## My AI Usage

### AI Tools Used
- **Antigravity**
- **GitHub Copilot**

### How AI Was Used
- **Planning & Documentation:** Used AI to structure and refine [docs/requirements.md](docs/requirements.md), [docs/architecture.md](docs/architecture.md), [AGENTS.md](AGENTS.md), and [README.md](README.md) from the kata specification.
- **Backend Development:** Used AI to scaffold the Express app factory, Prisma schema/migrations, environment validation, Zod schemas, Argon2/JWT cookie authentication, atomic Prisma booking/cancellation/seat-addition transactions, service-layer extractions, and unit + PostgreSQL integration tests following Red–Green–Refactor.
- **Frontend Development:** Used AI to build the React SPA pages, protected/admin route guards, IST/INR formatting utilities, reusable UI components (`Navbar`, `EventCard`, `EventFilters`, `BookingModal`, `BookingConfirmationModal`, `AdminEventForm`, `ErrorAlert`), and React Testing Library tests.
- **QA & Refactoring:** Used AI to audit the codebase against the kata specification, identify overflow/race-condition risks, enforce domain bounds, and verify test coverage and SOLID/Clean Code structure.

### Reflection on Impact
Using AI in strict one-test-at-a-time Red–Green–Refactor cycles kept changes small, verifiable, and well-tested while accelerating boilerplate, test setup, and UI iteration. Human oversight remained essential for enforcing domain invariants (atomic seat updates, snapshot pricing, IST handling, integer bounds, and authorization boundaries) and verifying every test and architecture decision.

Complete, unedited AI session exports are preserved in the [`prompts/`](prompts/) directory, and AI-assisted commits include `Co-authored-by` trailers.
