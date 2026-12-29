"use client";

import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { RequestError, requestJson } from "@/lib/client";
import type { Booking } from "@/lib/types";
import { useHydrated } from "@/lib/useHydrated";

/** The code is only filled in from the link; staff still press the button, so opening a link admits nobody. */
export function CheckInForm({ scanned }: { scanned: string }) {
  const hydrated = useHydrated();
  const [code, setCode] = useState(scanned);
  const checkIn = useMutation({
    mutationFn: (value: string) => requestJson<{ data: Booking }>("/api/staff/check-in", { method: "POST", body: { code: value } }),
    onSuccess: () => setCode(""),
  });
  const admitted = checkIn.data?.data;

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    checkIn.mutate(code.trim());
  }

  return (
    <>
      <form onSubmit={onSubmit} className="panel mt-6 p-5">
        <label htmlFor="code" className="label">
          Ticket code
        </label>
        <div className="flex gap-2">
          <input
            id="code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            required
            pattern="[0-9A-Fa-f]{10}"
            title="The 10-character code under the QR code"
            maxLength={10}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="field font-mono text-lg tracking-wider"
          />
          <button className="btn" disabled={!hydrated || checkIn.isPending}>
            {checkIn.isPending ? "Checking…" : "Admit"}
          </button>
        </div>
      </form>
      <div aria-live="assertive" className="mt-4">
        {admitted && (
          <div className="rounded-xl bg-ok-soft p-5 text-ok">
            <p className="font-display text-2xl font-bold">
              Admit {admitted.seats} {admitted.seats === 1 ? "person" : "people"}
            </p>
            <p className="mt-1">
              {admitted.studentName}, {admitted.eventTitle}
            </p>
          </div>
        )}
        {checkIn.isError && (
          <div className="rounded-xl bg-danger-soft p-5 text-danger">
            <p className="font-display text-2xl font-bold">Do not admit</p>
            <p className="mt-1">
              {checkIn.error instanceof RequestError && checkIn.error.status === 404 ? "There is no ticket with this code." : checkIn.error.message}
            </p>
          </div>
        )}
      </div>
    </>
  );
}
