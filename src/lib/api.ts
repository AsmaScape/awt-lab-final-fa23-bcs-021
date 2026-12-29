import "server-only";
import { CORRELATION_HEADER, logger, type Logger } from "./logger";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

type Options = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  token?: string;
  correlationId?: string;
  log?: Logger;
  /** Seconds to cache the response (ISR). Omit for an uncached request. */
  revalidate?: number;
};

export function apiUrl(path: string): string {
  const base = process.env.API_BASE_URL;
  if (!base) throw new Error("API_BASE_URL is not set");
  return `${base.replace(/\/$/, "")}${path}`;
}

/** Every call from this app to the booking API goes through here. Throws ApiError on failure. */
export async function apiFetch<T>(path: string, options: Options = {}): Promise<T> {
  const { method = "GET", body, token, correlationId, log = logger, revalidate } = options;
  const headers: Record<string, string> = { accept: "application/json" };
  if (body !== undefined) headers["content-type"] = "application/json";
  if (token) headers.authorization = `Bearer ${token}`;
  if (correlationId) headers[CORRELATION_HEADER] = correlationId;

  const started = Date.now();
  let res: Response;
  try {
    res = await fetch(apiUrl(path), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
      ...(revalidate === undefined ? { cache: "no-store" } : { next: { revalidate } }),
    });
  } catch (err) {
    log.error({ err, method, upstream: path }, "api unreachable");
    throw new ApiError(502, "API_UNREACHABLE", "The booking service is not responding. Try again in a moment.");
  }

  log.info({ method, upstream: path, status: res.status, durationMs: Date.now() - started }, "api call");
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(
      res.status,
      json?.error?.code ?? "API_ERROR",
      json?.error?.message ?? `The booking service returned an error (${res.status}).`,
      json?.error?.details,
    );
  }
  return json as T;
}
