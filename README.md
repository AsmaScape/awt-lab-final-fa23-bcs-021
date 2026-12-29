# CUI Campus Events

**Asma Noor, FA23-BCS-021.** CSC337 Advanced Web Technologies, Lab Final.

Variant: last digit 1, 1 mod 4 = **Variant 1**. Resource (A) = Event, Booking (B) = Reservation, 409 rule = "No seats left".

| Folder | Contents |
|---|---|
| `src/` | Next.js 16 frontend (App Router, TypeScript, Tailwind CSS) |
| `backend/` | The midterm Express + PostgreSQL API, extended with the exam's API contract |
| `__tests__/`, `e2e/` | Jest + React Testing Library, Playwright |
| `evidence/` | Test, log and page evidence |
| `DECISIONS.md` | Rendering strategy for each page |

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

## Changes to the midterm API

The midterm used `/events` and `/reservations` with email login. The exam contract is added next to them and shares the same booking rules (`backend/src/services/reservations.js`). `GET /api/v1/bookings` (staff only) is one addition to the contract: staff need to see bookings before they can change their status.
