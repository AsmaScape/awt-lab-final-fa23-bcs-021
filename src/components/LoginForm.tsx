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

const tabs = [
  { as: "student", label: "Student" },
  { as: "staff", label: "Staff" },
];

export function LoginForm() {
  const params = useSearchParams();
  const callbackUrl = safePath(params.get("callbackUrl"));
  // Only changes what the form says. The role itself always comes from the account, via the API.
  const asStaff = (params.get("as") ?? (callbackUrl?.startsWith("/staff") ? "staff" : "student")) === "staff";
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
      const home = role === "staff" ? "/staff" : asStaff ? "/dashboard?denied=staff" : "/dashboard";
      window.location.assign(callbackUrl ?? home);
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
      <nav aria-label="Account type" className="grid grid-cols-2 gap-2">
        {tabs.map(({ as, label }) => (
          <Link
            key={as}
            href={`/login?as=${as}`}
            replace
            onClick={() => setError("")}
            aria-current={(as === "staff") === asStaff ? "true" : undefined}
            className="flex min-h-11 items-center justify-center rounded-lg border border-line font-medium hover:border-link aria-[current=true]:border-brand aria-[current=true]:bg-brand aria-[current=true]:text-white"
          >
            {label}
          </Link>
        ))}
      </nav>
      <p className="text-muted">
        {asStaff ? "Manage events, confirm bookings and check in tickets." : "Book seats and see your tickets."}
      </p>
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
        {pending ? "Logging in…" : asStaff ? "Log in as staff" : "Log in"}
      </button>
      {asStaff ? (
        <p className="text-center text-muted">Staff accounts are created by the administrator.</p>
      ) : (
        <p className="text-center text-muted">
          New here?{" "}
          <Link href="/register" className="font-medium text-link underline">
            Create a student account
          </Link>
        </p>
      )}
    </form>
  );
}
