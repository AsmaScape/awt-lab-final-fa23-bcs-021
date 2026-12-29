"use client";

import { useRef, type ReactNode } from "react";

type Props = {
  children: ReactNode;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  disabled?: boolean;
  label?: string;
  className?: string;
};

/** A button that asks first. The native <dialog> handles focus, Escape and the backdrop. */
export function ConfirmButton({ children, title, description, confirmLabel, onConfirm, disabled, label, className = "btn-quiet px-3 text-sm" }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" aria-label={label} disabled={disabled} onClick={() => dialog.current?.showModal()} className={className}>
        {children}
      </button>
      <dialog ref={dialog} aria-label={title} className="m-auto w-[min(26rem,calc(100%-2rem))] rounded-xl border border-line bg-surface p-6 text-ink backdrop:bg-black/50">
        <h2 className="text-xl font-bold">{title}</h2>
        <p className="mt-2 text-muted">{description}</p>
        <form method="dialog" className="mt-6 flex flex-wrap justify-end gap-3">
          <button className="btn-quiet">Go back</button>
          <button className="btn" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </form>
      </dialog>
    </>
  );
}
