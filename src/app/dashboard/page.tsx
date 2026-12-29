import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BookingsPanel } from "@/components/BookingsPanel";
import { authOptions } from "@/lib/auth";

export const metadata: Metadata = { title: "My bookings" };

type Props = { searchParams: Promise<{ event?: string | string[]; denied?: string }> };

// Server shell; the bookings themselves are a Client Component using TanStack Query
export default async function DashboardPage({ searchParams }: Props) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login?callbackUrl=/dashboard");
  const { event, denied } = await searchParams;

  return (
    <>
      <h1 className="text-3xl font-bold sm:text-4xl">My bookings</h1>
      {denied === "staff" && (
        <p role="alert" className="mt-4 rounded-lg bg-danger-soft p-3 text-danger">
          That page is only for staff accounts.
        </p>
      )}
      {session.user.role === "student" ? (
        <BookingsPanel defaultEventId={typeof event === "string" ? event : undefined} />
      ) : (
        <p className="panel mt-6 p-6">
          Only students make bookings.{" "}
          <Link href="/staff" className="font-medium text-brand underline">
            Manage student bookings
          </Link>
        </p>
      )}
    </>
  );
}
