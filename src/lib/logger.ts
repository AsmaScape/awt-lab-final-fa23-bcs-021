import pino from "pino";

export const CORRELATION_HEADER = "x-correlation-id";

export const logger = pino({
  name: "booking-web",
  level: process.env.LOG_LEVEL ?? "info",
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: ["password", "accessToken", "authorization"],
});

export type Logger = pino.Logger;

/** Accept only short, plain IDs from the client so nobody can inject text into the logs. */
export function resolveCorrelationId(incoming: string | null): string {
  return incoming && /^[\w.-]{1,64}$/.test(incoming) ? incoming : crypto.randomUUID();
}
