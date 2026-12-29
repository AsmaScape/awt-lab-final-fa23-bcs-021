"use client";

import { Footer } from "@/components/Footer";
import "./globals.css";

/** Last resort: replaces the root layout when the layout itself fails, so it brings its own footer. */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body className="flex min-h-dvh flex-col">
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-12 sm:px-6" role="alert">
          <h1 className="text-3xl font-bold">Something went wrong</h1>
          <p className="mt-2 text-muted">Please try again. If it keeps happening, come back in a few minutes.</p>
          <button type="button" onClick={() => reset()} className="btn mt-6">
            Try again
          </button>
        </main>
        <Footer />
      </body>
    </html>
  );
}
