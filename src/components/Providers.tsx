"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SessionProvider } from "next-auth/react";
import { useState } from "react";
import { Toaster } from "sonner";
import { RequestError } from "@/lib/client";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 10_000,
            // A 4xx answer will not change on a retry; only retry network and server errors.
            retry: (count, error) => count < 1 && !(error instanceof RequestError && error.status < 500),
          },
        },
      }),
  );
  return (
    <SessionProvider>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      <Toaster position="top-center" toastOptions={{ style: { background: "var(--color-surface)", color: "var(--color-ink)", borderColor: "var(--color-line)", fontSize: "1rem" } }} />
    </SessionProvider>
  );
}
