# CUI Campus Events

**Asma Noor, FA23-BCS-021.** CSC337 Advanced Web Technologies, Lab Final.

Variant: last digit 1, 1 mod 4 = **Variant 1**. Resource (A) = Event, Booking (B) = Reservation, 409 rule = "No seats left".

- **Live site:** https://awt-lab-final-fa23-bcs-021.vercel.app
- **Live health check:** https://awt-lab-final-fa23-bcs-021.vercel.app/api/health
- **API:** https://awt-final-api-fa23-bcs-021.vercel.app/api/v1/resources

| Folder | Contents |
|---|---|
| `src/` | Next.js 16 frontend (App Router, TypeScript, Tailwind CSS) |
| `backend/` | The midterm Express + PostgreSQL API, extended with the exam's API contract |
| `__tests__/`, `e2e/` | Jest + React Testing Library, Playwright |
| `evidence/` | Test, log and page evidence |
| `DECISIONS.md` | Rendering strategy for each page |

## Features

**Students**
- Search events, filter by category and free seats, and sort
- Sign up, reserve seats (optimistic update) and cancel a booking
- Join the waitlist of a full event and get booked automatically when seats free up
- QR ticket for each confirmed booking, to print or show at the door
- Add an event to a calendar (.ics)
- Notifications when staff confirm or cancel a booking

**Staff**
- Search bookings, filter by status, change status, export CSV
- Create, edit and delete events
- Check in tickets; each ticket works once
- Insights: seats reserved, bookings per day, fullest events, waitlists

**Everywhere**
- Light and dark mode, phone to desktop layouts, keyboard and screen reader support
- Lint, type check and all tests run on GitHub Actions for every push

## Run it locally

Needs Node.js 20.9+ and Docker.

```bash
docker compose up -d            # PostgreSQL (5441) and Redis (6391)

cd backend
npm install
cp .env.example .env
npm run db:seed                 # test users and events
npm start                       # http://localhost:4000/api/v1

# second terminal, in the project root
npm install
cp .env.example .env.local      # then set NEXTAUTH_SECRET
npm run dev                     # http://localhost:3000
```

Test users: `student1` / `pass1234` and `staff1` / `pass1234`.

## Tests

```bash
npm test                        # component tests
npx playwright install chromium # first time only
npm run test:e2e                # end-to-end, needs the database running and seeded
cd backend && npm test          # API integration tests
```

## Health and logs

`GET /api/health` returns 200 when the booking API is up and 503 when it is down.

```bash
curl -i -H "x-correlation-id: exam-FA23-BCS-021" http://localhost:3000/api/health
```

The same ID is in the response header, in every log line for the request, and in the backend's own log. See `evidence/logs.txt`.

## Environment variables

| Name | Used by | Notes |
|---|---|---|
| `API_BASE_URL` | frontend | Ends with `/api/v1`. Set in the Vercel project settings. |
| `NEXTAUTH_SECRET` | frontend | Encrypts the session cookie |
| `NEXTAUTH_URL` | frontend | Needed locally only; Vercel sets the host |
| `DATABASE_URL`, `JWT_SECRET` | backend | `JWT_SECRET` is required in production |
| `REDIS_URL` | backend | Optional. Set it to empty to run without a cache |

## Deployment

Two Vercel projects are deployed from this repository: the Next.js app (root folder) and the API (`backend/`), which uses a Neon PostgreSQL database. `API_BASE_URL` and all secrets are stored in the Vercel project settings, not in the code. To run the end-to-end tests against the live site, set `E2E_BASE_URL` to its URL.

## Changes to the midterm API

The midterm used `/events` and `/reservations` with email login. The exam contract is added next to them and shares the same booking rules (`backend/src/services/reservations.js`). 

Routes added to the contract:

| Method and path | Who | Purpose |
|---|---|---|
| `GET /resources?category=&sort=&available=` | public | Extra filters |
| `GET /bookings?q=&status=&page=&limit=` | staff | List bookings |
| `GET /bookings/:id`, `DELETE /bookings/:id` | student | View or cancel their own booking |
| `POST /bookings/check-in` | staff | Admit a ticket |
| `GET /waitlist/mine`, `POST /waitlist`, `DELETE /waitlist/:id` | student | Waitlist |
| `GET /insights` | staff | Figures for the insights page |

Staff create, edit and delete events through the midterm's `/events` routes.
