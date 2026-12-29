import { NextResponse } from "next/server";
import { apiUrl } from "@/lib/api";
import { CORRELATION_HEADER } from "@/lib/logger";
import { withRoute } from "@/lib/route";

export const dynamic = "force-dynamic";

// GET /api/health: 200 when the booking API answers, 503 when it does not
export const GET = withRoute(async ({ correlationId, log }) => {
  let api: "up" | "down" = "down";
  try {
    const res = await fetch(apiUrl("/health"), {
      cache: "no-store",
      headers: { [CORRELATION_HEADER]: correlationId },
      signal: AbortSignal.timeout(5_000),
    });
    if (res.ok) api = "up";
    log.info({ dependency: "api", state: api, status: res.status }, "dependency checked");
  } catch (err) {
    log.error({ err, dependency: "api", state: api }, "dependency checked");
  }
  const healthy = api === "up";
  return NextResponse.json(
    {
      status: healthy ? "healthy" : "unhealthy",
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      dependencies: { api },
    },
    { status: healthy ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
});
