"use client";

import { SearchField } from "@/components/admin/search-field";
import { OFF_DAY_LABEL, OFF_DAY_STATUSES, isDayStatus, isOffDay, type OffDayStatus } from "@/lib/class-days";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, ChevronLeft, ChevronRight, Download } from "lucide-react";
import { avatarColor, displayPhone, initials } from "@/lib/batches";
import { todayIST } from "@/lib/dates";
import type { AttendanceMark, BatchMember, ClassDayStatus, LearnerType, TrainingBatch } from "@/lib/types";


type Audience = "all" | LearnerType;
type Cell = ClassDayStatus | "off" | "open";

const pill: Record<Cell, { label: string; className: string }> = {
  present: { label: "P", className: "bg-[#34d399] text-[#052e16]" },
  absent: { label: "A", className: "bg-[#fb7185] text-[#4c0519]" },
  leave: { label: "L", className: "bg-[#fbbf24] text-[#451a03]" },
  late: { label: "LJ", className: "bg-[#c084fc] text-[#3b0764]" },
  holiday: { label: "H", className: "bg-[#38bdf8] text-[#082f49]" },
  cancelled: { label: "CC", className: "bg-[#94a3b8] text-[#0f172a]" },
  noclass: { label: "NC", className: "bg-[#5eead4] text-[#042f2e]" },
  off: { label: "WO", className: "bg-[#c4b5fd] text-[#2e1065]" },
  open: { label: "—", className: "bg-[#31384c] text-[#a7b0c4]" },
};

function asMark(status: ClassDayStatus | undefined): ClassDayStatus | "" {
  return isDayStatus(status) ? status : "";
}

type Choice = ClassDayStatus | "";

const markName: Record<ClassDayStatus, string> = {
  present: "present",
  absent: "absent",
  leave: "on leave",
  late: "late join",
  holiday: "holiday",
  cancelled: "class cancelled",
  noclass: "no class",
};


function shiftMonth(key: string, delta: number) {
  const [year, month] = key.split("-").map(Number);
  return new Date(Date.UTC(year, (month || 1) - 1 + delta, 1)).toISOString().slice(0, 7);
}

function monthLabel(key: string) {
  const [year, month] = key.split("-").map(Number);
  return new Date(Date.UTC(year, (month || 1) - 1, 1)).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function daysOf(key: string) {
  const [year, month] = key.split("-").map(Number);
  const count = new Date(Date.UTC(year, month || 1, 0)).getUTCDate();
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(year, (month || 1) - 1, index + 1));
    return {
      iso: date.toISOString().slice(0, 10),
      day: index + 1,
      weekday: date.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
      off: date.getUTCDay() === 0,
    };
  });
}

function learnerCode(member: BatchMember, batch?: TrainingBatch) {
  const tail = member.id.replace(/\W/g, "").slice(-4).toUpperCase() || "0000";
  return `${(batch?.name || "BATCH").slice(0, 12).toUpperCase()}/${tail}`;
}

export function AttendanceBoard({
  batches,
  members,
  marks,
  initialBatch = "",
}: {
  batches: TrainingBatch[];
  members: BatchMember[];
  marks: AttendanceMark[];
  initialBatch?: string;
}) {
  const router = useRouter();
  const today = todayIST();
  const opened = batches.find((batch) => batch.id === initialBatch);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [day, setDay] = useState(today);
  const [audience, setAudience] = useState<Audience>(opened?.learnerType || "all");
  const [batchId, setBatchId] = useState(opened?.id || "all");
  const [query, setQuery] = useState("");
  const [overrides, setOverrides] = useState<Record<string, Choice>>({});
  const [lastChange, setLastChange] = useState<{ member: BatchMember; iso: string; before: Choice; after: Choice } | null>(null);
  const stickMark = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);

  // The filter bar sticks to the top while scrolling; a shadow shows only once it has stuck.
  useEffect(() => {
    const mark = stickMark.current;
    if (!mark || typeof IntersectionObserver === "undefined") return;
    const watcher = new IntersectionObserver(
      ([entry]) => setStuck(Boolean(entry && !entry.isIntersecting && entry.boundingClientRect.top < 4)),
      { rootMargin: "-1px 0px 0px 0px", threshold: 0 },
    );
    watcher.observe(mark);
    return () => watcher.disconnect();
  }, []);
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const [report, setReport] = useState<"daily" | "monthly">("daily");

  const days = useMemo(() => daysOf(month), [month]);
  const monthChoices = useMemo(() => {
    const keys = new Set<string>([month, day.slice(0, 7)]);
    for (let step = -11; step <= 1; step += 1) keys.add(shiftMonth(today.slice(0, 7), step));
    for (const mark of marks) if (/^\d{4}-\d{2}-\d{2}$/.test(mark.date)) keys.add(mark.date.slice(0, 7));
    return [...keys].sort().reverse();
  }, [day, marks, month, today]);

  const lookup = useMemo(() => {
    const map = new Map<string, ClassDayStatus>();
    for (const mark of marks) {
      if (mark.date.startsWith(month)) map.set(`${mark.memberId}|${mark.date}`, mark.status);
    }
    for (const [key, status] of Object.entries(overrides)) {
      if (!key.includes(`|${month}`)) continue;
      if (status) map.set(key, status);
      else map.delete(key);
    }
    return map;
  }, [marks, month, overrides]);

  function cellOf(memberId: string, iso: string, off: boolean): Cell {
    const status = lookup.get(`${memberId}|${iso}`);
    const marked = asMark(status);
    if (marked) return marked;
    return off ? "off" : "open";
  }

  const batchOf = useMemo(() => new Map(batches.map((batch) => [batch.id, batch])), [batches]);
  const visibleBatches = batches.filter((batch) => audience === "all" || batch.learnerType === audience);

  const roster = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return members
      .filter((member) => {
        const batch = batchOf.get(member.batchId);
        if (!batch) return false;
        if (audience !== "all" && batch.learnerType !== audience) return false;
        if (batchId !== "all" && member.batchId !== batchId) return false;
        if (needle && !member.fullName.toLowerCase().includes(needle)) return false;
        return true;
      })
      .sort((a, b) => {
        const order = (batchOf.get(a.batchId)?.sort || 0) - (batchOf.get(b.batchId)?.sort || 0);
        return order || a.fullName.localeCompare(b.fullName);
      });
  }, [audience, batchId, batchOf, members, query]);

  const totals = useMemo(() => {
    const tally = { present: 0, absent: 0, leave: 0, late: 0, holiday: 0, cancelled: 0, noclass: 0, open: 0, off: 0 };
    for (const member of roster) {
      for (const day of days) {
        if (day.iso > today) continue;
        const marked = asMark(lookup.get(`${member.id}|${day.iso}`));
        const cell: Cell = marked || (day.off ? "off" : "open");
        tally[cell] += 1;
      }
    }
    return tally;
  }, [days, lookup, roster, today]);


  function chooseAudience(next: Audience) {
    setAudience(next);
    if (next !== "all" && batchId !== "all" && batchOf.get(batchId)?.learnerType !== next) setBatchId("all");
  }

  function chooseMonth(next: string) {
    setMonth(next);
    setDay((current) => (current.startsWith(next) ? current : `${next}-01`));
  }

  function chooseDate(iso: string) {
    setDay(iso);
    setMonth(iso.slice(0, 7));
  }

  function moveDay(delta: number) {
    const [year, monthPart, date] = day.split("-").map(Number);
    const next = new Date(Date.UTC(year, (monthPart || 1) - 1, (date || 1) + delta)).toISOString().slice(0, 10);
    setDay(next);
    setMonth(next.slice(0, 7));
  }

  function openDay(iso: string) {
    setDay(iso);
    setMonth(iso.slice(0, 7));
    document.getElementById("daily-attendance")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function saveMark(member: BatchMember, iso: string, status: Choice, undoing = false) {
    const key = `${member.id}|${iso}`;
    const before = asMark(lookup.get(key));
    if (before === status) return;
    setPending(key);
    setError("");
    setOverrides((currentMarks) => ({ ...currentMarks, [key]: status }));
    const response = await fetch("/api/v1/admin/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ batchId: member.batchId, memberId: member.id, date: iso, status }),
    });
    const data = (await response.json()) as { ok?: boolean; error?: string };
    setPending("");
    if (!response.ok || !data.ok) {
      setOverrides((currentMarks) => {
        const next = { ...currentMarks };
        delete next[key];
        return next;
      });
      setError(data.error || "Could not save attendance.");
      return;
    }
    setLastChange(undoing ? null : { member, iso, before, after: status });
    router.refresh();
  }

  async function markDay(kind: OffDayStatus) {
    if (roster.length === 0) return;
    const name = OFF_DAY_LABEL[kind].toLowerCase();
    const sure = window.confirm(`Mark ${longDay(day)} as "${name}" for everyone in this list? It won't count for or against anyone's attendance.`);
    if (!sure) return;
    setPending("holiday");
    setError("");
    const response = await fetch("/api/v1/admin/attendance/holiday", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date: day, kind, people: roster.map((member) => ({ batchId: member.batchId, memberId: member.id })) }),
    });
    const data = (await response.json()) as { ok?: boolean; error?: string };
    setPending("");
    if (!response.ok || !data.ok) {
      setError(data.error || `Could not mark this day as ${name}.`);
      return;
    }
    setOverrides((currentMarks) => {
      const next = { ...currentMarks };
      for (const member of roster) next[`${member.id}|${day}`] = kind;
      return next;
    });
    router.refresh();
  }

  if (batches.length === 0) {
    return (
      <section className="rounded-[28px] bg-[#141824] p-8 text-sm text-[#c5cde0]">
        Add a batch under Students or Professionals first. Attendance uses those names.
      </section>
    );
  }

  return (
    <div className="grid min-w-0 gap-3 text-white">
      <section className="min-w-0 rounded-[28px] bg-[#141824] p-3 sm:p-4">
        <div ref={stickMark} aria-hidden="true" className="h-0" />
        <div
          className={`relative z-40 -mx-3 -mt-3 rounded-[28px] bg-[#141824] p-3 transition-shadow duration-200 sm:-mx-4 sm:-mt-4 sm:p-4 md:sticky md:top-0 ${stuck ? "md:rounded-t-none md:shadow-[0_18px_40px_-18px_rgb(0_0_0/0.85)] md:ring-1 md:ring-white/10" : ""}`}
        >
        <div className="flex flex-wrap items-start justify-between gap-3 px-1 pt-1">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#6d5efc]">
              <CalendarDays className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Attendance</h1>
              <p className="mt-0.5 text-sm text-[#9aa6bd]">{report === "daily" ? "One day at a time" : "The full month"}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <label className="sr-only" htmlFor="attendance-report">Report</label>
            <select
              id="attendance-report"
              value={report}
              onChange={(event) => setReport(event.target.value === "daily" ? "daily" : "monthly")}
              className="h-10 rounded-xl bg-[#232a3d] px-3 text-sm font-medium text-white outline-none"
              style={{ colorScheme: "dark" }}
            >
              <option value="daily">Daily</option>
              <option value="monthly">Monthly</option>
            </select>
            {report === "monthly" ? (
              <MonthMenu
                month={month}
                choices={monthChoices}
                onPrevious={() => chooseMonth(shiftMonth(month, -1))}
                onNext={() => chooseMonth(shiftMonth(month, 1))}
                onChange={chooseMonth}
              />
            ) : (
              <DateMenu day={day} today={today} onChange={chooseDate} />
            )}
          </div>
        </div>

        <div className="mt-4 grid gap-3 rounded-2xl bg-[#1b2130] p-3 sm:grid-cols-3">
          <div>
            <p className="text-xs text-[#9aa6bd]">Group</p>
            <div className="mt-1 flex flex-wrap gap-1">
              {([["all", "All"], ["student", "Students"], ["professional", "Professionals"]] as const).map(([key, label]) => (
                <button key={key} type="button" onClick={() => chooseAudience(key)} className={`h-9 rounded-lg px-3 text-sm ${audience === key ? "bg-[#4f6dff] text-white" : "bg-[#232a3d] text-[#d5dced]"}`}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <label className="text-xs text-[#9aa6bd]">
            Batch
            <select
              value={visibleBatches.some((batch) => batch.id === batchId) ? batchId : "all"}
              onChange={(event) => setBatchId(event.target.value)}
              className="mt-1 h-10 w-full rounded-xl bg-[#232a3d] px-3 text-sm text-white outline-none"
              style={{ colorScheme: "dark" }}
            >
              <option value="all">All batches</option>
              {visibleBatches.map((batch) => <option key={batch.id} value={batch.id}>{batch.label} · {batch.name}</option>)}
            </select>
          </label>
          <label className="text-xs text-[#9aa6bd]">
            Name
            <span className="mt-1 block text-white">
              <SearchField
                value={query}
                onChange={setQuery}
                placeholder="Search a learner"
                className="h-10 w-full rounded-xl bg-[#232a3d] px-3 text-sm text-white outline-none placeholder:text-[#7f8aa3]"
              />
            </span>
          </label>
        </div>

        {error ? <p className="mt-3 text-sm text-rose-300">{error}</p> : null}
        {lastChange ? (
          <div role="status" className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-[#232a3d] px-4 py-2.5 text-sm text-[#d5dced]">
            <span className="min-w-0 flex-1">
              {lastChange.member.fullName} on {shortDay(lastChange.iso)}: {lastChange.after ? `marked ${markName[lastChange.after]}` : "mark cleared"}
            </span>
            <button
              type="button"
              disabled={pending !== ""}
              onClick={() => void saveMark(lastChange.member, lastChange.iso, lastChange.before, true)}
              className="h-8 rounded-lg bg-[#4f6dff] px-3 text-xs font-semibold text-white disabled:opacity-50"
            >
              Undo
            </button>
            <button type="button" aria-label="Dismiss" onClick={() => setLastChange(null)} className="h-8 rounded-lg px-2 text-xs text-[#9aa6bd] hover:bg-white/10">
              Dismiss
            </button>
          </div>
        ) : null}
        </div>

        {report === "daily" ? (
          <DailyReport
            day={day}
            roster={roster}
            batchOf={batchOf}
            pending={pending}
            printHref={dailyPrintHref(day, audience, batchId)}
            statusOf={(memberId) => asMark(lookup.get(`${memberId}|${day}`))}
            onPrevious={() => moveDay(-1)}
            onNext={() => moveDay(1)}
            onMark={saveMark}
            onDay={(kind) => void markDay(kind)}
          />
        ) : (
          <>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 px-1">
              <h2 className="text-sm font-semibold text-[#d5dced]">Monthly attendance report</h2>
              <Link href={monthlyPrintHref(month, audience, batchId)} className="inline-flex h-9 items-center gap-2 rounded-lg border border-emerald-400/35 bg-emerald-400/10 px-3 text-xs font-semibold text-emerald-300">
                <Download className="size-3.5" aria-hidden="true" />
                Print monthly report
              </Link>
            </div>
            <Summary month={monthLabel(month)} days={days} roster={roster} totals={totals} cellOf={cellOf} today={today} batchOf={batchOf} />
            <Detail
              days={days}
              today={today}
              roster={roster}
              batchOf={batchOf}
              pending={pending}
              selected={day}
              cellOf={cellOf}
              onMark={saveMark}
              onOpenDay={(iso) => { openDay(iso); setReport("daily"); }}
            />
          </>
        )}
      </section>

      {report === "monthly" ? <LegendCard /> : null}
    </div>
  );
}

function monthlyPrintHref(month: string, audience: Audience, batchId: string) {
  const params = new URLSearchParams({ section: "attendance", month });
  if (batchId !== "all") params.set("batch", batchId);
  if (audience !== "all") params.set("audience", audience);
  return `/admin/print?${params.toString()}`;
}

function dailyPrintHref(day: string, audience: Audience, batchId: string) {
  const params = new URLSearchParams({ section: "attendance", date: day });
  if (batchId !== "all") params.set("batch", batchId);
  if (audience !== "all") params.set("audience", audience);
  return `/admin/print?${params.toString()}`;
}

function shortDay(iso: string) {
  const [year, month, date] = iso.split("-").map(Number);
  if (!year || !month || !date) return iso;
  return new Date(Date.UTC(year, month - 1, date)).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function shiftDay(iso: string, delta: number) {
  const [year, month, date] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, (month || 1) - 1, (date || 1) + delta)).toISOString().slice(0, 10);
}

function longDay(iso: string) {
  const [year, month, date] = iso.split("-").map(Number);
  if (!year || !month || !date) return iso;
  return new Date(Date.UTC(year, month - 1, date)).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function MonthMenu({
  month,
  choices,
  onPrevious,
  onNext,
  onChange,
}: {
  month: string;
  choices: string[];
  onPrevious: () => void;
  onNext: () => void;
  onChange: (key: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointer, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <div className="relative" ref={root}>
      <div className="flex items-center gap-1 rounded-xl bg-[#232a3d] px-1.5 py-1">
        <button type="button" aria-label="Previous month" onClick={onPrevious} className="grid size-8 place-items-center rounded-lg text-[#c5cde0] hover:bg-white/10">
          <ChevronLeft className="size-4" />
        </button>
        <button type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)} className="inline-flex h-8 items-center gap-2 rounded-lg px-2 text-sm font-medium text-white">
          <CalendarDays className="size-4 text-[#c4b5fd]" aria-hidden="true" />
          {monthLabel(month)}
        </button>
        <button type="button" aria-label="Next month" onClick={onNext} className="grid size-8 place-items-center rounded-lg text-[#c5cde0] hover:bg-white/10">
          <ChevronRight className="size-4" />
        </button>
      </div>
      {open ? (
        <ul className="absolute right-0 z-50 mt-2 max-h-80 w-56 overflow-auto rounded-2xl bg-[#2c354c] p-1.5 text-white shadow-2xl ring-1 ring-white/15">
          {choices.map((key) => (
            <li key={key}>
              <button
                type="button"
                onClick={() => { onChange(key); setOpen(false); }}
                className={`w-full rounded-xl px-3 py-2.5 text-left text-sm ${key === month ? "bg-[#4f6dff] font-medium" : "hover:bg-white/10"}`}
              >
                {monthLabel(key)}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function DateMenu({ day, today, onChange }: { day: string; today: string; onChange: (iso: string) => void }) {
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(day.slice(0, 7));
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) setVisible(day.slice(0, 7));
  }, [day, open]);
  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointer, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const days = daysOf(visible);
  const [year, month] = visible.split("-").map(Number);
  const lead = (new Date(Date.UTC(year || 2026, (month || 1) - 1, 1)).getUTCDay() + 6) % 7;
  return (
    <div className="relative" ref={root}>
      <div className="flex items-center gap-1 rounded-xl bg-[#232a3d] px-1.5 py-1">
        <button type="button" aria-label="Previous day" onClick={() => onChange(shiftDay(day, -1))} className="grid size-8 place-items-center rounded-lg text-[#c5cde0] hover:bg-white/10">
          <ChevronLeft className="size-4" />
        </button>
        <button type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)} className="inline-flex h-8 items-center gap-2 rounded-lg px-2 text-sm font-medium text-white">
          <CalendarDays className="size-4 text-[#86efac]" aria-hidden="true" />
          {shortDay(day)}
        </button>
        <button type="button" aria-label="Next day" onClick={() => onChange(shiftDay(day, 1))} className="grid size-8 place-items-center rounded-lg text-[#c5cde0] hover:bg-white/10">
          <ChevronRight className="size-4" />
        </button>
      </div>
      {open ? (
        <div className="absolute right-0 z-50 mt-2 w-[280px] rounded-2xl bg-[#2c354c] p-3 text-white shadow-2xl ring-1 ring-white/15">
          <div className="flex items-center justify-between gap-2">
            <button type="button" aria-label="Previous month" onClick={() => setVisible(shiftMonth(visible, -1))} className="grid size-8 place-items-center rounded-lg hover:bg-white/10">
              <ChevronLeft className="size-4" />
            </button>
            <p className="text-sm font-medium">{monthLabel(visible)}</p>
            <button type="button" aria-label="Next month" onClick={() => setVisible(shiftMonth(visible, 1))} className="grid size-8 place-items-center rounded-lg hover:bg-white/10">
              <ChevronRight className="size-4" />
            </button>
          </div>
          <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[11px] text-[#9aa6bd]">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label) => <span key={label}>{label}</span>)}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {Array.from({ length: lead }, (_, index) => <span key={`blank-${index}`} />)}
            {days.map((item) => {
              const selected = item.iso === day;
              const current = item.iso === today;
              return (
                <button
                  key={item.iso}
                  type="button"
                  onClick={() => { onChange(item.iso); setOpen(false); }}
                  className={`h-8 rounded-lg text-sm ${selected ? "bg-[#4f6dff] font-semibold text-white" : current ? "bg-white/15 text-white" : item.off ? "text-[#9aa6bd] hover:bg-white/10" : "hover:bg-white/10"}`}
                >
                  {item.day}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function DailyReport({
  day,
  roster,
  batchOf,
  pending,
  printHref,
  statusOf,
  onPrevious,
  onNext,
  onMark,
  onDay,
}: {
  day: string;
  roster: BatchMember[];
  batchOf: Map<string, TrainingBatch>;
  pending: string;
  printHref: string;
  statusOf: (memberId: string) => ClassDayStatus | "";
  onPrevious: () => void;
  onNext: () => void;
  onMark: (member: BatchMember, iso: string, status: Choice) => void;
  onDay: (kind: OffDayStatus) => void;
}) {
  const present = roster.filter((member) => statusOf(member.id) === "present").length;
  const absent = roster.filter((member) => statusOf(member.id) === "absent").length;
  const leave = roster.filter((member) => statusOf(member.id) === "leave").length;
  const late = roster.filter((member) => statusOf(member.id) === "late").length;
  const holiday = roster.filter((member) => statusOf(member.id) === "holiday").length;
  const noClass = roster.filter((member) => statusOf(member.id) === "cancelled" || statusOf(member.id) === "noclass").length;
  const unmarked = Math.max(roster.length - present - absent - leave - late - holiday - noClass, 0);
  const marked = present + late + absent + leave;
  const rate = marked ? Math.round(((present + late) / marked) * 100) : 0;
  return (
    <section id="daily-attendance" className="mt-4 rounded-2xl bg-[#1b2130] p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Daily attendance report</h2>
          <p className="mt-0.5 text-sm text-[#9aa6bd]">{longDay(day)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={printHref} className="inline-flex h-9 items-center gap-2 rounded-lg border border-emerald-400/35 bg-emerald-400/10 px-3 text-xs font-semibold text-emerald-300">
            <Download className="size-3.5" aria-hidden="true" />
            Print daily report
          </Link>
          <label className="sr-only" htmlFor="mark-whole-day">Mark the whole day</label>
          <select
            id="mark-whole-day"
            value=""
            disabled={pending !== "" || roster.length === 0}
            onChange={(event) => {
              const kind = event.target.value;
              if (isOffDay(kind)) onDay(kind);
            }}
            className="h-9 cursor-pointer rounded-lg bg-[#38bdf8] px-3 text-xs font-semibold text-[#082f49] outline-none disabled:opacity-50"
            style={{ colorScheme: "light" }}
          >
            <option value="">Mark whole day</option>
            {OFF_DAY_STATUSES.map((kind) => <option key={kind} value={kind}>{OFF_DAY_LABEL[kind]}</option>)}
          </select>
          <button type="button" aria-label="Previous day" onClick={onPrevious} className="grid size-9 place-items-center rounded-lg bg-[#232a3d] text-[#d5dced]">
            <ChevronLeft className="size-4" />
          </button>
          <button type="button" aria-label="Next day" onClick={onNext} className="grid size-9 place-items-center rounded-lg bg-[#232a3d] text-[#d5dced]">
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Stat label="Present" value={present} hint={longDay(day)} tone="text-emerald-300" />
        <Stat label="Absent" value={absent} hint="Marked absent" tone="text-rose-300" />
        <Stat label="Leave" value={leave} hint="Approved leave" tone="text-amber-300" />
        <Stat label="Late join" value={late} hint="Joined after the start" tone="text-fuchsia-300" />
        <Stat label="Holiday" value={holiday} hint="Holiday marks" tone="text-sky-300" />
        <Stat label="Cancelled / no class" value={noClass} hint="Not counted in attendance" tone="text-teal-300" />
        <Stat label="Not marked" value={unmarked} hint="Still open today" tone="text-[#d5dced]" />
        <Stat label="Attendance" value={`${rate}%`} hint={marked ? `${marked} class marks` : "No class marks yet"} tone="text-[#c4b5fd]" />
      </div>
      <ul className="mt-3 grid gap-2">
        {roster.length === 0 ? <li className="rounded-xl bg-[#232a3d] px-4 py-6 text-sm text-[#c5cde0]">No learners match this filter.</li> : null}
        {roster.map((member) => {
          const status = statusOf(member.id);
          const batch = batchOf.get(member.batchId);
          return (
            <li key={member.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-[#232a3d] px-3 py-2.5">
              <span className="grid size-10 shrink-0 place-items-center rounded-full text-xs font-semibold" style={{ background: avatarColor(member.fullName) }}>{initials(member.fullName)}</span>
              <span className="min-w-0 flex-1">
                <Link href={`/admin/people/${member.id}`} className="block truncate font-medium hover:underline">{member.fullName}</Link>
                <span className="block truncate text-sm text-[#9aa6bd]">{displayPhone(member.phone) || "No phone"}{member.note ? ` · ${member.note}` : ""}{batch ? ` · ${batch.name}` : ""}</span>
              </span>
              <select
                aria-label={`Attendance for ${member.fullName}`}
                disabled={pending === `${member.id}|${day}`}
                value={status}
                onChange={(event) => {
                  const next = event.target.value;
                  if (next === "" || isDayStatus(next)) onMark(member, day, next);
                }}
                className="h-9 rounded-xl bg-[#141824] px-3 text-sm text-white outline-none"
                style={{ colorScheme: "dark" }}
              >
                <option value="">{status ? "Clear mark" : "Mark"}</option>
                <option value="present">Present</option>
                <option value="absent">Absent</option>
                <option value="leave">Leave</option>
                <option value="late">Late join</option>
                <optgroup label="Whole day">
                  {OFF_DAY_STATUSES.map((kind) => <option key={kind} value={kind}>{OFF_DAY_LABEL[kind]}</option>)}
                </optgroup>
              </select>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Summary({
  month,
  days,
  roster,
  totals,
  cellOf,
  today,
  batchOf,
}: {
  month: string;
  days: ReturnType<typeof daysOf>;
  roster: BatchMember[];
  totals: Record<Cell, number>;
  cellOf: (memberId: string, iso: string, off: boolean) => Cell;
  today: string;
  batchOf: Map<string, TrainingBatch>;
}) {
  const attended = totals.present + totals.late;
  const marked = attended + totals.absent + totals.leave;
  const rate = marked ? Math.round((attended / marked) * 100) : 0;
  const daily = days.map((day) => ({
    ...day,
    count: day.iso > today ? 0 : roster.filter((member) => cellOf(member.id, day.iso, day.off) === "present").length,
  }));
  const peak = Math.max(1, ...daily.map((day) => day.count));
  const groups = (["student", "professional"] as const).map((key) => {
    const people = roster.filter((member) => batchOf.get(member.batchId)?.learnerType === key);
    let present = 0;
    let absent = 0;
    let leave = 0;
    let late = 0;
    let holiday = 0;
    let noClass = 0;
    for (const member of people) {
      for (const day of days) {
        if (day.iso > today) continue;
        const cell = cellOf(member.id, day.iso, day.off);
        if (cell === "present") present += 1;
        if (cell === "absent") absent += 1;
        if (cell === "leave") leave += 1;
        if (cell === "late") late += 1;
        if (cell === "holiday") holiday += 1;
        if (cell === "cancelled" || cell === "noclass") noClass += 1;
      }
    }
    return { key, people: people.length, present, absent, leave, late, holiday, noClass };
  }).filter((group) => group.people > 0);

  return (
    <div className="mt-4 grid gap-3">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Stat label="Present" value={totals.present} hint={month} tone="text-emerald-300" />
        <Stat label="Absent" value={totals.absent} hint="Marked days through today" tone="text-rose-300" />
        <Stat label="Leave" value={totals.leave} hint="Approved leave" tone="text-amber-300" />
        <Stat label="Late join" value={totals.late} hint="Joined after the start" tone="text-fuchsia-300" />
        <Stat label="Holiday" value={totals.holiday} hint="Holiday marks" tone="text-sky-300" />
        <Stat label="Cancelled / no class" value={totals.cancelled + totals.noclass} hint="Not counted in attendance" tone="text-teal-300" />
        <Stat label="Not marked" value={totals.open} hint="Weekdays still open" tone="text-[#d5dced]" />
        <Stat label="Attendance" value={`${rate}%`} hint={marked ? `${marked} class marks` : "No class marks yet"} tone="text-[#c4b5fd]" />
      </div>
      <div className="rounded-2xl bg-[#1b2130] p-4">
        <p className="text-sm font-medium">Present each day</p>
        <div className="mt-4 flex h-28 items-end gap-1">
          {daily.map((day) => (
            <div key={day.iso} className="flex h-full min-w-0 flex-1 flex-col justify-end" title={`${day.day} ${day.weekday}: ${day.iso > today ? "ahead" : `${day.count} present`}`}>
              <div className={`w-full rounded-t ${day.off ? "bg-[#6d5efc]/70" : "bg-emerald-400"}`} style={{ height: `${day.iso > today ? 4 : Math.max(4, (day.count / peak) * 100)}%` }} />
            </div>
          ))}
        </div>
        <div className="mt-2 flex justify-between text-[10px] text-[#9aa6bd]">
          <span>1</span>
          <span>{days.length}</span>
        </div>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        {groups.map((group) => (
          <article key={group.key} className="rounded-2xl bg-[#1b2130] p-4">
            <p className="text-xs font-semibold tracking-[0.14em] text-[#9aa6bd] uppercase">{group.key === "student" ? "Students" : "Professionals"}</p>
            <p className="mt-2 text-2xl font-semibold">{group.people} on the roster</p>
            <p className="mt-1 text-sm text-[#c5cde0]">{group.present} present · {group.absent} absent · {group.leave} leave · {group.late} late · {group.holiday} holiday{group.noClass ? ` · ${group.noClass} cancelled / no class` : ""}</p>
          </article>
        ))}
        {groups.length === 0 ? <p className="rounded-2xl bg-[#1b2130] px-4 py-6 text-sm text-[#c5cde0]">No learners match this filter.</p> : null}
      </div>
    </div>
  );
}

function Stat({ label, value, hint, tone }: { label: string; value: number | string; hint: string; tone: string }) {
  return (
    <article className="rounded-2xl bg-[#1b2130] px-4 py-3">
      <p className="text-xs text-[#9aa6bd]">{label}</p>
      <p className={`mt-1 text-3xl font-semibold tracking-tight ${tone}`}>{value}</p>
      <p className="mt-1 text-xs text-[#7f8aa3]">{hint}</p>
    </article>
  );
}

function Detail({
  days,
  today,
  roster,
  batchOf,
  pending,
  selected,
  cellOf,
  onMark,
  onOpenDay,
}: {
  days: ReturnType<typeof daysOf>;
  today: string;
  roster: BatchMember[];
  batchOf: Map<string, TrainingBatch>;
  pending: string;
  selected: string;
  cellOf: (memberId: string, iso: string, off: boolean) => Cell;
  onMark: (member: BatchMember, iso: string, status: Choice) => void;
  onOpenDay: (iso: string) => void;
}) {
  return (
    <div className="mt-4 overflow-hidden rounded-2xl bg-[#1b2130]">
      <div className="max-h-[70vh] overflow-auto">
        <table className="min-w-max border-separate border-spacing-0 text-sm">
          <thead>
            <tr className="text-[#9aa6bd]">
              <th className="sticky top-0 left-0 z-30 box-border hidden w-12 min-w-12 bg-[#1b2130] px-3 py-3 text-left font-medium lg:table-cell">#</th>
              <th className="sticky top-0 left-0 z-30 box-border w-40 min-w-40 bg-[#1b2130] px-3 py-3 text-left font-medium shadow-[8px_0_12px_-10px_rgb(0_0_0/0.8)] lg:w-56 lg:min-w-56 lg:shadow-none lg:left-12">Learner</th>
              <th className="sticky top-0 z-30 box-border hidden w-36 min-w-36 bg-[#1b2130] px-3 py-3 text-left font-medium shadow-[8px_0_12px_-10px_rgb(0_0_0/0.8)] lg:table-cell" style={{ left: 272 }}>Batch</th>
              {days.map((day) => (
                <th key={day.iso} className={`sticky top-0 z-20 w-12 px-1 py-1 text-center font-medium ${day.iso === selected ? "bg-[#4f6dff] text-white" : day.iso === today ? "bg-[#243056] text-white" : "bg-[#1b2130]"}`}>
                  <button type="button" onClick={() => onOpenDay(day.iso)} className="w-full rounded-lg py-1" aria-label={`Open ${day.iso} in the daily report`}>
                    <span className="block text-xs">{day.day}</span>
                    <span className={`block text-[10px] font-normal ${day.off ? "text-[#c4b5fd]" : day.iso === selected ? "text-white/80" : "text-[#7f8aa3]"}`}>{day.weekday}</span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {roster.map((member, index) => {
              const batch = batchOf.get(member.batchId);
              return (
                <tr key={member.id} className="group">
                  <td className="sticky left-0 z-10 box-border hidden w-12 min-w-12 bg-[#1b2130] px-3 py-3 text-[#9aa6bd] group-hover:bg-[#232a3d] lg:table-cell">{index + 1}</td>
                  <td className="sticky left-0 z-10 box-border w-40 min-w-40 max-w-40 bg-[#1b2130] px-3 py-2.5 shadow-[8px_0_12px_-10px_rgb(0_0_0/0.8)] group-hover:bg-[#232a3d] lg:w-56 lg:min-w-56 lg:max-w-56 lg:shadow-none lg:left-12">
                    <Link href={`/admin/people/${member.id}`} className="flex items-center gap-2.5">
                      <span className="grid size-9 shrink-0 place-items-center rounded-full text-[11px] font-semibold" style={{ background: avatarColor(member.fullName) }}>{initials(member.fullName)}</span>
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{member.fullName}</span>
                        <span className="block truncate text-[11px] text-[#7f8aa3]">{learnerCode(member, batch)}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="sticky z-10 box-border hidden w-36 min-w-36 bg-[#1b2130] px-3 py-3 shadow-[8px_0_12px_-10px_rgb(0_0_0/0.8)] group-hover:bg-[#232a3d] lg:table-cell" style={{ left: 272 }}>
                    <span className="text-xs tracking-wide text-[#d5dced] uppercase">{batch?.name || "Batch"}</span>
                  </td>
                  {days.map((day) => {
                    const cell = cellOf(member.id, day.iso, day.off);
                    const look = pill[cell];
                    const key = `${member.id}|${day.iso}`;
                    return (
                      <td key={day.iso} className={`px-1 py-2 text-center ${day.iso === selected ? "bg-[#4f6dff]/25" : day.iso === today ? "bg-[#243056]/80 group-hover:bg-[#2a3864]" : "group-hover:bg-[#232a3d]"}`}>
                        <span className={`relative inline-grid h-7 min-w-7 place-items-center rounded-full px-1 text-[10px] font-bold focus-within:ring-2 focus-within:ring-[#4f6dff] ${pending === key ? "opacity-50" : ""} ${look.className}`}>
                          {look.label}
                          <select
                            aria-label={`Attendance for ${member.fullName} on ${day.iso}`}
                            disabled={pending === key}
                            value={asMark(cell === "off" || cell === "open" ? undefined : cell)}
                            onChange={(event) => {
                              const next = event.target.value;
                              if (next === "" || isDayStatus(next)) onMark(member, day.iso, next);
                            }}
                            className="absolute inset-0 h-full w-full cursor-pointer appearance-none rounded-full opacity-0"
                            style={{ colorScheme: "dark" }}
                          >
                            <option value="">Not marked</option>
                            <option value="present">Present</option>
                            <option value="absent">Absent</option>
                            <option value="leave">Leave</option>
                            <option value="late">Late join</option>
                            <option value="holiday">Holiday</option>
                            <option value="cancelled">Class cancelled</option>
                            <option value="noclass">No class</option>
                          </select>
                        </span>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
        {roster.length === 0 ? <p className="px-4 py-8 text-sm text-[#c5cde0]">No learners match this filter.</p> : null}
      </div>
      <p className="border-t border-white/8 px-4 py-3 text-sm text-[#9aa6bd]">{roster.length} {roster.length === 1 ? "learner" : "learners"} · scroll down to see everyone</p>
      <p className="px-4 pb-3 text-xs text-[#7f8aa3]">Click a date to open that day in the daily report. Click a circle and choose present, absent, leave, late join, holiday, class cancelled, no class, or not marked.</p>
    </div>
  );
}


function LegendCard() {
  const items = [
    { label: "P Present", className: "bg-[#34d399]" },
    { label: "A Absent", className: "bg-[#fb7185]" },
    { label: "L Leave", className: "bg-[#fbbf24]" },
    { label: "LJ Late join", className: "bg-[#c084fc]" },
    { label: "H Holiday", className: "bg-[#38bdf8]" },
    { label: "CC Class cancelled", className: "bg-[#94a3b8]" },
    { label: "NC No class", className: "bg-[#5eead4]" },
    { label: "WO Week off", className: "bg-[#c4b5fd]" },
    { label: "— Not marked", className: "bg-[#31384c]" },
  ];
  return (
    <section className="rounded-[24px] bg-[#141824] px-4 py-4 sm:px-5">
      <h2 className="text-sm font-semibold">Attendance status legend</h2>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#d5dced]">
        {items.map((item) => (
          <li key={item.label} className="flex items-center gap-2">
            <span className={`size-3 rounded-full ${item.className}`} />
            {item.label}
          </li>
        ))}
      </ul>
    </section>
  );
}
