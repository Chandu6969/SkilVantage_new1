"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Trash2 } from "lucide-react";

export function DeleteBatch({ id, name, count, back, light = false, icon = false }: { id: string; name: string; count: number; back: string; light?: boolean; icon?: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    const people = `${count} ${count === 1 ? "person" : "people"}`;
    const sure = window.confirm(`Delete ${name}? ${people} and their attendance, payments, and assignments in this batch will be removed.`);
    if (!sure) return;
    setPending(true);
    setError("");
    const response = await fetch(`/api/v1/admin/batches/${id}`, { method: "DELETE" });
    const data = (await response.json()) as { ok?: boolean; error?: string };
    setPending(false);
    if (!response.ok || !data.ok) {
      setError(data.error || "Could not delete this batch.");
      return;
    }
    router.push(back);
    router.refresh();
  }

  if (icon) {
    return (
      <span className="relative">
        <button
          type="button"
          disabled={pending}
          onClick={() => void remove()}
          aria-label={`Delete ${name}`}
          title="Delete"
          className="grid size-9 place-items-center rounded-lg bg-[#fee2e2] text-[#b91c1c] shadow-sm hover:bg-[#fecaca] disabled:opacity-60"
        >
          <Trash2 className="size-4" />
        </button>
        {error ? <span role="alert" className="absolute top-11 right-0 z-20 w-56 rounded-xl bg-white px-3 py-2 text-xs text-rose-700 shadow-xl">{error}</span> : null}
      </span>
    );
  }

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button type="button" disabled={pending} onClick={() => void remove()} className={`inline-flex h-9 items-center rounded-full border px-3 text-sm font-medium disabled:opacity-60 ${light ? "border-rose-200 bg-white text-rose-700" : "border-rose-400/70 text-rose-700"}`}>
        {pending ? "Deleting…" : "Delete"}
      </button>
      {error ? <span className="text-xs text-rose-700">{error}</span> : null}
    </span>
  );
}
