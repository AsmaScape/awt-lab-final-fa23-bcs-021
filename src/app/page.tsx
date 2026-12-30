import Link from "next/link";

// SSG: rendered once at build time. Nothing here depends on the user or on live data.
export const dynamic = "force-static";

const steps = [
  { title: "Find an event", text: "Search seminars, workshops and contests by name, topic or venue." },
  { title: "Reserve seats", text: "Log in as a student and book up to 10 seats. If it is full, join the waitlist and get the next free seat." },
  { title: "Show your ticket", text: "Once staff confirm your booking, you get a QR ticket to scan at the door." },
];

export default function HomePage() {
  return (
    <>
      <section className="rounded-2xl bg-brand px-6 py-14 text-white sm:px-12 sm:py-20">
        <h1 className="max-w-2xl text-4xl leading-[1.05] font-bold sm:text-6xl">Save your seat at the next campus event</h1>
        <p className="mt-5 max-w-xl text-lg text-white/90">
          The booking service for events at COMSATS University Islamabad. See what is coming up, check how many seats are
          left, and reserve yours.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/resources" className="inline-flex min-h-12 items-center rounded-lg bg-marigold px-6 font-semibold text-night hover:bg-white">
            Browse events
          </Link>
          <Link href="/dashboard" prefetch={false} className="inline-flex min-h-12 items-center rounded-lg border border-white/50 px-6 font-semibold hover:bg-white hover:text-brand">
            My bookings
          </Link>
        </div>
        <p className="mt-5 text-white/90">
          New here?{" "}
          <Link href="/register" className="font-semibold text-white underline">
            Create a student account
          </Link>
          {" · "}
          <Link href="/login?as=staff" className="font-semibold text-white underline">
            Staff login
          </Link>
        </p>
      </section>

      <section className="mt-14">
        <h2 className="text-2xl font-bold">How it works</h2>
        <ol className="mt-5 grid gap-8 sm:grid-cols-3">
          {steps.map((step, i) => (
            <li key={step.title} className="border-t-2 border-link pt-4">
              <h3 className="text-lg font-semibold">
                {i + 1}. {step.title}
              </h3>
              <p className="mt-1 text-muted">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
