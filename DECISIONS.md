# Rendering decisions

| Page | Strategy | Reason |
|---|---|---|
| `/` | **SSG** (`dynamic = "force-static"`) | The text is the same for everyone and only changes when we deploy. Building it once gives the fastest response and it stays up even if the API is down. |
| `/resources` | **SSR** (`dynamic = "force-dynamic"`, `cache: "no-store"`) | The result depends on the search, filters, sort order and page, so there are too many versions to pre-build. Students also compare seat counts here, so the numbers should be current. |
| `/resources/[id]` | **ISR** (`revalidate = 60` with `generateStaticParams`) | Title, venue and description rarely change, so a cached page is fine and saves API calls. Seats do change: the page refreshes at most every 60 seconds, and a booking made through this app refreshes it at once with `revalidatePath()`. A slightly old count is safe because the API makes the final check (409). |
| `/dashboard` | **SSR shell + Client Component** (`BookingsPanel`) | Bookings are private and change while the user is on the page. The optimistic update, rollback, and loading and error states need TanStack Query in the browser. |
| `/dashboard/tickets/[id]` | **SSR** | A private ticket. It must show the current status, so a cancelled booking never shows a QR code. |
| `/staff` | **SSR** (`dynamic = "force-dynamic"`) | Private data that depends on the role. The role is checked again on the server before the data is fetched, and it must never be stored in a shared cache. |
| `/login`, `/register` | **SSG shell + Client Component** (`LoginForm`, `RegisterForm`) | The page is the same for everyone. Only the form needs JavaScript, for `signIn()` and the error message. |
| `/staff/events`, `/staff/check-in`, `/staff/insights` | **SSR** (`dynamic = "force-dynamic"`) | Staff-only, live data. Forms and buttons on them are small Client Components. |
| 404 pages | **Static** (`/resources/[id]` misses follow that page's ISR) | Fixed text. |

## Other decisions

**Server Components by default.** Client Components are used only where a page needs state, events or browser features: forms, buttons, the dashboard, the navigation links and the theme switch. The insights charts are plain HTML and CSS from a Server Component, so they send no chart library to the browser.

**The navigation bar reads the session in the browser.** Calling `getServerSession()` in the shared layout reads cookies, which would make every page dynamic and remove SSG and ISR.

**The browser never talks to the API directly.** It calls Route Handlers in `src/app/api`, which add the access token. The token stays in the encrypted, httpOnly NextAuth cookie. `session` exposes the role, but not the token.

**`src/proxy.ts` is the middleware.** Next.js 16 renamed `middleware.ts` to `proxy.ts`. The behaviour is the same.

**Roles are checked in three places.** In the middleware (redirects), in every staff page (`requireStaffPage()`) and the `/api/staff/*` handlers (`requireRole("staff")`), and in the API itself.

**The dashboard polls every 15 seconds.** Serverless functions on Vercel cannot hold the midterm's Socket.IO connection open. Polling with TanStack Query is enough for status changes and waitlist promotions, and it pauses when the tab is hidden.

**The waitlist is handled inside the database transaction.** When seats are released, the same transaction gives them to the next student who fits, so nobody else can take them in between.

**Scanning a ticket does not admit anyone by itself.** The QR code opens the check-in page with the code filled in, and staff press the button. The API accepts each ticket once, even if two people scan it at the same moment.

**`cacheComponents` is off.** The new project template turns it on, but it does not allow the `revalidate` route option that ISR uses here.
