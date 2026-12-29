"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { requestJson } from "@/lib/client";
import { ConfirmButton } from "./ConfirmButton";

export function DeleteEventButton({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const remove = useMutation({
    mutationFn: () => requestJson(`/api/staff/events/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success(`${title} was deleted.`);
      router.refresh();
    },
    onError: (error) => toast.error(error.message),
  });
  return (
    <ConfirmButton
      title={`Delete ${title}?`}
      description="This also removes its past bookings and its waitlist. You cannot undo this."
      confirmLabel="Delete event"
      label={`Delete ${title}`}
      disabled={remove.isPending || remove.isSuccess}
      onConfirm={() => remove.mutate()}
    >
      Delete
    </ConfirmButton>
  );
}
