# Event Ticket Booking System — Project Requirements

This document defines required and optional product behavior, testing and workflow expectations, and submission deliverables. The implementation architecture is documented separately in [architecture.md](./architecture.md).

## 1. Project scope

Build an event ticket-booking application for users and administrators. It must support account registration and login, event discovery and administration, ticket booking and cancellation, and persistent records. Follow the agreed implementation design in [architecture.md](./architecture.md); ask the user before changing that design.

## 2. Required functionality and API

### 2.1 User-facing functionality

- Register and log in.
- Browse upcoming events.
- Search/filter across all non-deleted events by name, venue, category, date range, price range, and multi-select status checkboxes (`Available`, `Full`, `Started`, `Ended`). Multiple selected statuses combine with OR logic; other search criteria combine with AND logic; no selected status applies no status restriction.
- Choose a ticket quantity and book an event. Disable the Book button when the event is sold out or has already started.
- View personal bookings.
- Cancel an eligible booking.

### 2.2 Admin functionality

- Create, update, and delete events.
- Add seats to an event.
- Admin-only operations must be protected by both authentication and role authorization.

### 2.3 API endpoints

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Register a user |
| POST | `/api/auth/login` | Public | Log in and receive a token |
| POST | `/api/auth/logout` | Public | Clear the access cookie |
| GET | `/api/auth/me` | Authenticated | Check session and return current user's `name` and `role` |
| POST | `/api/events` | Admin | Create an event |
| GET | `/api/events` | Authenticated | List upcoming events only |
| GET | `/api/events/search` | Authenticated | Search/filter across all non-deleted events |
| PUT | `/api/events/:id` | Admin | Update an event |
| DELETE | `/api/events/:id` | Admin | Delete an event |
| POST | `/api/events/:id/book` | Authenticated | Book tickets |
| POST | `/api/events/:id/add-seats` | Admin | Add seats |
| GET | `/api/bookings/me` | Authenticated | List current user's bookings |
| POST | `/api/bookings/:id/cancel` | Authenticated | Cancel an owned booking |

**Request body examples**

`POST /api/events/:id/book`

```json
{ "tickets": 2 }
```

`POST /api/events/:id/add-seats`

```json
{ "seats": 50 }
```

The `tickets` and `seats` values must be positive whole numbers. Booking validation must also reject a quantity greater than the available seats.

### 2.4 Core data

**User**
- ID
- Email (unique)
- Password hash
- Role (`user` or `admin`)
- Created/updated timestamps as appropriate

**Event**
- ID
- Event code (unique)
- Name
- Venue
- Category
- Date/time (start, IST)
- End date/time (`endsAt`, IST, must be after start date/time)
- Ticket price (integer paise, INR)
- Total seats
- Available seats
- Derived event statuses: `Available` (upcoming with seats available), `Full` (upcoming with zero seats available), `Started` (event has started), and `Ended` (event has ended). Event cancellation is out of scope.

**Booking**
- ID
- User ID
- Event ID
- Ticket quantity
- Total price captured at booking time
- Booking timestamp
- Status (`confirmed` or `cancelled`)

Use database foreign keys for the user and event relationships. Store the booking's total price as a snapshot; do not recalculate old bookings using a subsequently edited event price.

## 3. Required business rules

### Event rules

- Event codes are unique.
- Creating an event with an existing code is rejected.
- Updating an event to another event's code is rejected.
- Updating an event while retaining its own existing code is allowed.
- Event `dateTime` must be strictly in the future (`> now`) on both creation and update, and `endsAt` must be strictly after `dateTime` (> 0 minutes).
- Event categories are `Concert`, `Conference`, `Sports`, `Theatre`, `Music`, `Workshop`, and `Other` (matched case-insensitively on API input).
- Event `ticketPrice` is between `0` and `10,000,000` paise (`₹1,00,000.00`), and `totalSeats` is between `1` and `10,000,000` (enforced on creation and atomically on `add-seats`).
- Only admins can create, update, delete, or add seats.
- Event discovery (`GET /api/events`) returns upcoming events only; `GET /api/events/search` searches all non-deleted events (`Available`, `Full`, `Started`, `Ended`).
- Event search supports name, venue, category, date range, price range, and multi-select status (`Available`, `Full`, `Started`, `Ended`). Multiple selected statuses use OR logic; other criteria use AND logic; empty status selection applies no status filter.
- `PUT /api/events/:id` must not modify `totalSeats` or `availableSeats`; `POST /api/events/:id/add-seats` is exclusively responsible for increasing capacity (incrementing both `totalSeats` and `availableSeats` atomically). Capacity reduction is out of scope.
- HTTP status conventions: `400 Bad Request` for invalid input (malformed UUIDs, non-positive quantities); `404 Not Found` when an event or booking does not exist; `409 Conflict` for valid requests that conflict with current resource state (insufficient seats, already-started events, already-cancelled bookings, duplicate codes, or deleting events with bookings).

### Booking rules

- Ticket quantity must be an integer greater than or equal to one.
- Quantity cannot exceed available seats.
- Booking total (`ticketPrice * tickets`) cannot exceed `2,000,000,000` paise (`₹2,00,00,000.00`) per transaction to stay within PostgreSQL `INT4` bounds.
- Invalid booking attempts do not change the seat count and do not create a booking.
- Past or already-started events cannot be booked.
- A successful booking stores the user, event, quantity, booking-time total price, timestamp, and `confirmed` status.
- Available seats decrease by exactly the booked quantity.

### Cancellation rules

- Only the booking owner can cancel.
- Cancellation is allowed only before the event starts.
- A successful cancellation changes status to `cancelled` and restores the seats exactly once.
- A cancelled booking cannot be cancelled again.
- A failed cancellation must not restore seats.

**Authentication and authorization requirements:**

- Passwords are never stored in plain text.
- Invalid credentials are rejected. Protected endpoints reject missing, malformed, or invalid credentials.
- A normal user cannot access admin operations.
- Users can only view or cancel their own bookings.
- Public registration cannot grant admin access. Booking ownership and authorization must come from the authenticated user and trusted server-side data, not client-supplied identity or role claims.

See [architecture.md](./architecture.md) for the agreed token, cookie, CORS, and request-origin implementation.

## 4. Data integrity requirements

- Persist user, event, and booking data and preserve their relationships.
- Preserve event-code uniqueness.
- Store each booking's total price as a snapshot at booking time.
- Booking and cancellation must be atomic: concurrent bookings cannot oversell seats, and cancellation cannot restore seats more than once.
- Keep development, test, and any production data isolated. Never run integration tests against development or production data.
- Make database schema changes reproducible in a fresh environment.

- Event deletion (`DELETE /api/events/:id`): allow deletion only when the event has no booking records; reject with `409 Conflict` if any confirmed or cancelled bookings exist.
- Currency and rounding: Indian Rupee (INR), stored as integer paise; booking totals are exact integer paise (`ticketPrice * tickets`) with no floating-point rounding.
- Time zone: event date/time values are stored and handled in IST (`Asia/Kolkata`, UTC+05:30) with no user or admin time-zone switching.

## 5. Testing requirements and strategy

Use test-first development with a visible Red–Green–Refactor cycle. End-to-end tests are optional.

### 5.1 Unit tests

Test small pieces of logic in isolation, without a database or network.

Examples:
- Input schemas accept valid data and reject invalid data.
- Booking total calculation uses the correct ticket price and quantity.
- Booking/cancellation eligibility checks enforce the relevant date and status rules.
- Error mapping returns the correct status and safe response.

Target **at least 85% test coverage separately for the backend and frontend**, measured for statements, branches, functions, and lines. Do not inflate coverage with meaningless tests or include tests, generated code, or configuration files just to reach the target. Report all four metrics for each app and explain any intentional exclusions.

Unit tests may mock repository interfaces or external dependencies. They must not be presented as proof that PostgreSQL constraints or transactions work.

### 5.2 Integration tests — critical database workflows

Use integration tests against the dedicated real database; do not mock the persistence layer in these tests. See [architecture.md](./architecture.md) for the selected database, test tools, and database setup.

Cover the critical workflows:
- Registration/login, protected routes, and admin authorization.
- Event creation/update and unique event-code constraints.
- Foreign-key relationships and migrations against a clean database.
- Booking persistence, seat decrement, booking-time price snapshot, and rollback on invalid requests.
- Concurrent bookings cannot oversell the last seat.
- Booking ownership, cancellation, and seat restoration exactly once, including repeated or concurrent cancellation.
- Search/filter queries against persisted events.

These tests verify database constraints and transaction behavior that isolated unit tests cannot establish.

### 5.3 Frontend component tests

Test visible frontend behavior, including:
- Register and log in.
- Browse events and use the required search/filter fields.
- Select a ticket quantity and submit a booking.
- Confirm the Book button is disabled for sold-out and already-started events.
- View personal bookings and cancel an eligible booking.
- Show event-management controls only to admins.
- If the optional event-status filters are implemented, check that Available, Started, and Full filters work.

Also check essential loading, validation, and error feedback. Test observable behaviour, not internal component state.

### 5.4 End-to-end tests — optional

End-to-end tests are an optional improvement. If added, prioritize a small number of high-value user journeys:
- Register/login → browse → book → view booking.
- Login as admin → create event → add seats.
- Cancel a booking before the event starts.

Do not build a large E2E suite at the expense of required unit, integration, and frontend component tests.

### 5.5 Test execution and reporting

- Reset/clean test data predictably between tests or suites.
- Avoid tests depending on execution order.
- Include a test report with commands, pass/fail totals, and coverage results.
- **CI workflow: OPTIONAL.** Add GitHub Actions only after the test commands and codebase are stable. If added, start with install → lint/type-check → backend unit tests → database integration tests (with a dedicated PostgreSQL service) → frontend tests. Keep deployment out of CI unless we deliberately configure it.
- Apply committed database migrations to the dedicated test database before integration tests.
- See [architecture.md](./architecture.md) for test tools, package boundaries, and environment setup.

## 6. TDD workflow and commit history

Every behaviour should follow the actual Red–Green–Refactor sequence:

1. **Red:** write one focused test for a behaviour that does not exist yet; run it and confirm that it fails for the expected reason.
2. **Green:** implement the smallest production-code change that makes that test pass.
3. **Refactor:** improve design or readability without changing behaviour; rerun the relevant tests and keep them green.

For small, related behaviours, repeat the cycle in small increments. A test commit should contain tests only; the implementation commit should contain production code. A refactor commit must not sneak in a new feature or behaviour change. Do not create empty or meaningless refactor commits just to make the history look patterned.

### 6.1 Standard commit message format

```text
<type>(<scope>): <short imperative summary>

[optional explanation]

[AI co-author trailer when AI was used]
```

Use lowercase imperative summaries, keep them specific, and avoid full stops at the end. Scope is optional; useful scopes include `auth`, `events`, `booking`, `database`, `api`, `ui`, `tests`, `config`, and `docs`.

### 6.2 Expected TDD commit sequence

For a normal new behaviour:

```text
test(booking): add test for booking one available ticket
feat(booking): book one available ticket
refactor(booking): extract booking eligibility check
```

For a bug fix:

```text
test(booking): reproduce overselling on concurrent requests
fix(booking): prevent concurrent bookings from overselling
```

A refactor commit is only needed when there is a genuine behaviour-preserving improvement. Do not create empty refactor commits just to make the history look patterned.

### 6.3 Commit types — detailed guide, not a required checklist

Use frequent, clear, descriptive commits. Choose the type that describes the actual change in that commit. The types below are our practical convention for keeping the history consistent.

#### `test` — tests only

Use `test` when a commit adds, changes, or corrects automated tests without changing production code. In the TDD cycle, this is normally the Red step: add a test for behaviour that does not exist yet and confirm that it fails for the expected reason.

Do not use `test` for a commit that also implements the feature or fixes the bug. Keep the production change in a separate `feat` or `fix` commit when practical.

```text
test(booking): add test for booking one available ticket
test(events): reject duplicate event codes
```

#### `feat` — new functionality

Use `feat` when adding a new capability to the application, API, or user interface. In a TDD cycle, this is commonly the Green step: add the smallest implementation that makes the preceding feature test pass.

Use it for new endpoints, booking capabilities, filters, admin actions, and new UI behaviour. A new visual capability or layout is also a feature; `style` is only for code formatting.

```text
feat(auth): add user registration endpoint
feat(booking): book available event tickets
feat(ui): add event status filters
```

#### `fix` — correcting incorrect behaviour

Use `fix` when existing functionality behaves incorrectly and you change production code to correct it. When practical, add a regression test in a separate `test` commit first, then make the correction in the `fix` commit.

Use it for bugs such as allowing users to book started events, restoring seats twice, or allowing a user to cancel someone else's booking.

```text
fix(booking): prevent booking more tickets than available
fix(auth): reject expired access tokens
fix(ui): disable booking for sold-out events
```

#### `refactor` — restructuring without behaviour changes

Use `refactor` when improving the internal structure of existing code while keeping its externally observable behaviour the same. Examples include extracting a service, renaming unclear functions, removing duplication, or simplifying a module's responsibilities.

Do not use it for a new feature, a bug fix, or formatting-only changes. Run the relevant tests before and after the refactor to confirm that behaviour is unchanged.

```text
refactor(booking): extract booking eligibility checks
refactor(events): separate event queries from route handlers
```

#### `docs` — documentation only

Use `docs` when a commit changes documentation rather than application behaviour. This includes the README, setup instructions, API documentation, project guides, and explanatory examples.

Do not use it for executable tests or application-code changes.

```text
docs(readme): explain local development setup
docs(api): document event search parameters
```

#### `chore` — routine maintenance

Use `chore` for general repository or project maintenance that does not fit a more specific type. Examples include adding editor settings, updating `.gitignore`, or maintaining repository metadata.

Before choosing `chore`, check whether a more specific type fits: use `docs` for documentation, `build` for build configuration, and `ci` for automation workflows.

```text
chore: add editor settings
chore: update gitignore
```

#### `style` — formatting only

Use `style` for changes that affect code formatting but do not change logic or application behaviour. Examples include indentation, whitespace, quote style, semicolons, and formatting a file with Prettier.

Do not use `style` for visual changes to the website. Changing colours, spacing, layout, or the appearance of a button changes the user interface; use `feat` for a new design capability or `fix` when correcting a visual defect.

```text
style(api): format route handlers
style(ui): apply consistent component formatting
```

#### `perf` — performance improvement

Use `perf` when the purpose of the production-code change is to improve speed or resource usage without changing the intended functionality. Examples include removing repeated database queries, reducing unnecessary renders, or improving a slow search query.

Do not use it for ordinary cleanup or a change that only makes code look simpler; use `refactor` for behaviour-preserving restructuring.

```text
perf(events): reduce repeated database queries
perf(ui): avoid unnecessary event list renders
```

#### `build` — build system and package configuration

Use `build` for changes to the tools and configuration that compile, bundle, package, or prepare the application. Examples include TypeScript compiler settings, Vite configuration, package scripts, and build-related dependencies.

Use `ci` instead when changing automated pipeline or GitHub Actions workflow steps. Use `chore` for maintenance that does not affect the build system.

```text
build: configure production TypeScript build
build(frontend): configure Vite output
```

#### `ci` — continuous integration and delivery automation

Use `ci` when changing automated workflows that run checks or delivery tasks, such as GitHub Actions. Examples include running tests on pushes or pull requests, adding a lint step, or configuring a PostgreSQL service for CI tests.

Do not use it for local package scripts or build configuration unless the change is specifically part of the automated pipeline.

```text
ci: run backend tests on pull requests
ci: add PostgreSQL service for integration tests
```

#### `revert` — undoing an earlier commit

Use `revert` when deliberately undoing the changes introduced by an earlier commit. This is different from making a new fix: a revert backs out a specific previous change, usually because it should no longer be present.

```text
revert: remove event search endpoint
```

#### Optional specialised labels

These are used by some teams, but they are not part of our default 11-type set. Use them only if we deliberately choose to adopt specialised labels consistently. For this project, the main 11 types are sufficient.

- **`deps` — dependency-only changes:** updates package versions without changing application behaviour. Prefer `build(deps)` when staying with the main type set. Example: `build(deps): update express to v5`.
- **`security` — security-focused maintenance:** use only if choosing a separate security label. For an actual vulnerability fix, prefer `fix`; for non-functional security maintenance, use `chore` or `build` as appropriate. Example: `security(auth): tighten cookie settings`.
- **`release` — release preparation or publication:** use only if adopting a separate release label. The main-list alternative is `chore(release)`. Example: `chore(release): prepare v1.0.0`.
- **`i18n` — translation and localisation changes:** use for language resources when adopting this label. The main-list alternative is `feat(i18n)` for new localisation support or `docs` for translation documentation. Example: `feat(i18n): add Gujarati translations`.
- **`a11y` — accessibility improvements:** use only if adopting a separate accessibility label. Otherwise, use `feat` for a new accessibility capability or `fix` to correct an accessibility defect. Example: `fix(a11y): add labels to booking form`.

### 6.4 Quick commit-type reference

Use this table for everyday decisions; read the detailed explanations above when a distinction is unclear.

| Type | Choose it when the commit... | Simple example |
|---|---|---|
| `test` | Changes automated tests only | `test(booking): test ticket quantity validation` |
| `feat` | Adds new functionality | `feat(events): add event search` |
| `fix` | Corrects broken behaviour | `fix(booking): prevent double cancellation` |
| `refactor` | Restructures code without changing behaviour | `refactor(auth): extract token verification` |
| `docs` | Changes documentation only | `docs(readme): add setup instructions` |
| `chore` | Performs routine maintenance | `chore: add editor settings` |
| `style` | Changes code formatting only | `style(api): format route handlers` |
| `perf` | Improves performance | `perf(events): optimise event search query` |
| `build` | Changes build tools or configuration | `build: configure TypeScript build` |
| `ci` | Changes CI/CD automation | `ci: run tests on pull requests` |
| `revert` | Undoes an earlier commit | `revert: remove event search endpoint` |
| `deps`* | Changes dependencies only | `build(deps): update express to v5` |
| `security`* | Makes security-focused changes | `security(auth): tighten cookie settings` |
| `release`* | Prepares or publishes a release | `chore(release): prepare v1.0.0` |
| `i18n`* | Adds or updates translations | `feat(i18n): add Gujarati translations` |
| `a11y`* | Improves accessibility | `fix(a11y): add labels to booking form` |

`*` Specialised labels are optional and team-specific. The main 11 types are the default for this project.

### 6.5 AI co-author requirement — mandatory

For every commit where an AI tool was used (for example, generating boilerplate, writing tests, or debugging), add that AI as a co-author.

At the end of the commit message, add **two empty lines**, followed by the co-author trailer. Use the actual AI tool identity and a valid co-author email; do not invent an address.

Example for a Copilot-assisted commit:

```text
feat: implement user registration endpoint

Implemented registration with validation and tests, with assistance from
GitHub Copilot.


Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>
```

Do not add a co-author trailer to commits where no AI tool was used.

## 7. Frontend design and scope control

The UI must be responsive and polished, but functionality and correctness come first.

Required screens:
- Register and login.
- Upcoming events dashboard with search and filters.
- Event booking interaction with quantity selection.
- My Bookings with eligible cancellation.
- Admin event management and add-seats controls.

Handle loading, empty, validation, success, and API-error states. Keep implementation focused on the MVP.

## 8. AI usage and submission checklist

Complete these project setup and submission tasks:

- [ ] Create a fresh repository for this project; do not reuse or adapt an existing project repository.
- [ ] Ensure the first commit is dated after receiving the project brief.
- [ ] Create a public GitHub repository and verify it is accessible to reviewers.
- [ ] README explains the project and its architecture.
- [ ] README has local setup/run instructions for backend and frontend.
- [ ] README includes screenshots of the working application.
- [ ] README contains a section titled exactly **My AI Usage**.
- [ ] `My AI Usage` names every AI tool used, explains how it was used, and reflects on its impact.
- [ ] `prompts/` contains the complete chat history for every AI session used on this project, in the tool's original export/save format.
- [ ] Do not summarise, edit, or convert the prompt history. Redact only credentials, personal information, and local file paths when permitted by the submission requirements.
- [ ] Every AI-assisted commit has the correct co-author trailer.
- [ ] Test report is included.
- [ ] Push all project commits to the GitHub repository and verify that the repository and commit history are accessible.
- [ ] Optional: deploy the frontend to Vercel and the backend to Render, use Neon PostgreSQL for production, and include the live application URL.
