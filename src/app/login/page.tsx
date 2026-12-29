import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/LoginForm";

export const metadata: Metadata = { title: "Log in" };

// SSG shell around a Client Component form
export default function LoginPage() {
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="text-3xl font-bold">Log in</h1>
      <p className="mt-2 text-muted">Use your campus username to book seats or manage bookings.</p>
      <Suspense>
        <LoginForm />
      </Suspense>
    </div>
  );
}
