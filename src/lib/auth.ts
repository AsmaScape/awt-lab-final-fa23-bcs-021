import "server-only";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { getToken } from "next-auth/jwt";
import { cookies, headers } from "next/headers";
import type { NextRequest } from "next/server";
import { ApiError, apiFetch } from "./api";
import { CORRELATION_HEADER, logger, resolveCorrelationId } from "./logger";
import type { Role } from "./types";

type LoginResponse = {
  accessToken: string;
  user: { id: string; name: string; role: Role };
};

/** Expiry of the API token in ms. The API verifies the signature; here we only read the date. */
function expiryOf(jwt: string): number {
  const payload = JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString());
  return payload.exp * 1000;
}

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt", maxAge: 2 * 60 * 60 }, // same lifetime as the API token
  pages: { signIn: "/login" },
  providers: [
    CredentialsProvider({
      name: "Campus account",
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const correlationId = resolveCorrelationId((await headers()).get(CORRELATION_HEADER));
        const log = logger.child({ correlationId });
        try {
          const { accessToken, user } = await apiFetch<LoginResponse>("/auth/login", {
            method: "POST",
            body: { username: credentials?.username ?? "", password: credentials?.password ?? "" },
            correlationId,
            log,
          });
          log.info({ userId: user.id, role: user.role }, "login succeeded");
          return {
            id: user.id,
            name: user.name,
            role: user.role,
            accessToken,
            accessTokenExpires: expiryOf(accessToken),
          };
        } catch (err) {
          if (err instanceof ApiError && err.status < 500) {
            log.warn({ status: err.status }, "login rejected");
            return null; // NextAuth reports this as "CredentialsSignin"
          }
          throw new Error("API_UNREACHABLE");
        }
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.accessToken = user.accessToken;
        token.accessTokenExpires = user.accessTokenExpires;
      }
      return token;
    },
    // The browser can read the session, so it gets the role but never the API access token.
    session({ session, token }) {
      session.user.id = token.sub ?? "";
      session.user.role = token.role;
      return session;
    },
  },
};

/** The API token from the encrypted, httpOnly session cookie, or null if missing or expired. */
export async function getAccessToken(): Promise<string | null> {
  const req = {
    cookies: Object.fromEntries((await cookies()).getAll().map((c) => [c.name, c.value])),
    headers: Object.fromEntries(await headers()),
  };
  const token = await getToken({ req: req as unknown as NextRequest });
  return token && token.accessTokenExpires > Date.now() ? token.accessToken : null;
}
