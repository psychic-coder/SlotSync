# SlotSync

SlotSync is a race-safe campus resource booking system for rooms, labs, and
equipment. It replaces spreadsheet and chat-based reservations with reliable
booking conflict prevention and automatic waitlist promotion when a booking is
cancelled.

## Live demo

- **Live app:** https://slotsync-neon.vercel.app/
- **Demo credentials:**
  - **Primary Member:** `rohitganguly450@gmail.com` / `Sm-TsB38m__MExRgILgIH6C3zPI5i5xN07`
  - **Admin:** `admin@slotsync.local` / `AdminSlotSync123!`
  - **Member 1:** `member1@slotsync.local` / `MemberOne123!`
  - **Member 2:** `member2@slotsync.local` / `MemberTwo123!`
- **Two-minute walkthrough:** [https://drive.google.com/file/d/1petsRhiEjiG9DBIGZTJa_ekBHmdBPVl8/view?usp=sharing](https://drive.google.com/file/d/1petsRhiEjiG9DBIGZTJa_ekBHmdBPVl8/view?usp=sharing)


## Features

### Members

- Browse active campus resources and filter by type or name.
- View daily availability and distinguish your bookings from other bookings.
- Book 15-minute-aligned slots, cancel your own bookings, and join or leave a
  waitlist for a conflicting slot.
- See waitlist promotions and upcoming, past, and cancelled bookings.

### Admins

- Manage resources and their capacity, type, operating hours, and maximum
  booking duration.
- Deactivate resources without deleting their history.
- View bookings across resources.

### API hardening

- Helmet security headers, CORS configured for the frontend origin, and
  MongoDB operator/dotted-key sanitization.
- A 1 MB JSON body limit and a 20-requests-per-15-minutes limit on auth routes.
- Graceful HTTP and database shutdown on `SIGTERM`/`SIGINT`.

## Tech stack

- **API:** Node.js 20, TypeScript, Express, Mongoose, MongoDB Atlas
- **Web:** React 18, TypeScript, Vite, React Router, Axios, Tailwind CSS
- **Validation and auth:** Zod, JWT access tokens, bcrypt
- **Tests:** Jest, Supertest, `mongodb-memory-server` replica set
- **Tooling:** npm (separate installs in the root, `server/`, and `client/`),
  ESLint, Prettier, dotenv, concurrently

## Architecture

```mermaid
flowchart LR
  Browser["React 18 + Vite<br/>Pages, hooks, context"] -->|"Axios / JSON"| API["Express API"]
  subgraph Server["TypeScript backend"]
    API --> Routes["Routes + middleware"]
    Routes --> Controllers["Controllers"]
    Controllers --> Services["Services / business rules"]
    Services --> Models["Mongoose models + indexes"]
  end
  Models -->|"Mongoose"| Mongo[("MongoDB Atlas replica set")]
```

### `POST /api/bookings` request flow

```mermaid
sequenceDiagram
  actor Member
  participant API as Express API
  participant Auth as Auth and validation middleware
  participant Service as Booking service
  participant DB as MongoDB replica set
  Member->>API: POST /api/bookings
  API->>Auth: Verify JWT and validate request
  Auth->>Service: createBooking(userId, window)
  Service->>DB: Start transaction and increment the resource version
  Service->>DB: Find overlapping CONFIRMED booking
  alt Slot is free
    Service->>DB: Insert booking and commit
    DB-->>Service: Committed booking
    Service-->>API: Booking result
    API-->>Member: 201 booking
  else Slot conflicts
    Service-->>API: 409 BOOKING_CONFLICT
    API-->>Member: Conflict response
  end
```

The app's layers have distinct responsibilities: routes compose middleware,
controllers translate HTTP requests and responses, services own business rules
and database operations, and models define schemas and indexes.

## Concurrency design

MongoDB transactions use snapshot isolation. If two transactions only read the
booking collection and then insert separate booking documents, neither insert
necessarily conflicts with the other. Both transactions could observe an empty
slot and commit overlapping bookings (write skew).

Before checking for an overlap, each booking transaction increments the
resource's `version` field in the same transaction. Competing transactions must
write that same resource document, so MongoDB aborts one on a write conflict.
`withTransaction()` retries the aborted transaction; on retry it reads the
winning booking and returns `409 BOOKING_CONFLICT`. The version is a lock
counter, not a user-visible version.

The concurrency tests submit 50 requests for an identical slot and assert
exactly one `201`, 49 `409` responses, and one confirmed booking. A second
50-request test uses partially overlapping slots and checks that every request
returns either `201` or `409`, then checks that no confirmed intervals overlap.
Both concurrency tests pass, and the partial-overlap test confirms that no
overlapping confirmed bookings are committed.

## API reference

All successful responses use `{ "success": true, "data": ... }`. Errors use
`{ "success": false, "error": { "code": "...", "message": "...", "details": {} } }`.
Protected routes require `Authorization: Bearer <access-token>`.

| Method | Path                                              | Auth           | Description                                                                    | Common errors                                                                                                  |
| ------ | ------------------------------------------------- | -------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| GET    | `/api/health`                                     | Public         | API and database connection status                                             | —                                                                                                              |
| POST   | `/api/auth/register`                              | Public         | Register a member account                                                      | `VALIDATION_ERROR`, `EMAIL_TAKEN`                                                                              |
| POST   | `/api/auth/login`                                 | Public         | Sign in and receive an access token                                            | `VALIDATION_ERROR`, `INVALID_CREDENTIALS`                                                                      |
| GET    | `/api/auth/me`                                    | User           | Return the authenticated user                                                  | `UNAUTHORIZED`                                                                                                 |
| GET    | `/api/resources`                                  | User           | List resources; members see active resources, admins see all                   | `UNAUTHORIZED`                                                                                                 |
| GET    | `/api/resources/:id`                              | User           | Get a resource                                                                 | `NOT_FOUND`, `UNAUTHORIZED`                                                                                    |
| GET    | `/api/resources/:id/availability?date=YYYY-MM-DD` | User           | Get the UTC operating window, confirmed bookings, and free intervals for a day | `NOT_FOUND`, `VALIDATION_ERROR`                                                                                |
| POST   | `/api/resources`                                  | Admin          | Create a resource                                                              | `FORBIDDEN`, `VALIDATION_ERROR`, `RESOURCE_NAME_TAKEN`                                                         |
| PATCH  | `/api/resources/:id`                              | Admin          | Update resource details                                                        | `FORBIDDEN`, `NOT_FOUND`, `VALIDATION_ERROR`, `RESOURCE_NAME_TAKEN`                                            |
| DELETE | `/api/resources/:id`                              | Admin          | Deactivate a resource                                                          | `FORBIDDEN`, `NOT_FOUND`                                                                                       |
| POST   | `/api/bookings`                                   | User           | Create a confirmed booking                                                     | `BOOKING_CONFLICT`, `RESOURCE_INACTIVE`, `INVALID_RANGE`, `IN_PAST`, `MISALIGNED`, `TOO_LONG`, `OUTSIDE_HOURS` |
| GET    | `/api/bookings/me?status=`                        | User           | List the caller's bookings, optionally filtered by status                      | `UNAUTHORIZED`, `VALIDATION_ERROR`                                                                             |
| GET    | `/api/bookings?resourceId=&date=`                 | Admin          | List bookings with optional resource and UTC date filters                      | `FORBIDDEN`, `VALIDATION_ERROR`                                                                                |
| DELETE | `/api/bookings/:id`                               | Owner or admin | Cancel a booking and promote an eligible waitlist entry                        | `FORBIDDEN`, `NOT_FOUND`, `ALREADY_CANCELLED`, `BOOKING_IN_PAST`                                               |
| POST   | `/api/waitlist`                                   | User           | Join the waitlist for a currently conflicting interval                         | `SLOT_AVAILABLE`, `ALREADY_WAITLISTED`, booking-window validation errors                                       |
| GET    | `/api/waitlist/me`                                | User           | List the caller's waitlist entries                                             | `UNAUTHORIZED`                                                                                                 |
| DELETE | `/api/waitlist/:id`                               | Entry owner    | Leave a waitlist                                                               | `NOT_FOUND`                                                                                                    |

Other centralized errors include `VALIDATION_ERROR` (422), `INVALID_VALUE`
(400), `DUPLICATE_KEY` (409), `PAYLOAD_TOO_LARGE` (413),
`RATE_LIMIT_EXCEEDED` (429), and `INTERNAL_SERVER_ERROR` (500). Authentication
routes are limited to 20 requests per 15 minutes. JSON request bodies are
limited to 1 MB.

An executable request collection with placeholder tokens and IDs is in
[api.http](./api.http).

## Data model and indexes

| Model         | Important fields                                                                 | Indexes and query served                                                                                                                                                                                                                                                                                                                |
| ------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| User          | Name, unique lowercase email, hidden password hash, role, timestamps             | Unique `email` index for sign-in and duplicate-account prevention                                                                                                                                                                                                                                                                       |
| Resource      | Name, type, capacity, UTC open/close hours, duration limit, active flag, version | Unique `name` index for duplicate-resource prevention. `version` is incremented by booking transactions to serialize writes.                                                                                                                                                                                                            |
| Booking       | Resource/user references, start/end, status, cancellation timestamp              | `{ resourceId: 1, status: 1, start: 1, end: 1 }` (`resource_status_interval`) serves resource overlap and availability lookups. `{ userId: 1, start: -1 }` (`user_recent_bookings`) serves a member's bookings ordered by start time.                                                                                                   |
| WaitlistEntry | Resource/user references, start/end, creation time                               | `{ resourceId: 1, createdAt: 1 }` (`resource_waitlist_fifo`) finds earliest entries for a resource. `{ userId: 1, createdAt: 1 }` (`user_waitlist_fifo`) lists a member's entries. Unique `{ resourceId: 1, userId: 1, start: 1, end: 1 }` (`unique_resource_user_interval`) prevents duplicate entries for the same user and interval. |

## Setup and run

### Prerequisites

- Node.js 20 and npm
- MongoDB Atlas configured as a replica set, or another MongoDB replica set

Install dependencies from the repository root and in each app:

```sh
npm install
npm install --prefix server
npm install --prefix client
```

Copy the templates to local environment files:

```sh
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Set these server values in `server/.env`:

| Variable         | Description                                                                   |
| ---------------- | ----------------------------------------------------------------------------- |
| `PORT`           | API port; use `4000` for local development                                    |
| `MONGODB_URI`    | MongoDB replica-set connection string, including the `slotsync` database name |
| `JWT_SECRET`     | Private signing secret of at least 32 characters                              |
| `JWT_EXPIRES_IN` | Access-token duration such as `1h`                                            |
| `CLIENT_ORIGIN`  | Exact browser origin, such as `http://localhost:5173`                         |
| `NODE_ENV`       | `development`, `test`, or `production`                                        |

Set `VITE_API_URL` in `client/.env` to the API base URL, normally
`http://localhost:4000/api`.

Start both applications:

```sh
npm run dev
```

The Vite app is served at `http://localhost:5173`; the API health check is
`http://localhost:4000/api/health`.

To insert the development admin, member, and resource records:

```sh
npm run seed
```

The seed command prints its fixed development credentials and refuses to run
when `NODE_ENV=production`. Use it only with an isolated development database;
never expose those credentials in a public demo or production environment.
It also adds demo resources and repeatable booking/waitlist scenarios without
deleting existing bookings. To attach the member-owned scenarios to an existing
member account, set `SLOTSYNC_DEMO_MEMBER_EMAIL` in `server/.env` before
seeding. The account must already exist; the seed does not change its password.

## Testing

Run server tests, coverage, lint, and builds from the root:

```sh
npm test
npm run test:coverage
npm run lint
npm run build --prefix server
npm run build --prefix client
```

The integration test setup uses `MongoMemoryReplSet` so transaction behavior is
available without connecting to Atlas.

### Coverage output

Latest measurement from `npm run test:coverage`:

```text
-------------------------|---------|----------|---------|---------|-------------------------------------
File                     | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
-------------------------|---------|----------|---------|---------|-------------------------------------
All files                |   94.73 |    83.87 |     100 |   94.32 |
 auth.service.ts         |   97.22 |      100 |     100 |   96.87 | 61
 availability.service.ts |     100 |      100 |     100 |     100 |
 booking.service.ts      |   93.12 |    76.19 |     100 |   92.74 | 122,132,163,206,267,301,312,322,354
 health.service.ts       |     100 |       50 |     100 |     100 | 6
 resource.service.ts     |   93.02 |    94.73 |     100 |    92.1 | 45,77,85
 waitlist.service.ts     |      95 |    78.57 |     100 |   94.73 | 95,137,147
-------------------------|---------|----------|---------|---------|-------------------------------------

Test Suites: 4 passed, 4 total
Tests:       36 passed, 36 total
Snapshots:   0 total
```

Coverage is collected for `src/services`. The aggregate coverage exceeds the
80% target for statements, branches, functions, and lines.

All booking timestamps are stored and sent as UTC instants. Availability dates
and operating-hour boundaries are UTC; the frontend formats displayed times
for the user's local timezone.

| Test file                             | Coverage                                                                                                                      |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `server/tests/auth.test.ts`           | Registration, duplicate email, validation, login, `/me` authentication, and ignored role escalation                           |
| `server/tests/booking-engine.test.ts` | Booking-window validation, resource and booking flows, cancellation, waitlist promotion, and the 50-request concurrency cases |
| `server/tests/health.test.ts`         | Health endpoint response                                                                                                      |
| `server/tests/middleware.test.ts`     | Security headers, CORS origin, request sanitization, JSON size limit, and auth rate limit                                     |

## Screenshots

See the [two-minute walkthrough](https://drive.google.com/file/d/1petsRhiEjiG9DBIGZTJa_ekBHmdBPVl8/view?usp=sharing) for a tour of the app.

## AI Development with Code0

I used Code0 during development to trace application flows, review behavior,
and help validate changes. I independently checked the results with the tests
and code noted below.

| #   | Task                                       | How I used Code0                                                                                                     | What I verified independently                                                                                                                       | Outcome                                                                                                           |
| --- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| 1   | Architecture and registration security     | I traced registration through validation, controller, service, and user model.                                      | I confirmed the auth test submits `role: "admin"` and receives a member account; Zod strips the unknown key and the service hard-codes `member`.    | I found no public registration path to create an admin; unknown fields are stripped, not rejected.                 |
| 2   | Booking and waitlist rules                 | I compared booking validation, overlap queries, cancellation, and waitlist promotion with the documented rules.     | I confirmed interval semantics and boundary coverage in the booking-engine tests.                                                                   | I verified touching bookings are allowed and cancellation promotes the earliest eligible future entry.            |
| 3   | Concurrency and test suite                 | I inspected the replica-set test setup and reviewed both 50-request concurrency cases.                              | I ran `npm --prefix server test -- --coverage` and confirmed all 36 tests pass.                                                                       | I stabilized the partial-overlap test by anchoring its slots at 08:00 UTC; both concurrency invariants now pass.    |
| 4   | Frontend availability flow                 | I traced hooks to API modules and followed availability, selection, booking, and conflict-to-waitlist handling.      | I confirmed requests use UTC ISO timestamps. I did not perform a visual browser check.                                                               | I noted that local-date selection can differ from the backend's UTC-day interpretation near midnight.              |
| 5   | Production hardening and operational risks | I reviewed middleware, shutdown, and environment handling.                                                           | I checked the relevant code and test behavior; I did not perform live hosting checks.                                                                 | I identified startup, shutdown, CORS, and token-lifetime behavior as areas to validate in a production deployment. |

## Known limitations and future work

- Configure a campus timezone consistently for availability, operating hours,
  and date selection.
- Recurring bookings are not supported.
- Add email notifications for bookings and waitlist updates.
- Implement refresh tokens with rotation and revocation.
