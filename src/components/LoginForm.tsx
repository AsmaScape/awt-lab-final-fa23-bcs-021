"use client";

import { getSession, signIn } from "next-auth/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useHydrated } from "@/lib/useHydrated";

/** Only follow paths on this site, so a crafted login link cannot send people elsewhere. */
function safePath(url: string | null): string | null {
  return url && /^\/(?![/\\])/.test(url) ? url : null;
}

export function LoginForm() {
  const callbackUrl = safePath(useSearchParams().get("callbackUrl"));
  const hydrated = useHydrated();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setError("");
    setPending(true);
    const result = await signIn("credentials", {
      username: form.get("username"),
      password: form.get("password"),
      redirect: false,
    }).catch(() => undefined);

    if (result?.ok && !result.error) {
      const role = (await getSession())?.user.role;
      // A full page load, not router.push(): the router may have prefetched /dashboard while logged
      // out and would replay that cached redirect back to this page.
      window.location.assign(callbackUrl ?? (role === "staff" ? "/staff" : "/dashboard"));
      return;
    }
    setPending(false);
    setError(
      result?.error === "CredentialsSignin"
        ? "Wrong username or password."
        : "The booking service is not responding. Try again in a moment.",
    );
  }

  return (
    // method="post" keeps the password out of the URL even if JavaScript fails to load
    <form method="post" onSubmit={onSubmit} className="panel mt-6 space-y-4 p-5">
      <div>
        <label htmlFor="username" className="mb-1 block font-medium">
          Username
        </label>
        <input id="username" name="username" autoComplete="username" autoCapitalize="none" required className="field" />
      </div>
      <div>
        <label htmlFor="password" className="mb-1 block font-medium">
          Password
        </label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className="field" />
      </div>
      {error && (
        <p role="alert" className="rounded-lg bg-danger-soft p-3 text-danger">
          {error}
        </p>
      )}
      <button className="btn w-full" disabled={pending || !hydrated}>
        {pending ? "Logging in…" : "Log in"}
      </button>
      <p className="text-center text-muted">
        New here?{" "}
        <Link href="/register" className="font-medium text-link underline">
          Create a student account
        </Link>
      </p>
    </form>
  );
}
