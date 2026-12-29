import "server-only";
import { getServerSession } from "next-auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { authOptions, getAccessToken } from "./auth";
import { CORRELATION_HEADER, logger } from "./logger";

/**
 * Every staff page calls this before it loads data. The middleware already checked the role, but
 * checking it again next to the data means a matcher mistake or a middleware bypass cannot expose
 * other students' bookings. Returns the options for apiFetch().
 */
export async function requireStaffPage(path: string) {
  const [session, token] = await Promise.all([getServerSession(authOptions), getAccessToken()]);
  if (!session || !token) redirect(`/login?callbackUrl=${encodeURIComponent(path)}`);
  if (session.user.role !== "staff") redirect("/dashboard?denied=staff");
  const correlationId = (await headers()).get(CORRELATION_HEADER) ?? undefined;
  return { token, correlationId, log: logger.child({ correlationId }) };
}
