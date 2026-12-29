import type { ApiErrorBody } from "./types";

export class RequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

/** fetch() for the browser: parses JSON and throws RequestError with the API's own message. */
export async function requestJson<T>(url: string, init?: { method: string; body?: unknown }): Promise<T> {
  const res = await fetch(
    url,
    init && {
      method: init.method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(init.body),
    },
  );
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const error = (json as ApiErrorBody | null)?.error;
    throw new RequestError(res.status, error?.message ?? "Something went wrong. Please try again.", error?.details);
  }
  return json as T;
}

/** The most helpful text for an error: the field messages if the API sent them, else its message. */
export function explain(error: Error): string {
  const details = error instanceof RequestError ? error.details : undefined;
  return Array.isArray(details) && details.length > 0
    ? details.map((d: { field?: string; message: string }) => (d.field ? `${d.field}: ${d.message}` : d.message)).join(". ")
    : error.message;
}
