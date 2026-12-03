"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { displayPhone } from "@/lib/batches";
import { todayIST } from "@/lib/dates";
import type { AttendanceMark, BatchMember, ClassAssignment, FeeKind, FeePayment, TrainingBatch } from "@/lib/types";
import { audienceTheme, dayLabel, rupees } from "@/components/admin/desk-charts";

const field = "mt-1 h-11 w-full rounded-xl border border-black/10 bg-white/80 px-3 text-sm text-[#14211c] outline-none [color-scheme:light]";

export function PersonBoard({
  member,
  batch,
  batches,
  marks,
  fees,
  assignments,
}: {
  member: BatchMember;
  batch: TrainingBatch;
  batches: TrainingBatch[];
  marks: AttendanceMark[];
  fees: FeePayment[];
  assignments: ClassAssignment[];
}) {
  const router = useRouter();
  const theme = audienceTheme[batch.learnerType];
  const today = todayIST();
  const [error, setError] = useState("");
  const [pending, setPending] = useState("");
  const [amount, setAmount] = useState("");
  const [kind, setKind] = useState<FeeKind>("upi");
  const [paidOn, setPaidOn] = useState(today);
  const [note, setNote] = useState("");
  const [editing, setEditing] = useState(false);
  const [feeEdit, setFeeEdit] = useState<{ id: string; amount: string; kind: FeeKind; paidOn: string; note: string } | null>(null);
  const [editForm, setEditForm] = useState({ fullName: member.fullName, phone: member.phone, email: member.email, note: member.note, batchId: member.batchId });
  const present = marks.filter((mark) => mark.status === "present").length;
  const late = marks.filter((mark) => mark.status === "late").length;
  const absent = marks.filter((mark) => mark.status === "absent").length;
  const leave = marks.filter((mark) => mark.status === "leave").length;
  const counted = present + late + absent + leave;
  const attendanceRate = counted ? Math.round(((present + late) / counted) * 100) : null;
  const todayMark = marks.find((mark) => mark.date === today)?.status;
  const collected = fees.reduce((sum, fee) => sum + fee.amount, 0);
  const lastFee = [...fees].sort((a, b) => b.paidOn.localeCompare(a.paidOn))[0];
  const handedIn = assignments.filter((item) => item.status === "submitted" || item.status === "reviewed").length;
  const handedRate = assignments.length ? Math.round((handedIn / assignments.length) * 100) : null;

  async function savePerson(event: React.FormEvent) {
    event.preventDefault();
    setPending("edit");
    setError("");
    const response = await fetch(`/api/v1/admin/batches/${batch.id}/members/${member.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editForm),
    });
    const data = (await response.json()) as { ok?: boolean; error?: string; fields?: Record<string, string>; member?: BatchMember };
    setPending("");
    if (!response.ok || !data.ok || !data.member) {
      setError(data.fields ? Object.values(data.fields)[0] || data.error || "Check the details." : data.error || "Check the details.");
      return;
    }
    setEditing(false);
    if (data.member.batchId !== batch.id) {
      router.push(`/admin/people/${member.id}`);
    }
    router.refresh();
  }

  async function pay(event: React.FormEvent) {
    event.preventDefault();
    setPending("pay");
    setError("");
    const response = await fetch("/api/v1/admin/fees", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ batchId: batch.id, memberId: member.id, amount: Number(amount), kind, paidOn, note }),
    });
    const data = (await response.json()) as { ok?: boolean; error?: string };
    setPending("");
    if (!response.ok || !data.ok) {
      setError(data.error || "Could not save the payment.");
      return;
    }
    setAmount("");
    setNote("");
    router.refresh();
  }

  async function saveFee(event: React.FormEvent) {
    event.preventDefault();
    if (!feeEdit) return;
    setPending(`fee-${feeEdit.id}`);
    setError("");
    const response = await fetch(`/api/v1/admin/fees/${feeEdit.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: Number(feeEdit.amount), kind: feeEdit.kind, paidOn: feeEdit.paidOn, note: feeEdit.note }),
    });
    const data = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    setPending("");
    if (!response.ok || !data.ok) {
      setError(data.error || "Could not change the payment.");
      return;
    }
    setFeeEdit(null);
    router.refresh();
  }

  async function removeFee(fee: FeePayment) {
    if (!window.confirm(`Delete the ${rupees(fee.amount)} payment of ${dayLabel(fee.paidOn)}? If it was entered in Cash & Bank, that entry is removed too.`)) return;
    setPending(`fee-${fee.id}`);
    setError("");
    const response = await fetch(`/api/v1/admin/fees/${fee.id}`, { method: "DELETE" });
    const data = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    setPending("");
    if (!response.ok || !data.ok) {
      setError(data.error || "Could not delete the payment.");
      return;
    }
    if (feeEdit?.id === fee.id) setFeeEdit(null);
    router.refresh();
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2 text-sm">
        <Link href={batch.learnerType === "student" ? "/admin/students" : "/admin/professionals"} className="rounded-xl border border-[var(--desk-line)] bg-[var(--desk-card)] px-3 py-2">{theme.title}</Link>
        <Link href="/admin/attendance" className="rounded-xl border border-[var(--desk-line)] bg-[var(--desk-card)] px-3 py-2">Attendance</Link>
        <Link href="/admin/assignments" className="rounded-xl border border-[var(--desk-line)] bg-[var(--desk-card)] px-3 py-2">Assignments</Link>
        <Link href="/admin/cash" className="rounded-xl border border-[var(--desk-line)] bg-[var(--desk-card)] px-3 py-2">Payments</Link>
      </div>
      <header className="overflow-hidden rounded-3xl text-white" style={{ background: theme.band }}>
        <div className="px-5 py-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold tracking-[0.16em] uppercase">{theme.noun} · {batch.name}</p>
              <h1 className="mt-1 text-3xl font-semibold">{member.fullName}</h1>
              <p className="mt-2 text-sm text-white/85">{displayPhone(member.phone) || "No phone"}{member.email ? ` · ${member.email}` : ""}{member.note ? ` · ${member.note}` : ""}</p>
            </div>
            <div className="flex shrink-0 gap-2">
              <button type="button" onClick={() => setEditing((value) => !value)} className="h-10 rounded-xl bg-white px-3 text-sm font-medium" style={{ color: theme.from }}>{editing ? "Close" : "Edit"}</button>
            </div>
          </div>
          <p className="mt-3 text-sm">Today {todayMark || "not marked yet"} · {rupees(collected)} collected</p>
        </div>
      </header>
      {editing ? (
        <form onSubmit={savePerson} className="grid gap-3 rounded-3xl p-4 sm:grid-cols-2" style={{ background: theme.wash, color: theme.from }}>
          <label className="text-sm">Name<input value={editForm.fullName} onChange={(event) => setEditForm({ ...editForm, fullName: event.target.value })} className={field} /></label>
          <label className="text-sm">Phone<input value={editForm.phone} onChange={(event) => setEditForm({ ...editForm, phone: event.target.value })} className={field} /></label>
          <label className="text-sm">Email<input value={editForm.email} onChange={(event) => setEditForm({ ...editForm, email: event.target.value })} className={field} /></label>
          <label className="text-sm">Note<input value={editForm.note} onChange={(event) => setEditForm({ ...editForm, note: event.target.value })} className={field} /></label>
          <label className="text-sm">Batch
            <select value={editForm.batchId} onChange={(event) => setEditForm({ ...editForm, batchId: event.target.value })} className={field}>
              {batches.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <button type="submit" disabled={pending !== ""} className="h-11 self-end rounded-xl text-sm font-medium text-white disabled:opacity-60" style={{ background: theme.from }}>{pending === "edit" ? "Saving…" : "Save details"}</button>
        </form>
      ) : null}
      {error ? <p className="text-sm text-red-300">{error}</p> : null}
      <div className="grid gap-3 sm:grid-cols-3">
        <Summary
          label="Attendance"
          value={attendanceRate === null ? "—" : `${attendanceRate}%`}
          detail={counted ? `${present + late} of ${counted} classes · ${absent} absent${leave ? ` · ${leave} leave` : ""}` : "No classes marked yet"}
          rate={attendanceRate}
          color="#10b981"
          href={`/admin/attendance?batch=${batch.id}`}
          action="View in register"
        />
        <Summary
          label="Assignments"
          value={handedRate === null ? "—" : `${handedIn} of ${assignments.length}`}
          detail={assignments.length ? `${handedRate}% handed in · ${assignments.length - handedIn} pending` : "Nothing assigned yet"}
          rate={handedRate}
          color="#3b82f6"
          href={`/admin/assignments?student=${member.id}`}
          action="View history"
        />
        <Summary
          label="Fees paid"
          value={rupees(collected)}
          detail={lastFee ? `${fees.length} ${fees.length === 1 ? "payment" : "payments"} · last ${dayLabel(lastFee.paidOn)}` : "No payment recorded yet"}
          color={theme.to}
          href="#payments"
          action="Add or edit below"
        />
      </div>
      <section id="payments" className="scroll-mt-4 rounded-3xl p-4" style={{ background: theme.wash, color: theme.from }}>
        <h2 className="text-lg font-semibold">Payments</h2>
        <form onSubmit={pay} className="mt-3 grid gap-3 rounded-2xl bg-white/75 p-4 sm:grid-cols-2">
          <label className="text-sm">Amount<input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="numeric" className={field} /></label>
          <label className="text-sm">Paid by<select value={kind} onChange={(event) => setKind(event.target.value as FeeKind)} className={field}><option value="cash">Cash</option><option value="bank">Bank</option><option value="upi">UPI</option></select></label>
          <label className="text-sm">Paid on<input type="date" value={paidOn} onChange={(event) => setPaidOn(event.target.value)} className={field} /></label>
          <label className="text-sm">Note<input value={note} onChange={(event) => setNote(event.target.value)} className={field} /></label>
          <button type="submit" disabled={pending !== ""} className="h-11 rounded-xl text-sm font-medium text-white disabled:opacity-60 sm:col-span-2 sm:w-fit sm:px-5" style={{ background: theme.from }}>{pending === "pay" ? "Saving…" : "Record payment"}</button>
        </form>
        <ul className="mt-3 grid gap-2">
          {fees.length === 0 ? <li className="rounded-2xl bg-white/75 px-3 py-4 text-sm">No payment recorded yet.</li> : null}
          {[...fees].sort((a, b) => b.paidOn.localeCompare(a.paidOn) || b.createdAt.localeCompare(a.createdAt)).map((fee) => (
            feeEdit?.id === fee.id ? (
              <li key={fee.id} className="rounded-2xl bg-white/90 p-3 text-sm ring-2" style={{ ["--tw-ring-color" as string]: theme.from }}>
                <form onSubmit={saveFee} className="grid gap-3 sm:grid-cols-2">
                  <label className="text-sm">Amount<input autoFocus value={feeEdit.amount} onChange={(event) => setFeeEdit({ ...feeEdit, amount: event.target.value })} inputMode="numeric" className={field} /></label>
                  <label className="text-sm">Paid by<select value={feeEdit.kind} onChange={(event) => setFeeEdit({ ...feeEdit, kind: event.target.value as FeeKind })} className={field}><option value="cash">Cash</option><option value="bank">Bank</option><option value="upi">UPI</option></select></label>
                  <label className="text-sm">Paid on<input type="date" value={feeEdit.paidOn} onChange={(event) => setFeeEdit({ ...feeEdit, paidOn: event.target.value })} className={field} /></label>
                  <label className="text-sm">Note<input value={feeEdit.note} onChange={(event) => setFeeEdit({ ...feeEdit, note: event.target.value })} className={field} /></label>
                  <span className="flex gap-2 sm:col-span-2">
                    <button type="submit" disabled={pending !== ""} className="h-10 rounded-xl px-4 text-sm font-medium text-white disabled:opacity-60" style={{ background: theme.from }}>{pending === `fee-${fee.id}` ? "Saving…" : "Save changes"}</button>
                    <button type="button" onClick={() => setFeeEdit(null)} className="h-10 rounded-xl border border-black/10 bg-white px-4 text-sm">Cancel</button>
                  </span>
                </form>
              </li>
            ) : (
              <li key={fee.id} className="flex items-center gap-3 rounded-2xl bg-white/80 px-3 py-2 text-sm">
                <span className="min-w-0 flex-1">{dayLabel(fee.paidOn)} · {fee.kind.toUpperCase()}{fee.note ? ` · ${fee.note}` : ""}</span>
                <span className="font-medium">{rupees(fee.amount)}</span>
                <span className="flex gap-1">
                  <button
                    type="button"
                    disabled={pending !== ""}
                    onClick={() => { setError(""); setFeeEdit({ id: fee.id, amount: String(fee.amount), kind: fee.kind, paidOn: fee.paidOn, note: fee.note }); }}
                    aria-label={`Edit the ${rupees(fee.amount)} payment of ${dayLabel(fee.paidOn)}`}
                    title="Edit"
                    className="grid size-8 place-items-center rounded-lg bg-white shadow-sm"
                    style={{ color: theme.from }}
                  >
                    <Pencil className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={pending !== ""}
                    onClick={() => void removeFee(fee)}
                    aria-label={`Delete the ${rupees(fee.amount)} payment of ${dayLabel(fee.paidOn)}`}
                    title="Delete"
                    className="grid size-8 place-items-center rounded-lg bg-[#fee2e2] text-[#b91c1c] shadow-sm"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </span>
              </li>
            )
          ))}
        </ul>
      </section>
    </div>
  );
}

function Summary({
  label,
  value,
  detail,
  rate,
  color,
  href,
  action,
}: {
  label: string;
  value: string;
  detail: string;
  rate?: number | null;
  color: string;
  href: string;
  action: string;
}) {
  return (
    <Link href={href} className="group rounded-3xl border border-[var(--desk-line)] bg-[var(--desk-card)] p-4 text-[var(--desk-text)] transition hover:-translate-y-0.5 hover:shadow-lg">
      <p className="text-xs font-semibold tracking-[0.14em] text-[var(--desk-muted)] uppercase">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {rate !== undefined ? (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full" style={{ background: "color-mix(in srgb, currentColor 10%, transparent)" }}>
          <div className="h-full rounded-full" style={{ width: `${rate ?? 0}%`, background: color }} />
        </div>
      ) : null}
      <p className="mt-2 text-sm text-[var(--desk-muted)]">{detail}</p>
      <p className="mt-2 text-sm font-medium" style={{ color }}>{action} <span className="inline-block transition group-hover:translate-x-0.5">→</span></p>
    </Link>
  );
}
