# Rendering decisions

| Page | Strategy | Reason |
|---|---|---|
| `/` | **SSG** (`dynamic = "force-static"`) | The text is the same for everyone and only changes when we deploy. Building it once gives the fastest response and it stays up even if the API is down. |
| `/resources` | **SSR** (`dynamic = "force-dynamic"`, `cache: "no-store"`) | The result depends on `?q=` and `?page=`, so there are too many versions to pre-build. Students also compare seat counts here, so the numbers should be current. |
| `/resources/[id]` | **ISR** (`revalidate = 60` with `generateStaticParams`) | Title, venue and description rarely change, so a cached page is fine and saves API calls. Seats do change: the page refreshes at most every 60 seconds, and a booking made through this app refreshes it at once with `revalidatePath()`. A slightly old count is safe because the API makes the final check (409). |
| `/dashboard` | **SSR shell + Client Component** (`BookingsPanel`) | Bookings are private and change while the user is on the page. The optimistic update, rollback, and loading and error states need TanStack Query in the browser. |
| `/staff` | **SSR** (`dynamic = "force-dynamic"`) | Private data that depends on the role. The role is checked again on the server before the data is fetched, and it must never be stored in a shared cache. |
| `/login` | **SSG shell + Client Component** (`LoginForm`) | The page is the same for everyone. Only the form needs JavaScript, for `signIn()` and the error message. |
| 404 pages | **Static** (`/resources/[id]` misses follow that page's ISR) | Fixed text. |

## Other decisions

**Server Components by default.** Client Components are used only for state, events or browser hooks: `Providers`, `NavLinks`, `LoginForm`, `BookingForm`, `BookingsPanel`, `StatusActions` and `error.tsx`.

**The navigation bar reads the session in the browser.** Calling `getServerSession()` in the shared layout reads cookies, which would make every page dynamic and remove SSG and ISR.

**The browser never talks to the API directly.** It calls Route Handlers in `src/app/api`, which add the access token. The token stays in the encrypted, httpOnly NextAuth cookie. `session` exposes the role, but not the token.

**`src/proxy.ts` is the middleware.** Next.js 16 renamed `middleware.ts` to `proxy.ts`. The behaviour is the same.

**Roles are checked in three places.** In the middleware (redirects), in the `/staff` page and the `/api/staff/*` handlers (`requireRole("staff")`), and in the API itself.

**`cacheComponents` is off.** The new project template turns it on, but it does not allow the `revalidate` route option that ISR uses here.
