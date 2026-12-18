"use client";

import { SearchField } from "@/components/admin/search-field";
import Link from "next/link";
import { CalendarDays, ListChecks, Pencil, Printer, Search } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { todayIST } from "@/lib/dates";
import type { AssignmentProgress, BatchMember, ClassAssignment, LearnerType, TrainingBatch } from "@/lib/types";
import { audienceTheme, type Slice } from "@/components/admin/desk-charts";
import { StageBar } from "@/components/admin/ring-panel";

const field = "mt-1 h-11 w-full rounded-xl border border-black/10 bg-white/80 px-3 text-sm text-[#14211c] outline-none [color-scheme:light]";

function monthTitle(key: string) {
  const [year, month] = key.split("-").map(Number);
  if (!year || !month) return key;
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
}
function shiftDay(iso: string, delta: number) {
  const [year, month, date] = iso.split("-").map(Number);
  return new Date(Date.UTC(year || 1970, (month || 1) - 1, (date || 1) + delta)).toISOString().slice(0, 10);
}

function dayTitle(iso: string) {
  const [year, month, date] = iso.split("-").map(Number);
  if (!year || !month || !date) return iso;
  return new Date(Date.UTC(year, month - 1, date)).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

const tones: Record<AssignmentProgress, string> = { pending: "#f97316", submitted: "#3b82f6", late: "#8b5cf6" };
const statusLabel: Record<AssignmentProgress, string> = { pending: "Pending", submitted: "Submitted", late: "Late submission" };

export function AssignmentBoard({ batches, members, items, initialStudent = "" }: { batches: TrainingBatch[]; members: BatchMember[]; items: ClassAssignment[]; initialStudent?: string }) {
  const router = useRouter();
  // Opened from a student's page: go straight to that student's history.
  const opened = members.find((member) => member.id === initialStudent);
  const openedBatch = opened ? batches.find((batch) => batch.id === opened.batchId) : undefined;
  const [focus, setFocus] = useState<LearnerType | "dashboard">(openedBatch ? openedBatch.learnerType : "dashboard");
  const [batchId, setBatchId] = useState<Record<LearnerType, string>>({
    student: (openedBatch?.learnerType === "student" ? openedBatch.id : "") || batches.find((batch) => batch.learnerType === "student")?.id || "",
    professional: (openedBatch?.learnerType === "professional" ? openedBatch.id : "") || batches.find((batch) => batch.learnerType === "professional")?.id || "",
  });
  const [title, setTitle] = useState<Record<LearnerType, string>>({ student: "", professional: "" });
  const [error, setError] = useState("");
  const [pending, setPending] = useState("");

  function tally(audience: LearnerType) {
    const ids = new Set(batches.filter((batch) => batch.learnerType === audience).map((batch) => batch.id));
    const rows = items.filter((item) => ids.has(item.batchId));
    return {
      pending: rows.filter((item) => item.status === "pending").length,
      submitted: rows.filter((item) => item.status === "submitted").length,
      late: rows.filter((item) => item.status === "late").length,
    };
  }

  async function submit(event: React.FormEvent, audience: LearnerType, date: string) {
    event.preventDefault();
    setPending(audience);
    setError("");
    const response = await fetch("/api/v1/admin/assignments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ batchId: batchId[audience], title: title[audience], dueOn: date }),
    });
    const data = (await response.json()) as { ok?: boolean; error?: string };
    setPending("");
    if (!response.ok || !data.ok) {
      setError(data.error || "Could not add the assignment.");
      return;
    }
    setTitle((current) => ({ ...current, [audience]: "" }));
    router.refresh();
  }

  async function setStatus(id: string, status: AssignmentProgress) {
    setPending(id);
    setError("");
    const response = await fetch(`/api/v1/admin/assignments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const data = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    setPending("");
    if (!response.ok || !data.ok) {
      setError(data.error || "Could not save the assignment.");
      return;
    }
    router.refresh();
  }

  return (
    <div className="grid gap-4">
      {error ? <p className="text-sm text-red-300">{error}</p> : null}
      {focus === "dashboard" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {(["student", "professional"] as const).map((key) => {
            const theme = audienceTheme[key];
            const count = tally(key);
            const people = members.filter((member) => batches.some((batch) => batch.id === member.batchId && batch.learnerType === key)).length;
            const slices: Slice[] = [
              { label: "Pending", value: count.pending, color: tones.pending },
              { label: "Submitted", value: count.submitted, color: tones.submitted },
              { label: "Late submission", value: count.late, color: tones.late },
            ];
            return (
              <article key={key} className="overflow-hidden rounded-3xl" style={{ background: theme.wash, color: theme.from }}>
                <div className="px-4 py-4 text-white" style={{ background: theme.band }}>
                  <p className="text-xs font-semibold tracking-[0.16em] uppercase">{theme.title}</p>
                  <h2 className="mt-1 text-2xl font-semibold">{people} people · {count.pending + count.submitted + count.late} assignments</h2>
                </div>
                <div className="p-4">
                  <StageBar slices={slices} done={count.submitted + count.late} doneLabel="handed in" />
                </div>
                <div className="px-4 pb-4">
                  <button type="button" onClick={() => setFocus(key)} className="h-11 rounded-xl px-4 text-sm font-medium text-white" style={{ background: theme.from }}>
                    Open {theme.title.toLowerCase()}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <AssignmentDesk
          audience={focus}
          batches={batches.filter((batch) => batch.learnerType === focus)}
          members={members}
          items={items}
          batchId={batchId[focus]}
          title={title[focus]}
          pending={pending}
          onBatch={(id) => setBatchId((current) => ({ ...current, [focus]: id }))}
          onTitle={(value) => setTitle((current) => ({ ...current, [focus]: value }))}
          onBack={() => setFocus("dashboard")}
          onSubmit={(event, date) => submit(event, focus, date)}
          onStatus={setStatus}
          initialStudent={opened && openedBatch?.learnerType === focus ? opened.id : ""}
        />
      )}
    </div>
  );
}

function AssignmentDesk({
  audience,
  batches,
  members,
  items,
  batchId,
  title,
  pending,
  onBatch,
  onTitle,
  onBack,
  onSubmit,
  onStatus,
  initialStudent = "",
}: {
  initialStudent?: string;
  audience: LearnerType;
  batches: TrainingBatch[];
  members: BatchMember[];
  items: ClassAssignment[];
  batchId: string;
  title: string;
  pending: string;
  onBatch: (id: string) => void;
  onTitle: (value: string) => void;
  onBack: () => void;
  onSubmit: (event: React.FormEvent, date: string) => void;
  onStatus: (id: string, status: AssignmentProgress) => void;
}) {
  const router = useRouter();
  const theme = audienceTheme[audience];
  const selected = batchId || batches[0]?.id || "";
  const [focusDay, setFocusDay] = useState(todayIST());
  const [span, setSpan] = useState<"daily" | "monthly" | "student" | "topics">(initialStudent ? "student" : "daily");
  const [studentId, setStudentId] = useState(initialStudent);
  const [month, setMonth] = useState(focusDay.slice(0, 7));
  const [clearing, setClearing] = useState("");
  const [clearError, setClearError] = useState("");
  const nameOf = (memberId: string) => members.find((member) => member.id === memberId)?.fullName || "Learner";
  const roster = members.filter((member) => member.batchId === selected).sort((a, b) => a.fullName.localeCompare(b.fullName));
  const learner = roster.find((member) => member.id === studentId) || roster[0];
  const rows = items
    .filter((item) => item.batchId === selected && (span === "topics" ? true : span === "student" ? item.memberId === learner?.id : span === "monthly" ? item.dueOn.startsWith(month) : item.dueOn === focusDay))
    .sort((a, b) => a.dueOn.localeCompare(b.dueOn) || a.title.localeCompare(b.title) || nameOf(a.memberId).localeCompare(nameOf(b.memberId)));
  const [who, setWho] = useState("");
  const words = who.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (memberId: string) => {
    const name = nameOf(memberId).toLowerCase();
    return words.every((word) => name.includes(word));
  };
  // Name search narrows the list below; the counts above stay for the whole batch.
  const shown = span === "student" || words.length === 0 ? rows : rows.filter((item) => matches(item.memberId));
  const pickable = span === "student" && words.length ? roster.filter((member) => matches(member.id)) : roster;
  const doneCount = rows.filter((item) => item.status === "submitted" || item.status === "late").length;
  const completion = rows.length ? Math.round((doneCount / rows.length) * 100) : 0;
  const dayTitles = [...rows.reduce((map, item) => map.set(item.title, (map.get(item.title) || 0) + 1), new Map<string, number>())];

  async function clearDay(title?: string) {
    const what = title ? `"${title}"` : `all ${dayTitles.length} assignments`;
    if (!window.confirm(`Remove ${what} due ${dayTitle(focusDay)} for every learner in this batch? Their pending, submitted, and late submission marks go too.`)) return;
    setClearing(title ?? "*");
    setClearError("");
    const response = await fetch("/api/v1/admin/assignments", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ batchId: selected, dueOn: focusDay, title }),
    });
    const data = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    setClearing("");
    if (!response.ok || !data.ok) {
      setClearError(data.error || "Could not clear the assignments.");
      return;
    }
    router.refresh();
  }

  const [editing, setEditing] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editDay, setEditDay] = useState("");

  function startEdit(name: string) {
    setEditing(name);
    setEditTitle(name);
    setEditDay(focusDay);
    setClearError("");
  }

  async function saveEdit(event: React.FormEvent, title: string) {
    event.preventDefault();
    const newTitle = editTitle.trim();
    if (!newTitle || !editDay) return;
    setClearing(`edit:${title}`);
    setClearError("");
    const response = await fetch("/api/v1/admin/assignments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ batchId: selected, dueOn: focusDay, title, newTitle, newDueOn: editDay }),
    });
    const data = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    setClearing("");
    if (!response.ok || !data.ok) {
      setClearError(data.error || "Could not save the change.");
      return;
    }
    setEditing("");
    // Follow the assignment to its new day.
    if (editDay !== focusDay) setFocusDay(editDay);
    router.refresh();
  }

  // The assignment is given on the day chosen in the calendar at the top.
  function give(event: React.FormEvent) {
    onSubmit(event, focusDay);
  }
  const printHref = span === "student"
    ? `/admin/print?section=assignments&batch=${selected}&student=${learner?.id || ""}&span=student`
    : span === "monthly"
    ? `/admin/print?section=assignments&batch=${selected}&month=${month}&span=monthly`
    : `/admin/print?section=assignments&batch=${selected}&date=${focusDay}&span=daily`;
  const slices: Slice[] = [
    { label: "Pending", value: rows.filter((item) => item.status === "pending").length, color: tones.pending },
    { label: "Submitted", value: rows.filter((item) => item.status === "submitted").length, color: tones.submitted },
    { label: "Late submission", value: rows.filter((item) => item.status === "late").length, color: tones.late },
  ];
  return (
    <section className="overflow-hidden rounded-3xl" style={{ background: theme.wash, color: theme.from }}>
      <div className="flex flex-wrap items-end justify-between gap-3 px-4 py-4 text-white sm:px-5" style={{ background: theme.band }}>
        <div>
          <p className="text-xs font-semibold tracking-[0.16em] uppercase">{theme.title}</p>
          <h2 className="mt-1 text-2xl font-semibold">Assignments</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="assignment-span">Report</label>
          <select
            id="assignment-span"
            value={span}
            onChange={(event) => {
              const value = event.target.value;
              const next = value === "monthly" ? "monthly" : value === "student" ? "student" : value === "topics" ? "topics" : "daily";
              setSpan(next);
              if (next === "monthly") setMonth(focusDay.slice(0, 7));
            }}
            className="h-10 rounded-xl bg-white/15 px-3 text-sm text-white outline-none"
            style={{ colorScheme: "dark" }}
          >
            <option value="daily">Daily</option>
            <option value="monthly">Monthly</option>
            <option value="student">Student history</option>
            <option value="topics">All assignments</option>
          </select>
          {span !== "topics" ? (
            <button type="button" onClick={() => setSpan("topics")} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-white/15 px-3 text-sm font-medium hover:bg-white/25">
              <ListChecks className="size-4" aria-hidden="true" /> All assignments
            </button>
          ) : null}
          {span === "daily" ? (
            <span className="flex items-center gap-1">
              <button type="button" aria-label="Previous day" onClick={() => setFocusDay(shiftDay(focusDay, -1))} className="h-10 rounded-xl bg-white/15 px-3 text-sm">‹</button>
              <input
                type="date"
                aria-label="Assignment day"
                value={focusDay}
                onChange={(event) => event.target.value && setFocusDay(event.target.value)}
                className="h-10 rounded-xl bg-white/15 px-3 text-sm text-white outline-none"
                style={{ colorScheme: "dark" }}
              />
              <button type="button" aria-label="Next day" onClick={() => setFocusDay(shiftDay(focusDay, 1))} className="h-10 rounded-xl bg-white/15 px-3 text-sm">›</button>
              {focusDay !== todayIST() ? (
                <button type="button" onClick={() => setFocusDay(todayIST())} className="h-10 rounded-xl bg-white/15 px-3 text-sm">Today</button>
              ) : null}
            </span>
          ) : null}
          {span === "monthly" ? (
            <input
              type="month"
              aria-label="Assignment month"
              value={month}
              onChange={(event) => event.target.value && setMonth(event.target.value)}
              className="h-10 rounded-xl bg-white/15 px-3 text-sm text-white outline-none"
              style={{ colorScheme: "dark" }}
            />
          ) : null}
          <Link
            href={`/admin/print?section=assignments&batch=${selected}&span=batch${span === "monthly" ? `&month=${month}` : ""}`}
            title="One PDF with every student and every assignment: submitted, late or not submitted"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-white px-3 text-sm font-medium"
            style={{ color: theme.from }}
          >
            <Printer className="size-4" aria-hidden="true" /> Print whole batch{span === "monthly" ? " (this month)" : ""}
          </Link>
          {span !== "topics" && (span !== "student" || learner) ? (
            <Link href={printHref} className="inline-flex h-10 items-center rounded-xl bg-white px-3 text-sm font-medium" style={{ color: theme.from }}>
              {span === "monthly" ? "Print monthly report" : span === "student" ? "Print student history" : "Print daily report"}
            </Link>
          ) : null}
          <button type="button" onClick={onBack} className="h-10 rounded-xl bg-white/15 px-3 text-sm">Back to dashboard</button>
        </div>
      </div>
      <div className="grid gap-4 p-4 sm:p-5">
        {batches.length === 0 ? <p className="rounded-2xl bg-white/70 px-4 py-6 text-sm">No {theme.title.toLowerCase()} batch yet.</p> : (
          <>
            <div className="rounded-2xl bg-white/75 p-4">
              <StageBar slices={slices} done={slices.filter((slice) => slice.label !== "Pending").reduce((sum, slice) => sum + slice.value, 0)} doneLabel="handed in" />
            </div>
            {span === "topics" ? (
              <TopicIndex
                batches={batches}
                selected={selected}
                items={items.filter((item) => item.batchId === selected)}
                onBatch={onBatch}
                onOpen={(day) => {
                  setFocusDay(day);
                  setSpan("daily");
                  setWho("");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              />
            ) : (
            <>
            {span === "student" ? (
              <div className="grid gap-3 rounded-2xl bg-white/75 p-4 sm:grid-cols-2">
                <label className="grid gap-1 text-sm">Batch
                  <select value={selected} onChange={(event) => { onBatch(event.target.value); setStudentId(""); }} className={field}>
                    {batches.map((batch) => <option key={batch.id} value={batch.id}>{batch.label} · {batch.name}</option>)}
                  </select>
                </label>
                <label className="grid gap-1 text-sm">{audience === "student" ? "Student" : "Professional"}
                  <SearchField
                    value={who}
                    onChange={(value) => {
                      setWho(value);
                      const typed = value.trim().toLowerCase().split(/\s+/).filter(Boolean);
                      const first = roster.find((member) => typed.every((word) => member.fullName.toLowerCase().includes(word)));
                      if (typed.length && first) setStudentId(first.id);
                    }}
                    label={`Find a ${audience === "student" ? "student" : "professional"} by name`}
                    placeholder="Type a name to find…"
                    className={field}
                  />
                  <select value={learner?.id || ""} onChange={(event) => setStudentId(event.target.value)} className={field} disabled={pickable.length === 0}>
                    {pickable.length === 0 ? <option value="">{roster.length === 0 ? "No one in this batch" : "No name matches"}</option> : null}
                    {(pickable.some((member) => member.id === learner?.id) || !learner ? pickable : [learner, ...pickable]).map((member) => <option key={member.id} value={member.id}>{member.fullName}</option>)}
                  </select>
                </label>
                {learner ? (
                  <p className="text-sm text-[#14211c] sm:col-span-2">
                    <b>{rows.length}</b> {rows.length === 1 ? "assignment" : "assignments"} · <b>{doneCount}</b> done · <b>{rows.length - doneCount}</b> pending · completion <b>{completion}%</b>
                    {" · "}<Link href={`/admin/people/${learner.id}`} className="underline">Open profile</Link>
                  </p>
                ) : null}
              </div>
            ) : span === "monthly" ? (
              <label className="grid gap-1 rounded-2xl bg-white/75 p-4 text-sm sm:w-1/2">Batch
                <select value={selected} onChange={(event) => onBatch(event.target.value)} className={field}>
                  {batches.map((batch) => <option key={batch.id} value={batch.id}>{batch.label} · {batch.name}</option>)}
                </select>
                <span className="text-xs text-[#5d6f68]">Switch to Daily and pick a date to give a new assignment.</span>
              </label>
            ) : (
            <form onSubmit={give} className="grid gap-3 rounded-2xl bg-white/75 p-4 sm:grid-cols-2">
              <label className="text-sm">Batch
                <select value={selected} onChange={(event) => onBatch(event.target.value)} className={field}>
                  {batches.map((batch) => <option key={batch.id} value={batch.id}>{batch.label} · {batch.name}</option>)}
                </select>
              </label>
              <label className="text-sm">Assignment<input value={title} onChange={(event) => onTitle(event.target.value)} placeholder="SQL practice set" className={field} /></label>
              <button type="submit" disabled={pending === audience} className="h-11 rounded-xl text-sm font-medium text-white disabled:opacity-60 sm:col-span-2 sm:w-fit sm:px-5" style={{ background: theme.from }}>
                {pending === audience ? "Saving…" : `Give to this batch for ${dayTitle(focusDay)}`}
              </button>
            </form>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm">{span === "student" ? `Assignment history${learner ? ` for ${learner.fullName}` : ""}` : span === "monthly" ? `Assignments in ${monthTitle(month)}` : `Assignments due ${dayTitle(focusDay)}`}</p>
              {span !== "student" && rows.length ? (
                <div className="w-full sm:w-72">
                  <SearchField
                    value={who}
                    onChange={setWho}
                    label={`Search ${audience === "student" ? "students" : "professionals"} by name`}
                    placeholder={`Search ${audience === "student" ? "student" : "professional"} by name`}
                    leading={<Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#5d6f68]" aria-hidden="true" />}
                    className="h-10 w-full rounded-xl border border-black/10 bg-white/85 pl-9 text-sm text-[#14211c] outline-none placeholder:text-[#7b8a84] focus:border-black/25"
                  />
                </div>
              ) : null}
            </div>
            {words.length && span !== "student" ? <p className="-mt-2 text-xs">{shown.length} of {rows.length} shown for “{who.trim()}”</p> : null}
            {span === "daily" && dayTitles.length ? (
              <div className="grid gap-2 rounded-2xl bg-white/75 p-3 text-sm text-[#14211c]">
                {dayTitles.map(([name, count]) => editing === name ? (
                  <form key={name} onSubmit={(event) => void saveEdit(event, name)} className="grid gap-2 rounded-xl bg-white p-3 sm:grid-cols-[1fr_11rem_auto] sm:items-end">
                    <label className="text-xs text-[#5d6f68]">Assignment name
                      <input autoFocus value={editTitle} maxLength={160} onChange={(event) => setEditTitle(event.target.value)} className={field} />
                    </label>
                    <label className="text-xs text-[#5d6f68]">Date
                      <input type="date" value={editDay} onChange={(event) => setEditDay(event.target.value)} className={field} />
                    </label>
                    <span className="flex gap-2">
                      <button type="submit" disabled={clearing !== "" || !editTitle.trim() || !editDay} className="h-11 rounded-xl px-4 text-sm font-medium text-white disabled:opacity-50" style={{ background: theme.from }}>
                        {clearing === `edit:${name}` ? "Saving…" : "Save"}
                      </button>
                      <button type="button" onClick={() => setEditing("")} className="h-11 rounded-xl px-3 text-sm" style={{ boxShadow: "inset 0 0 0 1px rgb(20 33 28 / 0.2)" }}>Cancel</button>
                    </span>
                    <span className="text-xs text-[#5d6f68] sm:col-span-3">Changes it for all {count} {count === 1 ? "learner" : "learners"}. Their Pending / Submitted / Late marks are kept.</span>
                  </form>
                ) : (
                  <div key={name} className="flex flex-wrap items-center gap-2">
                    <span className="min-w-0 flex-1 font-medium">{name} <span className="font-normal text-[#5d6f68]">· {count} {count === 1 ? "learner" : "learners"}</span></span>
                    <button type="button" disabled={clearing !== ""} onClick={() => startEdit(name)} className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-medium disabled:opacity-50" style={{ color: theme.from, boxShadow: `inset 0 0 0 1px ${theme.from}55` }}>
                      <Pencil className="size-3.5" aria-hidden="true" /> Edit
                    </button>
                    <button type="button" disabled={clearing !== ""} onClick={() => void clearDay(name)} className="h-9 rounded-xl px-3 text-xs font-medium text-[#9f1239] disabled:opacity-50" style={{ boxShadow: "inset 0 0 0 1px rgb(159 18 57 / 0.35)" }}>
                      {clearing === name ? "Removing…" : "Remove"}
                    </button>
                  </div>
                ))}
                {dayTitles.length > 1 ? (
                  <button type="button" disabled={clearing !== ""} onClick={() => void clearDay()} className="h-9 w-fit rounded-xl bg-[#9f1239] px-3 text-xs font-medium text-white disabled:opacity-50">
                    {clearing === "*" ? "Clearing…" : "Clear all for this day"}
                  </button>
                ) : null}
                {clearError ? <p className="text-xs text-[#9f1239]">{clearError}</p> : null}
              </div>
            ) : null}
            <ul className="grid gap-2">
              {shown.map((item, index) => (
                <li key={item.id} className="grid gap-2 rounded-2xl bg-white/80 px-3 py-3 sm:grid-cols-[2.5rem_1fr_1.2fr_auto] sm:items-center">
                  <span className="text-sm font-semibold text-[#5d6f68] tabular-nums">{index + 1}.</span>
                  {span === "student" ? (
                    <span className="font-semibold tabular-nums">{dayTitle(item.dueOn)}</span>
                  ) : (
                    <Link href={`/admin/people/${item.memberId}`} className="font-semibold hover:underline">{nameOf(item.memberId)}</Link>
                  )}
                  <span className="text-sm">{span === "monthly" ? `${item.title} · ${dayTitle(item.dueOn)}` : item.title}</span>
                  <span className="flex flex-wrap gap-1">
                    {(["pending", "submitted", "late"] as const).map((status) => {
                      const current = item.status === "submitted" || item.status === "late" ? item.status : "pending";
                      return (
                      <button key={status} type="button" disabled={pending !== ""} aria-pressed={current === status} onClick={() => onStatus(item.id, status)} className="rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap" style={{ background: current === status ? tones[status] : "transparent", color: current === status ? "white" : "#14211c", boxShadow: current === status ? "none" : "inset 0 0 0 1px rgb(20 33 28 / 0.18)" }}>{statusLabel[status]}</button>
                      );
                    })}
                  </span>
                </li>
              ))}
            </ul>
            {rows.length > 0 && shown.length === 0 ? <p className="rounded-2xl bg-white/70 px-4 py-6 text-sm">No {audience === "student" ? "student" : "professional"} named “{who.trim()}” in this list.</p> : null}
            {rows.length === 0 ? <p className="rounded-2xl bg-white/70 px-4 py-6 text-sm">{span === "student" ? "No assignment history recorded yet for this learner." : span === "monthly" ? "No assignment due this month." : "No assignment due on this day."}</p> : null}
            </>
            )}
          </>
        )}
      </div>
    </section>
  );
}

/** Every topic given to a batch, newest first, searchable. One click opens that day. */
function TopicIndex({
  batches,
  selected,
  items,
  onBatch,
  onOpen,
}: {
  batches: TrainingBatch[];
  selected: string;
  items: ClassAssignment[];
  onBatch: (id: string) => void;
  onOpen: (day: string) => void;
}) {
  const [find, setFind] = useState("");
  const groups = new Map<string, { day: string; title: string; total: number; done: number }>();
  for (const item of items) {
    const key = `${item.dueOn}|${item.title}`;
    const row = groups.get(key) || { day: item.dueOn, title: item.title, total: 0, done: 0 };
    row.total += 1;
    if (item.status === "submitted" || item.status === "late") row.done += 1;
    groups.set(key, row);
  }
  const words = find.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const topics = [...groups.values()]
    .filter((row) => words.every((word) => row.title.toLowerCase().includes(word)))
    .sort((a, b) => b.day.localeCompare(a.day) || a.title.localeCompare(b.title));
  const months = new Map<string, typeof topics>();
  for (const row of topics) months.set(row.day.slice(0, 7), [...(months.get(row.day.slice(0, 7)) || []), row]);
  return (
    <div className="grid gap-3">
      <div className="grid gap-3 rounded-2xl bg-white/75 p-4 sm:grid-cols-2">
        <label className="text-sm">Batch
          <select value={selected} onChange={(event) => onBatch(event.target.value)} className={field}>
            {batches.map((batch) => <option key={batch.id} value={batch.id}>{batch.label} · {batch.name}</option>)}
          </select>
        </label>
        <label className="text-sm">Find a topic
          <span className="mt-1 block">
            <SearchField
              value={find}
              onChange={setFind}
              placeholder="e.g. joins, SQL, loops"
              leading={<Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#5d6f68]" aria-hidden="true" />}
              className="h-11 w-full rounded-xl border border-black/10 bg-white/80 pl-9 text-sm text-[#14211c] outline-none placeholder:text-[#7b8a84] focus:border-black/25"
            />
          </span>
        </label>
      </div>
      <p className="text-sm">
        {groups.size} {groups.size === 1 ? "assignment" : "assignments"} given to this batch
        {words.length ? ` · ${topics.length} ${topics.length === 1 ? "matches" : "match"} “${find.trim()}”` : ""}. Click one to open that day.
      </p>
      {topics.length === 0 ? (
        <p className="rounded-2xl bg-white/70 px-4 py-6 text-sm">{groups.size ? `No assignment named like “${find.trim()}”.` : "No assignments given to this batch yet."}</p>
      ) : (
        [...months.entries()].map(([key, rows]) => (
          <section key={key} className="grid gap-2">
            <h3 className="text-xs font-semibold tracking-[0.14em] text-[#3d5a50] uppercase">{monthTitle(key)} · {rows.length}</h3>
            <ul className="grid gap-2">
              {rows.map((row) => {
                const rate = row.total ? Math.round((row.done / row.total) * 100) : 0;
                return (
                  <li key={`${row.day}|${row.title}`}>
                    <button
                      type="button"
                      onClick={() => onOpen(row.day)}
                      className="group grid w-full gap-2 rounded-2xl bg-white/85 px-4 py-3 text-left transition hover:-translate-y-0.5 hover:bg-white hover:shadow-md sm:grid-cols-[10.5rem_1fr_11rem_auto] sm:items-center"
                    >
                      <span className="inline-flex w-fit items-center gap-1.5 rounded-lg bg-[#e7f5ef] px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-[#0f5f48] tabular-nums">
                        <CalendarDays className="size-3.5" aria-hidden="true" /> {dayTitle(row.day)}
                      </span>
                      <span className="font-semibold text-[#14211c]">{row.title}</span>
                      <span className="grid gap-1">
                        <span className="text-xs text-[#5d6f68] tabular-nums">{row.done} of {row.total} handed in · {rate}%</span>
                        <span className="h-1.5 overflow-hidden rounded-full bg-black/10"><span className="block h-full rounded-full" style={{ width: `${rate}%`, background: rate >= 80 ? "#16a34a" : rate >= 50 ? "#3b82f6" : "#f97316" }} /></span>
                      </span>
                      <span className="text-sm font-medium text-[#0f5f48] group-hover:underline">Open →</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
