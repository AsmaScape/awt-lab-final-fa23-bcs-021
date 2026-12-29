import "server-only";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { ApiError } from "./api";
import { authOptions, getAccessToken } from "./auth";
import { CORRELATION_HEADER, logger, resolveCorrelationId, type Logger } from "./logger";
import type { Role } from "./types";

export type RouteContext = { correlationId: string; log: Logger };

/**
 * Wraps a Route Handler: gives it a logger bound to the correlation ID, logs the outcome,
 * and turns ApiError into the same JSON error shape the API uses.
 */
export function withRoute<Args extends unknown[]>(
  handler: (ctx: RouteContext, req: Request, ...args: Args) => Promise<Response>,
) {
  return async (req: Request, ...args: Args): Promise<Response> => {
    const correlationId = resolveCorrelationId(req.headers.get(CORRELATION_HEADER));
    const route = { method: req.method, path: new URL(req.url).pathname };
    const log = logger.child({ correlationId });
    const started = Date.now();
    let res: Response;
    try {
      res = await handler({ correlationId, log }, req, ...args);
    } catch (err) {
      if (err instanceof ApiError) {
        const { status, code, message, details } = err;
        res = NextResponse.json({ error: { code, message, details } }, { status });
      } else {
        log.error({ err, ...route }, "unhandled error");
        res = NextResponse.json({ error: { code: "INTERNAL", message: "Something went wrong." } }, { status: 500 });
      }
    }
    res.headers.set(CORRELATION_HEADER, correlationId);
    log.info({ ...route, status: res.status, durationMs: Date.now() - started }, "request completed");
    return res;
  };
}

/** Server-side role check. Returns the API token, or throws 401 / 403. */
export async function requireRole(...roles: Role[]): Promise<string> {
  const [session, token] = await Promise.all([getServerSession(authOptions), getAccessToken()]);
  if (!session || !token) throw new ApiError(401, "UNAUTHORIZED", "Your session has ended. Please log in again.");
  if (!roles.includes(session.user.role)) {
    throw new ApiError(403, "FORBIDDEN", "Your account does not have access to this.");
  }
  return token;
}

/** Second argument of a Route Handler under a [id] folder. */
export type IdParams = { params: Promise<{ id: string }> };
