"use client";

import { useMutation } from "@tanstack/react-query";
import { signIn } from "next-auth/react";
import Link from "next/link";
import type { FormEvent } from "react";
import { explain, requestJson } from "@/lib/client";
import { useHydrated } from "@/lib/useHydrated";

const fields = [
  { name: "name", label: "Full name", autoComplete: "name", minLength: 2 },
  { name: "username", label: "Username", autoComplete: "username", pattern: "[A-Za-z0-9_.\\-]{3,30}", hint: "3 to 30 letters or numbers. Dots, dashes and underscores are allowed." },
  { name: "email", label: "Email", type: "email", autoComplete: "email" },
  { name: "password", label: "Password", type: "password", autoComplete: "new-password", minLength: 8, hint: "At least 8 characters." },
];

export function RegisterForm() {
  const hydrated = useHydrated();
  const register = useMutation({
    mutationFn: async (body: Record<string, FormDataEntryValue>) => {
      await requestJson("/api/register", { method: "POST", body });
      const login = await signIn("credentials", { username: String(body.username).trim().toLowerCase(), password: body.password, redirect: false });
      window.location.assign(login?.ok ? "/dashboard" : "/login");
    },
  });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    register.mutate(Object.fromEntries(new FormData(e.currentTarget)));
  }

  return (
    <form method="post" onSubmit={onSubmit} className="panel mt-6 space-y-4 p-5">
      {fields.map(({ name, label, hint, ...input }) => (
        <div key={name}>
          <label htmlFor={name} className="label">
            {label}
          </label>
          <input id={name} name={name} required autoCapitalize={name === "name" ? "words" : "none"} aria-describedby={hint && `${name}-hint`} className="field" {...input} />
          {hint && (
            <p id={`${name}-hint`} className="mt-1 text-sm text-muted">
              {hint}
            </p>
          )}
        </div>
      ))}
      {register.isError && (
        <p role="alert" className="rounded-lg bg-danger-soft p-3 text-danger">
          {explain(register.error)}
        </p>
      )}
      <button className="btn w-full" disabled={!hydrated || register.isPending || register.isSuccess}>
        {register.isPending || register.isSuccess ? "Creating account…" : "Create account"}
      </button>
      <p className="text-center text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-link underline">
          Log in
        </Link>
      </p>
    </form>
  );
}
