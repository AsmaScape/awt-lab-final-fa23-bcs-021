import type { Metadata } from "next";
import { RegisterForm } from "@/components/RegisterForm";

export const metadata: Metadata = { title: "Create account" };

export default function RegisterPage() {
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="text-3xl font-bold">Create a student account</h1>
      <p className="mt-2 text-muted">You can reserve seats as soon as you sign up.</p>
      <RegisterForm />
    </div>
  );
}
