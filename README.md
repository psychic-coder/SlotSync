# SlotSync

SlotSync is a race-safe campus resource booking system for rooms, labs, and
equipment. It replaces spreadsheet and chat-based reservations with reliable
booking conflict prevention and automatic waitlist promotion when a booking is
cancelled.

## Live demo

- **Live app:** <!-- PASTE LIVE DEMO URL -->
- **Demo credentials:** <!-- Add dedicated demo-only accounts after deployment. Do not publish personal or seed credentials. -->
- **Two-minute walkthrough:** <!-- PASTE VIDEO URL -->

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
  Service->>DB: Start transaction; increment Resource.version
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
50-request test uses partially overlapping slots and asserts that no two
confirmed intervals overlap.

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

Measured with `npm run test:coverage`:

```text
-------------------------|---------|----------|---------|---------|
File                     | % Stmts | % Branch | % Funcs | % Lines |
-------------------------|---------|----------|---------|---------|
All files                |   94.73 |    83.87 |     100 |   94.32 |
 auth.service.ts         |   97.22 |      100 |     100 |   96.87 |
 availability.service.ts |     100 |      100 |     100 |     100 |
 booking.service.ts      |   93.12 |    76.19 |     100 |   92.74 |
 health.service.ts       |     100 |       50 |     100 |     100 |
 resource.service.ts     |   93.02 |    94.73 |     100 |    92.1 |
 waitlist.service.ts     |      95 |    78.57 |     100 |   94.73 |
-------------------------|---------|----------|---------|---------|

Test Suites: 4 passed, 4 total
Tests:       36 passed, 36 total
```

Coverage is collected for `src/services`; aggregate service coverage exceeds
the 80% target for statements, branches, functions, and lines.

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

<!-- Add current screenshots for the resources list, availability, bookings, and admin resource screens. -->

## AI Development with Code0

The project history available for this implementation does not document Code0
contributions. Do not present the placeholders below as completed Code0 work;
replace them with five accurate entries from the actual Code0 activity record
before submitting.

| #   | Task                                    | How Code0 helped                                        | What I verified independently                 | Outcome                          |
| --- | --------------------------------------- | ------------------------------------------------------- | --------------------------------------------- | -------------------------------- |
| 1   | Repository scaffold and health endpoint | <!-- Record actual Code0 contribution or "Not used" --> | <!-- Record the checks actually performed --> | <!-- Record verified outcome --> |
| 2   | Backend foundation and authentication   | <!-- Record actual Code0 contribution or "Not used" --> | <!-- Record the checks actually performed --> | <!-- Record verified outcome --> |
| 3   | Resource booking and concurrency        | <!-- Record actual Code0 contribution or "Not used" --> | <!-- Record the checks actually performed --> | <!-- Record verified outcome --> |
| 4   | Automated tests and coverage            | <!-- Record actual Code0 contribution or "Not used" --> | <!-- Record the checks actually performed --> | <!-- Record verified outcome --> |
| 5   | Frontend and production hardening       | <!-- Record actual Code0 contribution or "Not used" --> | <!-- Record the checks actually performed --> | <!-- Record verified outcome --> |

## Deployment

Use separate production credentials and a separate production database from
development. Never commit `.env` files or paste secrets into deployment logs.

### Dependency advisory gate

The latest `npm audit --omit=dev --prefix server` check reported 8 production
dependency advisories: 2 moderate, 3 high, and 3 critical. The suggested
remediation upgrades bcrypt, Mongoose, and Zod across major versions. Those
breaking upgrades were not applied as part of this phase; review and resolve
the advisories, then rerun the compatibility tests before deploying.

### 1. MongoDB Atlas

1. Create a production cluster in a region close to the backend.
2. Create a dedicated database user with read/write access only to the
   `slotsync` database.
3. In **Network Access**, allow the backend's outbound IP addresses. Use the
   static egress option if available for your Render plan; do not leave
   `0.0.0.0/0` open for production.
4. Copy the application connection string and include `slotsync` as the
   database name. Store the URI only in Render's environment settings.

### 2. Backend on Render

1. Create a **Web Service** from the repository and select `server/` as the
   root directory.
2. Select the Node runtime (Node 20.x for this project).
3. Set the build command to `npm ci && npm run build` and the start command to
   `npm start`.
4. Configure the environment variables:
   - `NODE_ENV=production`
   - `MONGODB_URI=<production Atlas URI>`
   - `JWT_SECRET=<unique secret of at least 32 characters>`
   - `JWT_EXPIRES_IN=1h`
   - `CLIENT_ORIGIN=https://<your-vercel-domain>`
   - `PORT` is supplied by Render; configure it only if the service dashboard
     requires an explicit value.
5. Set the service health-check path to `/api/health`, deploy, and confirm the
   health response reports `db: "connected"`.

To generate a signing secret locally, use `openssl rand -base64 48`; add its
output directly to Render's secret environment variable and do not commit it.

### 3. Frontend on Vercel

1. Import the repository as a Vercel project and set the root directory to
   `client/`.
2. Select Vite, set the install command to `npm ci`, the build command to
   `npm run build`, and the output directory to `dist`.
3. Set `VITE_API_URL` to
   `https://<your-render-service>.onrender.com/api`, then deploy.
4. The [`client/vercel.json`](./client/vercel.json) rewrite sends React Router
   paths to `index.html`, so refreshing a nested route works.
5. Set Render's `CLIENT_ORIGIN` to the exact deployed Vercel origin (including
   any custom domain), then redeploy the backend.
6. Confirm registration, login, resource browsing, and the `/api/health` check
   from the deployed frontend.

### 4. Initial production admin

The public registration route intentionally creates members only, and the
default seed script refuses production. For the first production admin, first
register a dedicated account through the deployed app, then use a restricted,
audited Atlas database session to change only that account's `role` from
`member` to `admin` in the `slotsync.users` collection. Verify the admin can
sign in, then close the temporary database session and retain the account
credentials in an approved secrets manager. Do not use a development seed
account for this step.

## Known limitations and future work

- Availability and operating-hour calculations use a single UTC day boundary,
  not a configurable campus timezone.
- Recurring bookings are not supported.
- Email notifications are not sent.
- Access tokens are stored in browser `localStorage`, which has an XSS tradeoff.
- Refresh tokens and refresh-token rotation are not implemented.
