# SlotSync

SlotSync is a campus resource booking system.

## Development setup

Use Node.js 20. Install dependencies from the repository root and in each app:

```sh
npm install
npm install --prefix server
npm install --prefix client
```

Copy `server/.env.example` to `server/.env` and `client/.env.example` to
`client/.env`. Set the server variables, including a MongoDB URI and a JWT
secret of at least 32 characters. Then run both apps from the repository root:

```sh
npm run dev
```

The API health endpoint is `http://localhost:4000/api/health`.

To insert the development admin, member, and resource records, run
`npm run seed` from the repository root. The script prints the demo credentials
and refuses to run when `NODE_ENV=production`.

## Frontend

The React app uses Tailwind CSS and is served by Vite at `http://localhost:5173`.
Set `VITE_API_URL` in `client/.env` to the API base URL (the default is
`http://localhost:4000/api`). The app includes sign-in/registration, resource
search and availability, bookings, waitlists, and admin resource management.
Availability rows are rendered in the browser's local timezone; booking
timestamps are sent to the API as UTC ISO strings.
