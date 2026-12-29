import type { Metadata } from "next";
import { CheckInForm } from "@/components/CheckInForm";
import { requireStaffPage } from "@/lib/staff";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Check-in" };

export default async function CheckInPage({ searchParams }: { searchParams: Promise<{ code?: string | string[] }> }) {
  const { code } = await searchParams;
  const scanned = typeof code === "string" && /^[0-9A-F]{10}$/i.test(code) ? code.toUpperCase() : "";
  await requireStaffPage(scanned ? `/staff/check-in?code=${scanned}` : "/staff/check-in");
  return (
    <div className="max-w-lg">
      <h1 className="text-3xl font-bold sm:text-4xl">Check-in</h1>
      <p className="mt-2 text-muted">Scan a ticket with your phone camera to open this page with the code filled in, or type the code.</p>
      <CheckInForm key={scanned} scanned={scanned} />
    </div>
  );
}
