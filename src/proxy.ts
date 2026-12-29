import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";
import { CORRELATION_HEADER, logger, resolveCorrelationId } from "@/lib/logger";

/**
 * Middleware. Next.js 16 renamed the `middleware.ts` convention to `proxy.ts`; the behaviour
 * is the same. It does two jobs:
 *   1. gives every request a correlation ID (request header, response header, log lines)
 *   2. protects /dashboard (any logged-in user) and /staff (staff role only)
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const correlationId = resolveCorrelationId(request.headers.get(CORRELATION_HEADER));
  const log = logger.child({ correlationId });
  log.info({ method: request.method, path: pathname }, "request received");

  const redirectTo = (path: string, reason: string) => {
    log.warn({ path: pathname, to: path, reason }, "access denied, redirecting");
    const res = NextResponse.redirect(new URL(path, request.url));
    res.headers.set(CORRELATION_HEADER, correlationId);
    return res;
  };

  const isStaffArea = /^\/staff(\/|$)/.test(pathname);
  if (isStaffArea || /^\/dashboard(\/|$)/.test(pathname)) {
    const token = await getToken({ req: request });
    if (!token || token.accessTokenExpires <= Date.now()) {
      return redirectTo(`/login?callbackUrl=${encodeURIComponent(pathname + search)}`, "not logged in");
    }
    if (isStaffArea && token.role !== "staff") {
      return redirectTo("/dashboard?denied=staff", "staff role required");
    }
  }

  const headers = new Headers(request.headers);
  headers.set(CORRELATION_HEADER, correlationId);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set(CORRELATION_HEADER, correlationId);
  return res;
}

export const config = {
  // Everything except build assets
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
