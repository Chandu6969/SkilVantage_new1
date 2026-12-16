"use client";

import { CalendarClock, CalendarPlus, Pencil, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { PromiseState } from "@/lib/fee-dues";
import type { FeePromise } from "@/lib/types";

function niceDay(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!)).toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short", timeZone: "UTC" });
}

const stateLook: Record<Exclude<PromiseState, "kept">, { label: string; className: string }> = {
  today: { label: "Pays today", className: "bg-rose-500/15 text-rose-300 ring-1 ring-rose-400/40" },
  overdue: { label: "Promise missed", className: "bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/40" },
  upcoming: { label: "Will pay", className: "bg-sky-500/15 text-sky-300 ring-1 ring-sky-400/30" },
};

/** "Will pay on" for one learner: set a date, see it as a chip, add it to the calendar, or clear it. */
export function FeePromiseControl({
  memberId,
  promise,
  state,
  today,
  calendarHref,
}: {
  memberId: string;
  promise: FeePromise | null;
  state: PromiseState | null;
  today: string;
  calendarHref: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [payOn, setPayOn] = useState(promise?.payOn || "");
  const [amount, setAmount] = useState(promise?.amount ? String(promise.amount) : "");
  const [note, setNote] = useState(promise?.note || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!payOn) {
      setError("Choose the day.");
      return;
    }
    setBusy(true);
    setError("");
    const response = await fetch("/api/v1/admin/fee-promises", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memberId, payOn, amount: Number(amount) || 0, note }),
    });
    const data = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    setBusy(false);
    if (!response.ok || !data.ok) {
      setError(data.error || "Could not save. Try again.");
      return;
    }
    setOpen(false);
    router.refresh();
  }

  async function clear() {
    if (!promise) return;
    setBusy(true);
    await fetch(`/api/v1/admin/fee-promises?id=${encodeURIComponent(promise.id)}`, { method: "DELETE" });
    setBusy(false);
    setPayOn("");
    setAmount("");
    setNote("");
    router.refresh();
  }

  if (open) {
    return (
      <form onSubmit={save} className="flex w-full flex-wrap items-end gap-2 rounded-xl border border-[var(--desk-line)] bg-[var(--desk-card-2)] p-2.5 text-xs">
        <label className="grid gap-1">
          <span className="text-[var(--desk-muted)]">Will pay on</span>
          <input type="date" required min={today} value={payOn} onChange={(event) => setPayOn(event.target.value)} className="h-9 rounded-lg border border-[var(--desk-line)] bg-[var(--desk-card)] px-2 text-sm" />
        </label>
        <label className="grid gap-1">
          <span className="text-[var(--desk-muted)]">Amount (optional)</span>
          <input inputMode="numeric" value={amount} onChange={(event) => setAmount(event.target.value.replace(/\D/g, ""))} placeholder="₹" className="h-9 w-24 rounded-lg border border-[var(--desk-line)] bg-[var(--desk-card)] px-2 text-sm" />
        </label>
        <label className="grid min-w-40 flex-1 gap-1">
          <span className="text-[var(--desk-muted)]">Note (optional)</span>
          <input value={note} maxLength={200} onChange={(event) => setNote(event.target.value)} placeholder="e.g. after salary" className="h-9 rounded-lg border border-[var(--desk-line)] bg-[var(--desk-card)] px-2 text-sm" />
        </label>
        <div className="flex gap-2">
          <button type="submit" disabled={busy} className="h-9 rounded-lg bg-[#14967c] px-3 font-semibold text-white disabled:opacity-60">{busy ? "Saving…" : "Save"}</button>
          <button type="button" onClick={() => setOpen(false)} className="h-9 rounded-lg border border-[var(--desk-line)] px-3">Cancel</button>
        </div>
        {error ? <p className="w-full text-rose-400">{error}</p> : null}
      </form>
    );
  }

  if (promise && state && state !== "kept") {
    const look = stateLook[state];
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold ${look.className}`} title={promise.note || undefined}>
          <CalendarClock className="size-3.5" aria-hidden="true" />
          {look.label} {state === "today" ? "" : niceDay(promise.payOn)}
          {promise.amount ? ` · ₹${promise.amount.toLocaleString("en-IN")}` : ""}
        </span>
        <a href={calendarHref} target="_blank" rel="noreferrer" title="Add a reminder to Google Calendar" aria-label="Add to calendar" className="grid size-9 place-items-center rounded-lg border border-[var(--desk-line)] hover:bg-white/5"><CalendarPlus className="size-3.5" /></a>
        <button type="button" onClick={() => setOpen(true)} title="Change date" aria-label="Change date" className="grid size-9 place-items-center rounded-lg border border-[var(--desk-line)] hover:bg-white/5"><Pencil className="size-3.5" /></button>
        <button type="button" onClick={() => void clear()} disabled={busy} title="Clear reminder" aria-label="Clear reminder" className="grid size-9 place-items-center rounded-lg border border-[var(--desk-line)] hover:bg-white/5"><X className="size-3.5" /></button>
      </div>
    );
  }

  return (
    <button type="button" onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--desk-line)] px-3 text-xs font-medium hover:bg-white/5">
      <CalendarClock className="size-3.5" aria-hidden="true" /> Will pay on…
    </button>
  );
}
