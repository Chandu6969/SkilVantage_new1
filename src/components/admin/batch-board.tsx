"use client";

import { SearchField } from "@/components/admin/search-field";
import Link from "next/link";
import { Check, MessageCircle, Pencil, Printer, Search, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { rupees } from "@/components/admin/desk-charts";
import { MessageLibrary } from "@/components/admin/message-library";
import { batchLook, callHref, displayPhone, groupMessage, initials, personalize, whatsAppHref } from "@/lib/batches";
import type { MessageTemplate } from "@/lib/batches";
import { programChoices } from "@/lib/palette";
import type { AttendanceMark, BatchMember, ClassDayStatus, FeePayment, TrainingBatch } from "@/lib/types";

type Filter = "all" | "unsent" | "absent";

export function BatchBoard({ batch, members, batches, fees, today, todayMarks }: { batch: TrainingBatch; members: BatchMember[]; batches: TrainingBatch[]; fees: FeePayment[]; today: string; todayMarks: AttendanceMark[] }) {
  const router = useRouter();
  const [rows, setRows] = useState(members);
  const [draft, setDraft] = useState("");
  const [active, setActive] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [form, setForm] = useState({ fullName: "", phone: "", branch: "", batchId: batch.id });
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(members.length === 0);
  const [editing, setEditing] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ fullName: "", phone: "", email: "", note: "", batchId: batch.id });
  const [attendance, setAttendance] = useState<Record<string, ClassDayStatus>>(() => {
    const map: Record<string, ClassDayStatus> = {};
    for (const mark of todayMarks) map[mark.memberId] = mark.status;
    return map;
  });
  const noun = batch.learnerType === "student" ? "student" : "professional";
  const look = batchLook(batch);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (filter === "unsent" && row.messaged) return false;
      if (filter === "absent" && !row.absentToday) return false;
      if (!needle) return true;
      // Name: every word typed must appear in the name ("sri div" finds "Divya Sri").
      const name = row.fullName.toLowerCase().replace(/\s+/g, " ");
      if (needle.split(/\s+/).every((word) => name.includes(word))) return true;
      // Number: only when digits were typed, otherwise an empty number matches everyone.
      const digits = needle.replace(/\D/g, "");
      return digits.length > 0 && row.phone.replace(/\D/g, "").includes(digits);
    });
  }, [filter, query, rows]);

  const sent = rows.filter((row) => row.messaged).length;

  function applyTemplate(template: MessageTemplate) {
    setActive(template.id);
    setDraft(template.text);
  }

  async function patch(id: string, body: { messaged?: boolean; absentToday?: boolean }) {
    const response = await fetch(`/api/v1/admin/batches/${batch.id}/members/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) return false;
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...body } : row)));
    return true;
  }

  function openChat(member: BatchMember, markSent: boolean) {
    const href = whatsAppHref(member.phone, personalize(draft, member.fullName));
    if (!href) {
      setError("That phone number cannot open WhatsApp.");
      return;
    }
    window.open(href, "_blank", "noopener,noreferrer");
    if (markSent && !member.messaged) void patch(member.id, { messaged: true });
  }

  function openNext() {
    const next = visible.find((row) => !row.messaged) || rows.find((row) => !row.messaged);
    if (!next) {
      setNotice(rows.length ? "Everyone in this batch is already marked sent." : `Add a ${noun} before opening a chat.`);
      return;
    }
    setNotice("");
    openChat(next, true);
  }

  function shareMessage() {
    const text = groupMessage(draft);
    const href = text ? `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}` : "https://api.whatsapp.com/send";
    window.open(href, "_blank", "noopener,noreferrer");
  }

  function clearMessage() {
    setDraft("");
    setActive("");
  }

  async function copyMessage() {
    const sample = rows[0] ? personalize(draft, rows[0].fullName) : draft;
    try {
      await navigator.clipboard.writeText(sample);
      setNotice(rows[0] ? "Copied with the first name in this batch." : "Copied. {name} stays until a person is added.");
    } catch {
      setNotice("Copy was blocked by the browser.");
    }
  }

  async function resetSent() {
    const response = await fetch(`/api/v1/admin/batches/${batch.id}/reset`, { method: "POST" });
    if (!response.ok) {
      setError("The sent marks could not be cleared.");
      return;
    }
    setRows((current) => current.map((row) => ({ ...row, messaged: false })));
    setNotice("Sent marks cleared for this batch.");
  }

  async function markToday(member: BatchMember, status: string) {
    const allowed = status === "present" || status === "absent" || status === "leave" || status === "late";
    if (status !== "" && !allowed) return;
    const previous = attendance[member.id];
    setAttendance((current) => {
      const next = { ...current };
      if (status === "") delete next[member.id];
      else next[member.id] = status as ClassDayStatus;
      return next;
    });
    setError("");
    const response = await fetch("/api/v1/admin/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ batchId: batch.id, memberId: member.id, date: today, status }),
    });
    const data = (await response.json()) as { ok?: boolean; error?: string };
    if (!response.ok || !data.ok) {
      setAttendance((current) => {
        const next = { ...current };
        if (previous) next[member.id] = previous;
        else delete next[member.id];
        return next;
      });
      setError(data.error || "Could not save attendance.");
      return;
    }
    await patch(member.id, { absentToday: status === "absent" });
    router.refresh();
  }

  async function sendBack(member: BatchMember) {
    const sure = window.confirm(`Remove ${member.fullName} from ${batch.name}? They will show up again in Registrations.`);
    if (!sure) return;
    setError("");
    const response = await fetch(`/api/v1/admin/batches/${batch.id}/members/${member.id}`, { method: "DELETE" });
    const data = (await response.json()) as { ok?: boolean; error?: string };
    if (!response.ok || !data.ok) {
      setError(data.error || "Could not return this person to Registrations.");
      return;
    }
    setRows((current) => current.filter((row) => row.id !== member.id));
    setNotice(`${member.fullName} is back in Registrations.`);
    router.refresh();
  }

  function startEdit(member: BatchMember) {
    setEditing(member.id);
    setEditForm({ fullName: member.fullName, phone: member.phone, email: member.email, note: member.note, batchId: member.batchId });
    setError("");
  }

  async function saveEdit(event: React.FormEvent, member: BatchMember) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const response = await fetch(`/api/v1/admin/batches/${batch.id}/members/${member.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editForm),
    });
    const data = (await response.json()) as { ok?: boolean; error?: string; fields?: Record<string, string>; member?: BatchMember };
    setSaving(false);
    if (!response.ok || !data.ok || !data.member) {
      setError(data.fields ? Object.values(data.fields)[0] || data.error || "Check the details." : data.error || "Check the details.");
      return;
    }
    if (data.member.batchId !== batch.id) {
      setRows((current) => current.filter((row) => row.id !== member.id));
      setNotice(`${data.member.fullName} moved to ${batches.find((item) => item.id === data.member?.batchId)?.name || "the other batch"}.`);
    } else {
      setRows((current) => current.map((row) => (row.id === member.id ? data.member! : row)).sort((a, b) => a.fullName.localeCompare(b.fullName)));
      setNotice(`${data.member.fullName} updated.`);
    }
    setEditing(null);
    router.refresh();
  }

  async function addPerson(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const response = await fetch(`/api/v1/admin/batches/${batch.id}/members`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName: form.fullName, phone: form.phone, email: "", note: form.branch }),
    });
    const data = (await response.json()) as { ok?: boolean; error?: string; fields?: Record<string, string>; member?: BatchMember };
    setSaving(false);
    if (!response.ok || !data.ok || !data.member) {
      setError(data.fields ? Object.values(data.fields)[0] || data.error || "Check the details." : data.error || "Check the details.");
      return;
    }
    if (data.member.batchId === batch.id) {
      setRows((current) => [...current, data.member!].sort((a, b) => a.fullName.localeCompare(b.fullName)));
    }
    const target = batches.find((item) => item.id === data.member?.batchId)?.name || batch.name;
    setForm({ fullName: "", phone: "", branch: "", batchId: batch.id });
    setNotice(`${data.member.fullName} added to ${target}.`);
    router.refresh();
  }

  return (
    <div className="mt-4 grid gap-4">
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <section className="rounded-2xl border border-[var(--desk-line)] bg-[var(--desk-card)] p-4">
        <p className="text-xs tracking-[0.16em] text-[var(--desk-muted)]">MESSAGE</p>
        <MessageLibrary active={active} onApply={applyTemplate} tone={look.from} accent={look.to} />
        <div className="desk-composer relative mt-4" style={{ background: `linear-gradient(135deg, ${look.from}, ${look.to})` }}>
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Type a message, or leave this empty to just open the WhatsApp chat…"
          />
          <span className="absolute right-3 bottom-3 flex items-center gap-2">
            <button type="button" onClick={clearMessage} className="h-9 rounded-full border border-white/15 bg-[#24312d] px-3 text-sm text-white/85">Clear</button>
            <button type="button" onClick={shareMessage} className="h-9 rounded-full px-4 text-sm font-medium text-white" style={{ background: look.from }}>Share</button>
          </span>
        </div>
        <p className="mt-2 text-xs text-[var(--desk-muted)]">Use {"{name}"} to insert each {noun}&apos;s name. Share opens WhatsApp so you can pick a group. Leave the box empty to open the chat without any text.</p>
        <button type="button" onClick={openNext} className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl font-medium text-white" style={{ background: `linear-gradient(90deg, ${look.from}, ${look.to})` }}>
          Open next unsent
        </button>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <button type="button" onClick={() => void copyMessage()} className="h-11 rounded-xl border border-[var(--desk-line)] text-sm">Copy message</button>
          <button type="button" onClick={() => void resetSent()} className="h-11 rounded-xl border border-[var(--desk-line)] text-sm">Reset sent</button>
        </div>
        {notice ? <p className="mt-3 text-sm" style={{ color: look.to }}>{notice}</p> : null}
        {error ? <p className="mt-3 text-sm text-red-300">{error}</p> : null}
      </section>

      <section className="flex flex-col rounded-2xl border border-[var(--desk-line)] bg-[var(--desk-card)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-xs tracking-[0.16em] text-[var(--desk-muted)]">
            {batch.learnerType === "student" ? "STUDENTS" : "PROFESSIONALS"}
            <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-normal" style={{ background: `${look.to}26`, color: look.to }}>{sent} of {rows.length} messaged</span>
          </p>
          <div className="flex rounded-full bg-[var(--desk-card-2)] p-0.5 text-xs">
            {(["all", "unsent", "absent"] as const).map((item) => (
              <button key={item} type="button" aria-pressed={filter === item} onClick={() => setFilter(item)} className={`rounded-full px-3 py-1.5 font-medium ${filter === item ? "bg-white/15 text-[var(--desk-text)]" : "text-[var(--desk-muted)]"}`}>
                {item === "all" ? "All" : item === "unsent" ? "Not messaged" : "Absent today"}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full" style={{ width: rows.length ? `${(sent / rows.length) * 100}%` : "0%", background: `linear-gradient(90deg, ${look.from}, ${look.to})` }} />
        </div>
        <div className="mt-3 text-[var(--desk-text)]">
          <SearchField
            value={query}
            onChange={setQuery}
            label={`Search ${noun}s`}
            placeholder={`Search ${noun} name or number…`}
            leading={<Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[var(--desk-muted)]" />}
            className="h-11 w-full rounded-xl border border-[var(--desk-line)] bg-[var(--desk-card-2)] pl-9 text-sm outline-none focus:border-[var(--desk-muted)]"
          />
        </div>
        <ul className="mt-3 grid max-h-[26rem] gap-2 overflow-y-auto pr-1">
          {visible.length === 0 ? (
            <li className="rounded-xl border border-dashed border-[var(--desk-line)] px-4 py-6 text-center text-sm text-[var(--desk-muted)]">
              {rows.length === 0 ? `No ${noun}s yet.` : "Nothing matches this filter."}
            </li>
          ) : visible.map((member) => (
            <li key={member.id} className="flex items-center gap-3 rounded-xl border border-[var(--desk-line)] bg-[var(--desk-card-2)] px-3 py-2">
              <span className="grid size-10 shrink-0 place-items-center rounded-full text-sm font-semibold text-white" style={{ background: `linear-gradient(150deg, ${look.from}, ${look.to})` }}>{initials(member.fullName)}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{member.fullName}</span>
                <span className="block truncate text-xs text-[var(--desk-muted)]">{displayPhone(member.phone)}</span>
              </span>
              <button
                type="button"
                onClick={() => openChat(member, true)}
                aria-label={`WhatsApp ${member.fullName}`}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold"
                style={member.messaged ? { background: look.to, borderColor: look.to, color: "#fff" } : { borderColor: look.to, color: look.to }}
              >
                {member.messaged ? <Check className="size-3.5" /> : <MessageCircle className="size-3.5" />}
                {member.messaged ? "Sent" : "WhatsApp"}
              </button>
            </li>
          ))}
        </ul>
      </section>
      </div>

      <section className="rounded-2xl border border-[var(--desk-line)] bg-[var(--desk-card)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs tracking-[0.16em] text-[var(--desk-muted)]">{batch.learnerType === "student" ? "STUDENT CARDS" : "PROFESSIONAL CARDS"}</p>
            <p className="mt-1 text-sm text-[var(--desk-muted)]">Attendance, payment, and edit for each {noun}. The search and filter above apply here too.</p>
          </div>
          <button type="button" onClick={() => setShowForm((value) => !value)} className="h-10 rounded-xl px-4 text-sm text-white" style={{ background: look.from }}>
            {showForm ? "Close form" : `Add ${noun}`}
          </button>
        </div>
        {showForm ? (
          <form onSubmit={addPerson} className="mt-4 grid gap-3 rounded-xl border border-[var(--desk-line)] bg-[var(--desk-card-2)] p-3">
            <p className="text-sm font-medium">Add {noun} details to {batch.name}</p>
            <input required value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} placeholder="Full name" className="h-11 rounded-xl border border-[var(--desk-line)] bg-transparent px-3" />
            <input required value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder="Phone number" inputMode="tel" className="h-11 rounded-xl border border-[var(--desk-line)] bg-transparent px-3" />
            <select value={form.branch} onChange={(event) => setForm({ ...form, branch: event.target.value })} aria-label="Branch" className="h-11 rounded-xl border border-[var(--desk-line)] bg-transparent px-3">
              <option value="">Choose branch</option>
              {branchOptions(form.branch).map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
            <button type="submit" disabled={saving} className="h-11 rounded-xl text-sm text-white disabled:opacity-60" style={{ background: look.from }}>{saving ? "Saving…" : `Save ${noun}`}</button>
          </form>
        ) : null}
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.length === 0 ? (
            <li className="rounded-3xl border border-dashed border-[var(--desk-line)] px-4 py-8 text-center text-sm text-[var(--desk-muted)] sm:col-span-2">
              {rows.length === 0 ? `No ${noun}s yet. Add the first name and phone when you have them.` : "Nothing matches this filter."}
            </li>
          ) : visible.map((member, index) => editing === member.id ? (
            <li key={member.id} className="rounded-xl bg-[var(--desk-card-2)] px-3 py-3">
              <form onSubmit={(event) => void saveEdit(event, member)} className="grid gap-2">
                <p className="text-sm font-medium">Edit {member.fullName}</p>
                <input required value={editForm.fullName} onChange={(event) => setEditForm({ ...editForm, fullName: event.target.value })} placeholder="Full name" className="h-11 rounded-xl border border-[var(--desk-line)] bg-transparent px-3" />
                <input required value={editForm.phone} onChange={(event) => setEditForm({ ...editForm, phone: event.target.value })} placeholder="Phone number" inputMode="tel" className="h-11 rounded-xl border border-[var(--desk-line)] bg-transparent px-3" />
                <select value={editForm.note} onChange={(event) => setEditForm({ ...editForm, note: event.target.value })} aria-label="Branch" className="h-11 rounded-xl border border-[var(--desk-line)] bg-transparent px-3">
                  <option value="">Choose branch</option>
                  {branchOptions(editForm.note).map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
                <select value={editForm.batchId} onChange={(event) => setEditForm({ ...editForm, batchId: event.target.value })} className="h-11 rounded-xl border border-[var(--desk-line)] bg-transparent px-3">
                  {batches.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
                <span className="flex gap-2">
                  <button type="submit" disabled={saving} className="h-10 rounded-xl px-4 text-sm text-white disabled:opacity-60" style={{ background: look.from }}>{saving ? "Saving…" : "Save"}</button>
                  <button type="button" onClick={() => setEditing(null)} className="h-10 rounded-xl border border-[var(--desk-line)] px-4 text-sm">Cancel</button>
                </span>
              </form>
            </li>
          ) : (
            <li
              key={member.id}
              onClick={(event) => {
                const target = event.target as HTMLElement;
                if (target.closest("a, button, select, input, textarea, label")) return;
                router.push(`/admin/people/${member.id}`);
              }}
              className="relative cursor-pointer overflow-hidden rounded-3xl p-4 text-white"
              style={{ background: `linear-gradient(165deg, ${look.from}, ${look.to})` }}
            >
              <span className="absolute top-4 left-4 text-sm text-white/70">{index + 1}</span>
              <span className="absolute top-3 right-3 flex gap-1.5">
                <Link href={`/admin/print?section=person&id=${member.id}`} aria-label={`Print ${member.fullName}`} title="Print" className="grid size-9 place-items-center rounded-lg bg-white/90 shadow-sm hover:bg-white" style={{ color: look.from }}>
                  <Printer className="size-4" />
                </Link>
                <button type="button" onClick={() => startEdit(member)} aria-label={`Edit ${member.fullName}`} title="Edit" className="grid size-9 place-items-center rounded-lg bg-white/90 shadow-sm hover:bg-white" style={{ color: look.from }}>
                  <Pencil className="size-4" />
                </button>
                <button type="button" onClick={() => void sendBack(member)} aria-label={`Delete ${member.fullName}`} title="Delete" className="grid size-9 place-items-center rounded-lg bg-[#fee2e2] text-[#b91c1c] shadow-sm hover:bg-[#fecaca]">
                  <Trash2 className="size-4" />
                </button>
              </span>
              <span className="mx-auto grid size-28 place-items-center rounded-full bg-white text-3xl font-semibold" style={{ color: look.from }}>{initials(member.fullName)}</span>
              <p className="mt-4 text-sm text-white/80">{member.note ? `${member.note} · ${batch.name}` : batch.name}</p>
              <Link href={`/admin/people/${member.id}`} className="mt-1 block text-2xl font-semibold leading-tight hover:underline">{member.fullName}</Link>
              <CallNumber phone={member.phone} />
              <PaymentLine fees={fees.filter((fee) => fee.memberId === member.id)} month={today.slice(0, 7)} />
              <div className="mt-4 flex flex-wrap gap-2">
                <select
                  aria-label={`Attendance for ${member.fullName}`}
                  value={attendance[member.id] || ""}
                  onChange={(event) => void markToday(member, event.target.value)}
                  className={attendance[member.id] ? "h-9 rounded-full border border-white bg-white px-3 text-sm font-medium outline-none" : "h-9 rounded-full border border-white/55 bg-transparent px-3 text-sm text-white outline-none"}
                  style={{ color: attendance[member.id] ? look.from : undefined, colorScheme: attendance[member.id] ? "light" : "dark" }}
                >
                  <option value="">Attendance</option>
                  <option value="present">Present</option>
                  <option value="absent">Absent</option>
                  <option value="leave">Leave</option>
                  <option value="late">Late join</option>
                  {attendance[member.id] === "holiday" ? <option value="holiday">Holiday</option> : null}
                  {attendance[member.id] === "cancelled" ? <option value="cancelled">Class cancelled</option> : null}
                  {attendance[member.id] === "noclass" ? <option value="noclass">No class</option> : null}
                </select>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function CallNumber({ phone }: { phone: string }) {
  const label = displayPhone(phone);
  const href = callHref(phone);
  if (!href) return <p className="mt-1 text-sm text-white/75">{label}</p>;
  return <a href={href} className="mt-1 inline-block text-sm text-white underline-offset-2 hover:underline">{label}</a>;
}

/** This month only: green when a payment is recorded this month, red when not. */
function PaymentLine({ fees, month }: { fees: FeePayment[]; month: string }) {
  const [year, monthNumber] = month.split("-").map(Number);
  const monthLabel = new Date(Date.UTC(year!, monthNumber! - 1, 1)).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
  const thisMonth = fees.filter((fee) => fee.paidOn.startsWith(month));
  if (thisMonth.length) {
    const total = thisMonth.reduce((sum, fee) => sum + fee.amount, 0);
    const last = [...thisMonth].sort((a, b) => b.paidOn.localeCompare(a.paidOn))[0]!;
    const day = Number(last.paidOn.slice(8, 10));
    return (
      <div className="mt-3">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#16a34a] px-3 py-1 text-sm font-semibold text-white shadow-sm">
          <span aria-hidden="true">✓</span> Paid · {monthLabel}
        </span>
        <p className="mt-2 text-sm text-white/90">{rupees(total)} · paid on {day} {monthLabel.split(" ")[0]}</p>
      </div>
    );
  }
  const latest = [...fees].sort((a, b) => b.paidOn.localeCompare(a.paidOn))[0];
  const lastLabel = latest
    ? new Date(`${latest.paidOn}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
    : "";
  return (
    <div className="mt-3">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#dc2626] px-3 py-1 text-sm font-semibold text-white shadow-sm">
        <span aria-hidden="true">✕</span> Not paid · {monthLabel}
      </span>
      <p className="mt-2 text-sm text-white/80">{latest ? `Last paid ${rupees(latest.amount)} on ${lastLabel}` : "No payment recorded yet"}</p>
    </div>
  );
}

const BRANCHES: string[] = programChoices.map((choice) => choice.name);

// A branch typed before the dropdown existed stays in the list so editing a person does not lose it.
function branchOptions(current: string) {
  return current && !BRANCHES.includes(current) ? [...BRANCHES, current] : BRANCHES;
}
