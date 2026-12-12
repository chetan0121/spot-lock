## Estimated monorepo structure

This is an overall estimate to guide project setup, not a strict blueprint. Add, remove, or reorganize internal files as implementation needs become clear while keeping the agreed separation between the backend and frontend.

```text
spot-lock/                         # Monorepo; no root package.json or node_modules
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma           # User, Event, Booking models & relations
│   │   └── seed.ts                 # Idempotent initial admin user seed
│   ├── src/
│   │   ├── config/
│   │   │   └── env.ts              # Validated env vars & startup config
│   │   ├── middlewares/
│   │   │   ├── auth.middleware.ts  # JWT verification & current-user loading
│   │   │   ├── role.middleware.ts  # Database-backed role authorization
│   │   │   └── error.middleware.ts # Centralized safe error handler
│   │   ├── modules/
│   │   │   ├── auth/               # Auth routes, controller, service, Zod schemas
│   │   │   ├── events/             # Event CRUD, search, add-seats logic
│   │   │   └── bookings/           # Atomic booking & cancellation transactions
│   │   ├── utils/
│   │   │   └── prisma.ts           # Singleton Prisma client & DB health check
│   │   ├── app.ts                  # Express app, CORS, CSRF origin check, routes
│   │   └── server.ts               # DB connection check & HTTP server entry
│   ├── tests/
│   │   ├── unit/                   # Isolated business rule & schema tests (Vitest)
│   │   └── integration/            # Supertest + real PostgreSQL test DB suites
│   ├── vitest.config.ts
│   ├── package.json
│   ├── package-lock.json
│   ├── tsconfig.json
│   ├── eslint.config.js
│   └── .prettierrc.json
│
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   │   └── client.ts           # Credentialed Axios instance & API calls
│   │   ├── context/
│   │   │   └── AuthContext.tsx     # Session state & role exposure (user/admin)
│   │   ├── components/             # Reusable UI (Navbar, EventCard, BookingModal)
│   │   ├── pages/                  # Login/Register, EventsDashboard, MyBookings, Admin
│   │   ├── types/
│   │   │   └── index.ts            # Shared frontend TypeScript interfaces
│   │   ├── App.tsx                 # React Router & protected route definitions
│   │   └── main.tsx                # React DOM root mount
│   ├── tests/                      # Vitest + React Testing Library component tests
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   ├── tsconfig.json
│   ├── eslint.config.js
│   ├── .prettierrc.json
│   ├── vite.config.ts
│   └── vitest.config.ts
│
├── prompts/                        # Unedited AI chat history exports (mandatory)
├── docs/
│   ├── requirements.md             # Required and optional product behavior
│   ├── folder-struct.md            # This estimated layout
│   ├── architecture.md             # Agreed technical design
│   ├── decisions/                  # Add only when the user requests decision records
│   └── screenshots/                  # Application screenshots
├── AGENTS.md                       # Project-specific AI coding guidance
├── .env.example                    # Root/Docker environment template
├── .gitignore
├── docker-compose.yml              # Isolated dev & test PostgreSQL services
└── README.md                       # Setup guide, screenshots, test report, My AI Usage
```

Each app owns its TypeScript, ESLint, and Prettier dependencies and configuration. Install dependencies and run scripts inside `backend/` or `frontend/`; each gets its own `node_modules/`, which is generated locally and ignored by Git. Keep the root free of a package manifest, dependencies, and npm workspaces. The local root `.env` is not shown because it contains environment-specific values and is ignored by Git.

The tree is an estimate, not a required file-by-file blueprint. `architecture.md` records approved technical decisions; add separate decision records only when the user requests them. Keep application screenshots in the single `docs/screenshots/` folder.
