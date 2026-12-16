/**
 * Skilvantage desk assistant ("Ask AI").
 *
 * Like the portal's assistant, this is not a paid AI model: it reads the question for
 * keywords (absent, yesterday, not submitted, a batch or a student's name…), then works
 * the answer out exactly from the dashboard's own data. No internet calls, no cost.
 */
import { settleCash } from "@/lib/cash-book";
import { batchFeePayments, promiseState } from "@/lib/fee-dues";
import { programName } from "@/lib/palette";
import type { AttendanceMark, BatchMember, CashBook, CashEntry, ClassAssignment, Faculty, FacultyPay, FeePayment, FeePromise, TrainingBatch } from "@/lib/types";

export type AssistantData = {
  batches: TrainingBatch[];
  members: BatchMember[];
  marks: AttendanceMark[];
  assignments: ClassAssignment[];
  fees: FeePayment[];
  /** Teachers and their class / payment records. */
  faculty?: Faculty[];
  facultyPays?: FacultyPay[];
  /** Cash & Bank book. */
  cashBook?: CashBook;
  cashEntries?: CashEntry[];
  /** "Will pay on" promises from the Fee dues page. */
  feePromises?: FeePromise[];
  /** Today as YYYY-MM-DD in India time. */
  today: string;
};

export type Pill = { pill: "good" | "bad" | "warn" | "info" | "muted"; text: string };
export type Cell = string | number | Pill | { link: string; text: string };
export type AnswerTable = { title: string; cols: string[]; rows: Cell[][]; empty?: string };
export type Answer = {
  kind: "answer" | "help";
  title: string;
  sub?: string;
  tiles?: { label: string; value: string; tone?: "good" | "bad" | "warn" | "info" }[];
  tables?: AnswerTable[];
  notes?: string[];
  follow?: string[];
};

export const SUGGESTIONS = [
  "Who was absent today?",
  "Who was absent yesterday?",
  "Who is not marked today?",
  "Absent 3 or more times this month",
  "Attendance below 75% this month",
  "100% attendance this month",
  "Who has not submitted the latest assignment?",
  "Who submitted the latest assignment?",
  "Most pending assignments",
  "Submitted all assignments",
  "Never submitted an assignment",
  "Fees not paid this month",
  "Fees collected this month",
  "Who promised to pay today?",
  "Teacher payments this month",
  "Cash and bank balance",
  "Expenses this month",
  "Money in and out this month",
];

/* ---------------- small helpers ---------------- */

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

function iso(date: Date) {
  return date.toISOString().slice(0, 10);
}
function fromIso(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y || 1970, (m || 1) - 1, d || 1));
}
function addDays(day: string, n: number) {
  const date = fromIso(day);
  date.setUTCDate(date.getUTCDate() + n);
  return iso(date);
}
export function niceDay(day: string) {
  return fromIso(day).toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}
function niceMonth(key: string) {
  return fromIso(`${key}-01`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}
function rupees(n: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
}
function shortPhone(phone: string) {
  const digits = phone.replace(/\D/g, "").slice(-10);
  return digits.length === 10 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : phone;
}

/** Which day the question is about. Defaults to today. */
export function readDay(q: string, today: string): { day: string; said: boolean } {
  if (/\byesterday\b/.test(q)) return { day: addDays(today, -1), said: true };
  if (/\btoday\b/.test(q)) return { day: today, said: true };
  let m = q.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (m) return { day: `${m[1]}-${m[2]}-${m[3]}`, said: true };
  m = q.match(/\b(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?\b/);
  if (m) {
    const year = m[3] ? (m[3].length === 2 ? `20${m[3]}` : m[3]) : today.slice(0, 4);
    return { day: `${year}-${m[2]!.padStart(2, "0")}-${m[1]!.padStart(2, "0")}`, said: true };
  }
  m = q.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b(?:\s+(\d{4}))?/);
  if (m) return { day: `${m[3] || today.slice(0, 4)}-${String(MONTHS.indexOf(m[2]!) + 1).padStart(2, "0")}-${m[1]!.padStart(2, "0")}`, said: true };
  m = q.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?\b/);
  if (m) return { day: `${today.slice(0, 4)}-${String(MONTHS.indexOf(m[1]!) + 1).padStart(2, "0")}-${m[2]!.padStart(2, "0")}`, said: true };
  const weekday = DAYS.findIndex((name) => new RegExp(`\\b${name}\\b`).test(q));
  if (weekday >= 0) {
    const now = fromIso(today).getUTCDay();
    const back = (now - weekday + 7) % 7 || (/\blast\b/.test(q) ? 7 : 0);
    return { day: addDays(today, -back), said: true };
  }
  return { day: today, said: false };
}

/** Which month the question is about. Defaults to this month. */
export function readMonth(q: string, today: string): string {
  if (/\blast month\b|\bprevious month\b/.test(q)) return addDays(`${today.slice(0, 7)}-01`, -1).slice(0, 7);
  const m = q.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b(?:\s+(\d{4}))?/);
  if (m && !/\b\d{1,2}(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/.test(q)) {
    return `${m[2] || today.slice(0, 4)}-${String(MONTHS.indexOf(m[1]!) + 1).padStart(2, "0")}`;
  }
  return today.slice(0, 7);
}

/** "more than 3" → 4, "at least 3" / "3 or more" / "3+" → 3. */
function readNumber(q: string, fallback: number) {
  const strict = q.match(/(?:\bmore than|\bover|\babove|>)\s*(\d+)/);
  if (strict) return Number(strict[1]) + 1;
  const m = q.match(/(?:\bat least|>=|\bminimum|\bmin)\s*(\d+)/) || q.match(/\b(\d+)\s*(?:\+|or more\b|times or more)/);
  return m ? Number(m[1]) : fallback;
}

/** Batches (and group) named in the question. Empty = all. */
function readScope(q: string, data: AssistantData) {
  const named = data.batches.filter((batch) => new RegExp(`\\b${batch.name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(q));
  if (named.length) return { batches: named, label: named.map((b) => b.name).join(", ") };
  if (/\bprofessionals?\b|\bworking\b/.test(q)) {
    const list = data.batches.filter((b) => b.learnerType === "professional");
    return { batches: list, label: "Professionals" };
  }
  if (/\bstudents\b/.test(q) && !/\bwhich students\b|\bstudents who\b/.test(q)) {
    const list = data.batches.filter((b) => b.learnerType === "student");
    if (list.length < data.batches.length) return { batches: list, label: "Students" };
  }
  return { batches: data.batches, label: "All batches" };
}

const words = (text: string) => text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean);

const STOP = new Set(
  "who what when which is are was were the a an of for about on in to me show give tell details detail info information profile report record status attendance fees fee assignment assignments payment payments student students did do does has have not submitted absent present leave today yesterday this last month week all and or with his her their how many much paid pay pending batch".split(" "),
);

/** Students whose name matches the meaningful words in the question. */
function findPeople(q: string, data: AssistantData) {
  const tokens = words(q).filter((w) => w.length > 1 && !STOP.has(w) && !data.batches.some((b) => b.name.toLowerCase() === w));
  if (!tokens.length) return { tokens, people: [] as BatchMember[] };
  const scored = data.members
    .map((member) => {
      const parts = words(member.fullName);
      const hits = tokens.filter((t) => parts.some((p) => p.startsWith(t) || (t.length >= 4 && p.includes(t)))).length;
      return { member, hits };
    })
    .filter((x) => x.hits > 0);
  const best = Math.max(0, ...scored.map((x) => x.hits));
  return { tokens, people: scored.filter((x) => x.hits === best).map((x) => x.member) };
}

/* ---------------- data views ---------------- */

function roster(data: AssistantData, batches: TrainingBatch[]) {
  const ids = new Set(batches.map((b) => b.id));
  return data.members.filter((m) => ids.has(m.batchId)).sort((a, b) => a.fullName.localeCompare(b.fullName));
}
function batchName(data: AssistantData, id: string) {
  return data.batches.find((b) => b.id === id)?.name || "—";
}
const personLink = (member: BatchMember): Cell => ({ link: `/admin/people/${member.id}`, text: member.fullName });
const OFF = new Set(["holiday", "cancelled", "noclass"]);

function monthStats(data: AssistantData, member: BatchMember, month: string) {
  const own = data.marks.filter((m) => m.memberId === member.id && m.date.startsWith(month) && m.date <= data.today);
  const present = own.filter((m) => m.status === "present" || m.status === "late").length;
  const absent = own.filter((m) => m.status === "absent").length;
  const leave = own.filter((m) => m.status === "leave").length;
  const counted = own.filter((m) => !OFF.has(m.status)).length;
  return { present, absent, leave, counted, rate: counted ? Math.round((present / counted) * 100) : null, absentDays: own.filter((m) => m.status === "absent").map((m) => m.date).sort() };
}

/* ---------------- answers ---------------- */

function attendanceOnDay(q: string, data: AssistantData): Answer {
  const { day } = readDay(q, data.today);
  const scope = readScope(q, data);
  const people = roster(data, scope.batches);
  const markOf = new Map(data.marks.filter((m) => m.date === day).map((m) => [m.memberId, m.status]));
  const want =
    /\bnot marked\b|\bunmarked\b|\bpending mark|\bnot yet marked\b/.test(q) ? "open"
    : /\bpresent\b|\bcame\b|\battended\b/.test(q) && !/\babsent\b/.test(q) ? "present"
    : /\bleave\b/.test(q) && !/\babsent\b/.test(q) ? "leave"
    : /\blate\b/.test(q) ? "late"
    : "absent";
  const pick = people.filter((m) => {
    const s = markOf.get(m.id);
    if (want === "open") return !s;
    if (want === "present") return s === "present" || s === "late";
    return s === want;
  });
  const count = (fn: (s: string | undefined) => boolean) => people.filter((m) => fn(markOf.get(m.id))).length;
  const present = count((s) => s === "present" || s === "late");
  const absent = count((s) => s === "absent");
  const leave = count((s) => s === "leave");
  const open = count((s) => !s);
  const off = count((s) => !!s && OFF.has(s));
  const rated = present + absent + leave;
  const label = { open: "Not marked", present: "Present", leave: "On leave", late: "Late join", absent: "Absent" }[want];
  const notes: string[] = [];
  if (off && off === people.length - open) notes.push(`This day is marked as a holiday / no class for ${off} ${off === 1 ? "learner" : "learners"}.`);
  if (day > data.today) notes.push("That date is in the future, so nothing is marked yet.");
  return {
    kind: "answer",
    title: `${label} · ${niceDay(day)}`,
    sub: `${scope.label} · ${people.length} learners`,
    tiles: [
      { label: "Present", value: String(present), tone: "good" },
      { label: "Absent", value: String(absent), tone: "bad" },
      { label: "Leave", value: String(leave), tone: "warn" },
      { label: "Unmarked", value: String(open) },
      { label: "Rate", value: rated ? `${Math.round((present / rated) * 100)}%` : "—", tone: "info" },
    ],
    tables: [{
      title: `${label} (${pick.length})`,
      cols: ["Name", "Batch", "Phone"],
      rows: pick.map((m) => [personLink(m), batchName(data, m.batchId), shortPhone(m.phone)]),
      empty: want === "absent" ? "Nobody was marked absent. 🎉" : want === "open" ? "Everyone is marked." : "No one in this list.",
    }],
    notes,
    follow: want === "absent" ? [`Who is not marked ${day === data.today ? "today" : "on " + niceDay(day)}?`, "Absent 3 or more times this month"] : ["Who was absent today?", "Attendance below 75% this month"],
  };
}

function frequentAbsentees(q: string, data: AssistantData): Answer {
  const month = readMonth(q, data.today);
  const min = readNumber(q, 3);
  const scope = readScope(q, data);
  const rows = roster(data, scope.batches)
    .map((m) => ({ m, s: monthStats(data, m, month) }))
    .filter((x) => x.s.absent >= min)
    .sort((a, b) => b.s.absent - a.s.absent || a.m.fullName.localeCompare(b.m.fullName));
  return {
    kind: "answer",
    title: `Absent ${min}+ times · ${niceMonth(month)}`,
    sub: scope.label,
    tiles: [{ label: "Students", value: String(rows.length), tone: rows.length ? "bad" : "good" }],
    tables: [{
      title: "Frequent absentees",
      cols: ["Name", "Batch", "Absent", "Attendance", "Absent on"],
      rows: rows.map(({ m, s }) => [personLink(m), batchName(data, m.batchId), s.absent, s.rate === null ? "—" : `${s.rate}%`, s.absentDays.map((d) => Number(d.slice(8))).join(", ")]),
      empty: `No one was absent ${min} or more times.`,
    }],
    follow: ["Attendance below 75% this month", "Who was absent today?"],
  };
}

/** Overall (all marked days) or one month. */
function readPeriod(q: string, today: string): { month: string | null; label: string } {
  if (/\boverall\b|\ball time\b|\btotal\b|\btraining\b|\bso far\b|\bfrom (the )?start\b|\bsince joining\b/.test(q)) return { month: null, label: "Overall" };
  const month = readMonth(q, today);
  return { month, label: niceMonth(month) };
}

function rateStats(data: AssistantData, member: BatchMember, month: string | null) {
  if (month) return monthStats(data, member, month);
  const own = data.marks.filter((m) => m.memberId === member.id && m.date <= data.today);
  const present = own.filter((m) => m.status === "present" || m.status === "late").length;
  const absent = own.filter((m) => m.status === "absent").length;
  const leave = own.filter((m) => m.status === "leave").length;
  const counted = own.filter((m) => !OFF.has(m.status)).length;
  return { present, absent, leave, counted, rate: counted ? Math.round((present / counted) * 100) : null, absentDays: own.filter((m) => m.status === "absent").map((m) => m.date).sort() };
}

/**
 * "below 75%", "less than 60%" → under the limit.
 * "100%", "perfect / full attendance", "never absent", "above 90%", "at least 80%" → at or over it.
 */
function attendanceRate(q: string, data: AssistantData): Answer {
  const period = readPeriod(q, data.today);
  const scope = readScope(q, data);
  const pct = q.match(/(\d{1,3})\s*(?:%|percent)/);
  const low = /\bbelow\b|\bless than\b|\bunder\b|\blow\b|\bpoor\b|\bweak\b|<\s*\d/.test(q);
  const perfect = /\bperfect\b|\bfull attendance\b|\bnever (been )?absent\b|\bno absen|\b100\s*(?:%|percent)/.test(q);
  const strictHigh = /\babove\b|\bmore than\b|\bover\b|\bgreater than\b|>\s*\d/.test(q) && !/>=/.test(q);
  const limit = perfect ? 100 : pct ? Math.min(100, Number(pct[1])) : low ? 75 : 90;
  const all = roster(data, scope.batches)
    .map((member) => ({ member, s: rateStats(data, member, period.month) }))
    .filter((x) => x.s.rate !== null);
  const avg = all.length ? Math.round(all.reduce((sum, x) => sum + (x.s.rate ?? 0), 0) / all.length) : null;
  const rows = low
    ? all.filter((x) => (x.s.rate ?? 100) < limit).sort((a, b) => (a.s.rate ?? 0) - (b.s.rate ?? 0))
    : all.filter((x) => (strictHigh && !perfect ? (x.s.rate ?? 0) > limit : (x.s.rate ?? 0) >= limit)).sort((a, b) => (b.s.rate ?? 0) - (a.s.rate ?? 0) || b.s.present - a.s.present || a.member.fullName.localeCompare(b.member.fullName));
  const title = low ? `Attendance below ${limit}%` : perfect ? "100% attendance" : `Attendance ${strictHigh ? "above" : "at least"} ${limit}%`;
  const other = period.month ? "overall" : "this month";
  const scopeWord = scope.label === "All batches" ? "" : ` in ${scope.label}`;
  return {
    kind: "answer",
    title: `${title} · ${period.label}`,
    sub: `${scope.label} · ${all.length} learners with marked classes`,
    tiles: [
      { label: low ? "Below limit" : "Learners", value: String(rows.length), tone: low ? (rows.length ? "bad" : "good") : rows.length ? "good" : "warn" },
      { label: "Average", value: avg === null ? "—" : `${avg}%`, tone: "info" },
    ],
    tables: [{
      title: "Learners",
      cols: ["Name", "Batch", "Attendance", "Present", "Absent", "Leave"],
      rows: rows.map(({ member, s }) => [
        personLink(member),
        batchName(data, member.batchId),
        { pill: (s.rate ?? 0) >= 90 ? "good" : (s.rate ?? 0) >= 75 ? "info" : (s.rate ?? 0) >= 50 ? "warn" : "bad", text: `${s.rate}%` },
        s.present,
        s.absent,
        s.leave,
      ]),
      empty: low ? `Everyone is at ${limit}% or above.` : perfect ? "No one has 100% attendance for this period yet." : `No one is at ${limit}% or above.`,
    }],
    notes: period.month ? [] : ["Overall counts every marked class since the batch started. Holidays and no-class days are left out."],
    follow: [
      `${perfect ? "100% attendance" : low ? `Attendance below ${limit}%` : `Attendance at least ${limit}%`}${scopeWord} ${other}`,
      low ? `100% attendance${scopeWord} this month` : `Attendance below 75%${scopeWord} this month`,
    ],
  };
}

function assignmentStatus(q: string, data: AssistantData): Answer {
  const scope = readScope(q, data);
  const ids = new Set(scope.batches.map((b) => b.id));
  const pool = data.assignments.filter((a) => ids.has(a.batchId));
  const titles = [...new Set(pool.map((a) => a.title))];
  // A named assignment ("sql practice set"), a date, or the latest one.
  const named = titles.filter((t) => q.includes(t.toLowerCase())).sort((a, b) => b.length - a.length)[0]
    || titles.find((t) => { const w = words(t).filter((x) => x.length > 2 && !STOP.has(x)); return w.length > 0 && w.every((x) => q.includes(x)); });
  const { day, said } = readDay(q, data.today);
  let chosen = pool;
  let what = "";
  if (named) {
    chosen = pool.filter((a) => a.title === named);
    what = named;
  } else if (said) {
    chosen = pool.filter((a) => a.dueOn === day);
    what = `Due ${niceDay(day)}`;
  } else {
    const latest = pool.filter((a) => a.dueOn <= data.today).map((a) => a.dueOn).sort().at(-1) || pool.map((a) => a.dueOn).sort().at(-1);
    chosen = latest ? pool.filter((a) => a.dueOn === latest) : [];
    what = latest ? `Latest · due ${niceDay(latest)}` : "Latest assignment";
  }
  const done = (a: ClassAssignment) => a.status === "submitted" || a.status === "late";
  const wantLate = /\blate\b/.test(q);
  const wantDone = wantLate || (/\b(who|which)\b.*\bsubmitted\b/.test(q) && !/\bnot\b|\bhaven'?t\b|\bhasn'?t\b|\bdidn'?t\b|\bpending\b/.test(q));
  const pick = chosen.filter((a) => (wantLate ? a.status === "late" : wantDone ? done(a) : !done(a)));
  const member = (id: string) => data.members.find((m) => m.id === id);
  const submitted = chosen.filter(done).length;
  return {
    kind: "answer",
    title: wantLate ? "Late submissions" : wantDone ? "Submitted" : "Not submitted yet",
    sub: `${what}${scope.label !== "All batches" ? ` · ${scope.label}` : ""}`,
    tiles: [
      { label: "Given to", value: String(chosen.length) },
      { label: "Submitted", value: String(submitted), tone: "good" },
      { label: "Pending", value: String(chosen.length - submitted), tone: "bad" },
      { label: "Handed in", value: chosen.length ? `${Math.round((submitted / chosen.length) * 100)}%` : "—", tone: "info" },
    ],
    tables: [{
      title: `${wantLate ? "Late submission" : wantDone ? "Submitted" : "Pending"} (${pick.length})`,
      cols: ["Name", "Batch", "Assignment", "Due", "Status"],
      rows: pick
        .map((a) => ({ a, m: member(a.memberId) }))
        .filter((x): x is { a: ClassAssignment; m: BatchMember } => !!x.m)
        .sort((x, y) => x.m.fullName.localeCompare(y.m.fullName) || x.a.title.localeCompare(y.a.title))
        .map(({ a, m }) => [personLink(m), batchName(data, a.batchId), a.title, niceDay(a.dueOn), { pill: a.status === "late" ? "warn" : a.status === "submitted" ? "good" : "bad", text: a.status === "late" ? "Late submission" : a.status === "submitted" ? "Submitted" : "Pending" }]),
      empty: chosen.length === 0 ? "No assignment found for that. Try the assignment name or a date." : wantLate ? "No late submissions." : wantDone ? "No one has submitted yet." : "Everyone has submitted. 🎉",
    }],
    follow: wantDone ? ["Who has not submitted the latest assignment?", "Most pending assignments"] : ["Who submitted the latest assignment?", "Most pending assignments"],
  };
}

/** Assignments given in a period (due on or before today), per learner. */
function workStats(data: AssistantData, member: BatchMember, month: string | null) {
  const own = data.assignments.filter((a) => a.memberId === member.id && a.dueOn <= data.today && (!month || a.dueOn.startsWith(month)));
  const done = own.filter((a) => a.status === "submitted" || a.status === "late").length;
  const late = own.filter((a) => a.status === "late").length;
  return { total: own.length, done, late, pending: own.length - done, rate: own.length ? Math.round((done / own.length) * 100) : null };
}

/** For assignments, "overall" is the default; say "this month" / a month name to narrow it. */
function readWorkPeriod(q: string, today: string): { month: string | null; label: string } {
  if (/\bthis month\b|\blast month\b|\bprevious month\b|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/.test(q)) {
    const month = readMonth(q, today);
    return { month, label: niceMonth(month) };
  }
  return { month: null, label: "Overall" };
}

/**
 * Per-learner submission: "submitted all assignments", "100%", "below 50%", "at least 80%",
 * "never submitted any", "more than 3 pending", "3 or more pending".
 */
function assignmentRate(q: string, data: AssistantData): Answer {
  const period = readWorkPeriod(q, data.today);
  const scope = readScope(q, data);
  const all = roster(data, scope.batches).map((member) => ({ member, s: workStats(data, member, period.month) })).filter((x) => x.s.total > 0);
  const pendingCount = /\bpending\b|\bnot submitted\b|\bmissed\b|\bdue\b/.test(q) && /\d/.test(q) && !/%|percent/.test(q);
  const never = /\bnever\b|\bnot (a )?single\b|\bnone\b|\bzero\b|\bno assignments? submitted\b|\bnothing submitted\b|\bnot submitted any\b|\bhaven'?t submitted any\b/.test(q);
  const pct = q.match(/(\d{1,3})\s*(?:%|percent)/);
  const low = /\bbelow\b|\bless than\b|\bunder\b|\blow\b|\bpoor\b|\bweak\b/.test(q);
  const perfect = !low && (/\ball (the |their )?assignments\b|\bevery assignment\b|\bfully\b|\bcompleted all\b|\bnothing pending\b|\bno pending\b|\b100\s*(?:%|percent)/.test(q));
  const strictHigh = /\babove\b|\bmore than\b|\bover\b|\bgreater than\b/.test(q);
  let rows = all;
  let title = "";
  let empty = "";
  if (pendingCount) {
    const min = readNumber(q, 3);
    rows = all.filter((x) => x.s.pending >= min).sort((a, b) => b.s.pending - a.s.pending || a.member.fullName.localeCompare(b.member.fullName));
    title = `${min}+ pending assignments`;
    empty = `No one has ${min} or more pending.`;
  } else if (never) {
    rows = all.filter((x) => x.s.done === 0).sort((a, b) => b.s.total - a.s.total || a.member.fullName.localeCompare(b.member.fullName));
    title = "Never submitted an assignment";
    empty = "Everyone has submitted at least one assignment. 🎉";
  } else if (perfect) {
    rows = all.filter((x) => x.s.pending === 0).sort((a, b) => b.s.total - a.s.total || a.member.fullName.localeCompare(b.member.fullName));
    title = "Submitted every assignment";
    empty = "No one has submitted every assignment yet.";
  } else {
    const limit = pct ? Math.min(100, Number(pct[1])) : low ? 50 : 80;
    rows = low
      ? all.filter((x) => (x.s.rate ?? 0) < limit).sort((a, b) => (a.s.rate ?? 0) - (b.s.rate ?? 0) || b.s.pending - a.s.pending)
      : all.filter((x) => (strictHigh ? (x.s.rate ?? 0) > limit : (x.s.rate ?? 0) >= limit)).sort((a, b) => (b.s.rate ?? 0) - (a.s.rate ?? 0) || a.member.fullName.localeCompare(b.member.fullName));
    title = low ? `Submission below ${limit}%` : `Submission ${strictHigh ? "above" : "at least"} ${limit}%`;
    empty = low ? `Everyone has handed in ${limit}% or more.` : `No one has handed in ${limit}% or more.`;
  }
  const given = all.reduce((sum, x) => sum + x.s.total, 0);
  const handed = all.reduce((sum, x) => sum + x.s.done, 0);
  const scopeWord = scope.label === "All batches" ? "" : ` in ${scope.label}`;
  const other = period.month ? "overall" : "this month";
  return {
    kind: "answer",
    title: `${title} · ${period.label}`,
    sub: `${scope.label} · ${all.length} learners with assignments`,
    tiles: [
      { label: "Learners", value: String(rows.length), tone: never || pendingCount || /below/.test(title) ? (rows.length ? "bad" : "good") : rows.length ? "good" : "warn" },
      { label: "Handed in", value: given ? `${Math.round((handed / given) * 100)}%` : "—", tone: "info" },
      { label: "Pending", value: String(given - handed), tone: "warn" },
    ],
    tables: [{
      title: "Learners",
      cols: ["Name", "Batch", "Handed in", "Done", "Pending", "Given"],
      rows: rows.map(({ member, s }) => [
        personLink(member),
        batchName(data, member.batchId),
        { pill: (s.rate ?? 0) >= 90 ? "good" : (s.rate ?? 0) >= 60 ? "info" : (s.rate ?? 0) >= 30 ? "warn" : "bad", text: `${s.rate}%` },
        s.done,
        s.pending,
        s.total,
      ]),
      empty,
    }],
    notes: ["Counts assignments due on or before today. Submitted and late submission both count as handed in."],
    follow: [
      `${never ? "Never submitted an assignment" : perfect ? "Submitted all assignments" : title}${scopeWord} ${other}`,
      perfect ? `Assignment submission below 50%${scopeWord}` : `Submitted all assignments${scopeWord}`,
    ],
  };
}

/** "assignments this month in wise": each assignment with how many handed in. */
function assignmentList(q: string, data: AssistantData): Answer {
  const period = readWorkPeriod(q, data.today);
  const scope = readScope(q, data);
  const ids = new Set(scope.batches.map((b) => b.id));
  const pool = data.assignments.filter((a) => ids.has(a.batchId) && (!period.month || a.dueOn.startsWith(period.month)));
  const groups = new Map<string, ClassAssignment[]>();
  for (const a of pool) {
    const key = `${a.dueOn}|${a.batchId}|${a.title}`;
    groups.set(key, [...(groups.get(key) || []), a]);
  }
  const rows = [...groups.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([key, list]) => {
      const [dueOn, batchId, title] = key.split("|");
      const done = list.filter((a) => a.status !== "pending").length;
      const rate = Math.round((done / list.length) * 100);
      return [niceDay(dueOn!), title!, batchName(data, batchId!), `${done}/${list.length}`, { pill: rate >= 80 ? "good" : rate >= 50 ? "info" : rate >= 25 ? "warn" : "bad", text: `${rate}%` }] as Cell[];
    });
  const done = pool.filter((a) => a.status !== "pending").length;
  return {
    kind: "answer",
    title: `Assignments · ${period.label}`,
    sub: scope.label,
    tiles: [
      { label: "Assignments", value: String(groups.size) },
      { label: "Handed in", value: pool.length ? `${Math.round((done / pool.length) * 100)}%` : "—", tone: "info" },
      { label: "Pending", value: String(pool.length - done), tone: "warn" },
    ],
    tables: [{ title: "Each assignment", cols: ["Due", "Assignment", "Batch", "Done", "Rate"], rows, empty: "No assignments in this period." }],
    follow: ["Who has not submitted the latest assignment?", "Submitted all assignments"],
  };
}

function mostLate(q: string, data: AssistantData): Answer {
  const scope = readScope(q, data);
  const rows = roster(data, scope.batches)
    .map((m) => ({ m, s: workStats(data, m, null) }))
    .filter((x) => x.s.late > 0)
    .sort((a, b) => b.s.late - a.s.late || a.m.fullName.localeCompare(b.m.fullName));
  return {
    kind: "answer",
    title: "Most late submissions",
    sub: scope.label,
    tables: [{ title: "Learners", cols: ["Name", "Batch", "Late", "Handed in", "Given"], rows: rows.map(({ m, s }) => [personLink(m), batchName(data, m.batchId), s.late, s.done, s.total]), empty: "No late submissions. 🎉" }],
    follow: ["Who submitted the latest assignment late?", "Most pending assignments"],
  };
}

function mostPending(q: string, data: AssistantData): Answer {
  const scope = readScope(q, data);
  const people = roster(data, scope.batches);
  const rows = people
    .map((m) => {
      const own = data.assignments.filter((a) => a.memberId === m.id);
      const pending = own.filter((a) => a.status === "pending").length;
      return { m, total: own.length, pending };
    })
    .filter((x) => x.pending > 0)
    .sort((a, b) => b.pending - a.pending || a.m.fullName.localeCompare(b.m.fullName))
    .slice(0, 25);
  return {
    kind: "answer",
    title: "Most pending assignments",
    sub: scope.label,
    tables: [{
      title: "Learners with pending work",
      cols: ["Name", "Batch", "Pending", "Total given", "Handed in"],
      rows: rows.map(({ m, total, pending }) => [personLink(m), batchName(data, m.batchId), pending, total, total ? `${Math.round(((total - pending) / total) * 100)}%` : "—"]),
      empty: "No pending assignments. 🎉",
    }],
    follow: ["Who has not submitted the latest assignment?"],
  };
}

function feesView(q: string, data: AssistantData): Answer {
  const month = readMonth(q, data.today);
  const scope = readScope(q, data);
  const people = roster(data, scope.batches);
  const ids = new Set(people.map((m) => m.id));
  const inMonth = data.fees.filter((f) => ids.has(f.memberId) && f.paidOn.startsWith(month));
  const total = inMonth.reduce((sum, f) => sum + f.amount, 0);
  const paidIds = new Set(inMonth.map((f) => f.memberId));
  const wantPaid = /\b(who )?paid\b/.test(q) && !/\bnot paid\b|\bunpaid\b|\bpending\b|\bdue\b|\bhaven'?t\b|\bhasn'?t\b|\bdidn'?t\b/.test(q) || /\bcollect/.test(q);
  const member = (id: string) => data.members.find((m) => m.id === id)!;
  const tables: AnswerTable[] = wantPaid
    ? [{
        title: `Payments in ${niceMonth(month)} (${inMonth.length})`,
        cols: ["Name", "Batch", "Amount", "Mode", "Paid on"],
        rows: [...inMonth].sort((a, b) => a.paidOn.localeCompare(b.paidOn)).map((f) => [personLink(member(f.memberId)), batchName(data, f.batchId), rupees(f.amount), f.kind.toUpperCase(), niceDay(f.paidOn)]),
        empty: "No payments recorded this month.",
      }]
    : [{
        title: `No payment in ${niceMonth(month)} (${people.length - paidIds.size})`,
        cols: ["Name", "Batch", "Last paid", "Total paid", "Phone"],
        rows: people.filter((m) => !paidIds.has(m.id)).map((m) => {
          const own = data.fees.filter((f) => f.memberId === m.id).sort((a, b) => a.paidOn.localeCompare(b.paidOn));
          const last = own.at(-1);
          return [personLink(m), batchName(data, m.batchId), last ? niceDay(last.paidOn) : { pill: "bad", text: "Never" }, rupees(own.reduce((s, f) => s + f.amount, 0)), shortPhone(m.phone)];
        }),
        empty: "Everyone has paid this month. 🎉",
      }];
  return {
    kind: "answer",
    title: wantPaid ? `Fees collected · ${niceMonth(month)}` : `Fees not paid · ${niceMonth(month)}`,
    sub: scope.label,
    tiles: [
      { label: "Collected", value: rupees(total), tone: "good" },
      { label: "Paid", value: String(paidIds.size), tone: "info" },
      { label: "Not paid", value: String(people.length - paidIds.size), tone: "bad" },
    ],
    tables,
    notes: wantPaid ? [] : ["“Not paid” means no payment was recorded in this month. It doesn't know each student's instalment plan."],
    follow: wantPaid ? ["Fees not paid this month"] : ["Fees collected this month"],
  };
}

function personDetails(member: BatchMember, data: AssistantData): Answer {
  const month = data.today.slice(0, 7);
  const s = monthStats(data, member, month);
  const all = data.marks.filter((m) => m.memberId === member.id && !OFF.has(m.status) && m.date <= data.today);
  const allPresent = all.filter((m) => m.status === "present" || m.status === "late").length;
  const work = data.assignments.filter((a) => a.memberId === member.id);
  const done = work.filter((a) => a.status !== "pending").length;
  const fees = data.fees.filter((f) => f.memberId === member.id).sort((a, b) => a.paidOn.localeCompare(b.paidOn));
  const pending = work.filter((a) => a.status === "pending").sort((a, b) => b.dueOn.localeCompare(a.dueOn));
  return {
    kind: "answer",
    title: member.fullName,
    sub: `${batchName(data, member.batchId)} · ${shortPhone(member.phone)}${member.note ? ` · ${member.note}` : ""}`,
    tiles: [
      { label: "Attendance (all)", value: all.length ? `${Math.round((allPresent / all.length) * 100)}%` : "—", tone: "info" },
      { label: `This month`, value: s.rate === null ? "—" : `${s.rate}%`, tone: (s.rate ?? 100) < 75 ? "bad" : "good" },
      { label: "Assignments", value: `${done}/${work.length}`, tone: "info" },
      { label: "Fees paid", value: rupees(fees.reduce((sum, f) => sum + f.amount, 0)), tone: "good" },
    ],
    tables: [
      { title: `Absent this month (${s.absent})`, cols: ["Date"], rows: s.absentDays.map((d) => [niceDay(d)]), empty: "No absences this month." },
      { title: `Pending assignments (${pending.length})`, cols: ["Assignment", "Due"], rows: pending.slice(0, 10).map((a) => [a.title, niceDay(a.dueOn)]), empty: "Nothing pending. 🎉" },
      { title: `Payments (${fees.length})`, cols: ["Paid on", "Amount", "Mode"], rows: fees.slice(-6).reverse().map((f) => [niceDay(f.paidOn), rupees(f.amount), f.kind.toUpperCase()]), empty: "No payments recorded." },
    ],
    follow: [`Open profile`],
  };
}

/* ---------------- teachers ---------------- */

/** Classes, gross, deductions, paid and still-due for one teacher in a month (or overall). */
function teacherStats(data: AssistantData, teacher: Faculty, month: string | null) {
  const own = (data.facultyPays || []).filter((p) => p.teacherId === teacher.id && (!month || p.classDate.startsWith(month)));
  const taken = own.filter((p) => p.kind !== "deducted");
  const gross = taken.reduce((sum, p) => sum + p.amount, 0);
  const deduction = own.filter((p) => p.kind === "deducted").reduce((sum, p) => sum + p.amount, 0);
  const paid = taken.filter((p) => p.status === "paid").reduce((sum, p) => sum + p.amount, 0);
  const net = Math.max(0, gross - deduction);
  return { classes: taken.length, gross, deduction, net, paid, due: Math.max(0, net - paid), taken };
}

function teacherPeriod(q: string, today: string): { month: string | null; label: string } {
  if (/\boverall\b|\ball time\b|\bso far\b|\btotal\b(?! classes)/.test(q) && !/\bthis month\b/.test(q)) return { month: null, label: "Overall" };
  const month = readMonth(q, today);
  return { month, label: niceMonth(month) };
}

function teachersView(q: string, data: AssistantData): Answer {
  const period = teacherPeriod(q, data.today);
  const teachers = data.faculty || [];
  const rows = teachers.map((t) => ({ t, s: teacherStats(data, t, period.month) }));
  const onlyDue = /\bdue\b|\bpending\b|\bunpaid\b|\bnot paid\b|\bto pay\b|\bowe\b|\bbalance\b/.test(q);
  const shown = (onlyDue ? rows.filter((x) => x.s.due > 0) : rows.filter((x) => x.s.classes > 0 || x.s.paid > 0 || !period.month))
    .sort((a, b) => b.s.due - a.s.due || b.s.classes - a.s.classes || a.t.fullName.localeCompare(b.t.fullName));
  const sum = (key: "gross" | "deduction" | "net" | "paid" | "due" | "classes") => rows.reduce((total, x) => total + x.s[key], 0);
  return {
    kind: "answer",
    title: `${onlyDue ? "Teacher pay still due" : "Teacher payments"} · ${period.label}`,
    sub: `${teachers.length} ${teachers.length === 1 ? "teacher" : "teachers"}`,
    tiles: [
      { label: "Classes", value: String(sum("classes")), tone: "info" },
      { label: "Net payable", value: rupees(sum("net")) },
      { label: "Paid", value: rupees(sum("paid")), tone: "good" },
      { label: "Still due", value: rupees(sum("due")), tone: sum("due") ? "bad" : "good" },
    ],
    tables: [{
      title: "Teachers",
      cols: ["Teacher", "Course", "Classes", "Gross", "Deduction", "Paid", "Due"],
      rows: shown.map(({ t, s }) => [
        { link: `/admin/teacher/${t.id}`, text: t.fullName },
        programName(t.course),
        s.classes,
        rupees(s.gross),
        s.deduction ? rupees(s.deduction) : "—",
        rupees(s.paid),
        s.due ? { pill: "bad", text: rupees(s.due) } : { pill: "good", text: "Settled" },
      ]),
      empty: onlyDue ? "Nothing due. Every teacher is paid. 🎉" : teachers.length ? "No classes recorded for this period." : "No teachers added yet.",
    }],
    follow: [onlyDue ? `Teacher payments ${period.month ? "this month" : "overall"}` : `Teacher pay still due ${period.month ? "this month" : "overall"}`, period.month ? "Teacher payments overall" : "Teacher payments this month"],
  };
}

function teacherDetails(teacher: Faculty, q: string, data: AssistantData): Answer {
  const period = teacherPeriod(q, data.today);
  const s = teacherStats(data, teacher, period.month);
  const classes = [...s.taken].sort((a, b) => b.classDate.localeCompare(a.classDate));
  return {
    kind: "answer",
    title: `${teacher.fullName} · ${period.label}`,
    sub: `Teacher · ${programName(teacher.course)}${teacher.phone ? ` · ${shortPhone(teacher.phone)}` : ""}`,
    tiles: [
      { label: "Classes", value: String(s.classes), tone: "info" },
      { label: "Net payable", value: rupees(s.net) },
      { label: "Paid", value: rupees(s.paid), tone: "good" },
      { label: "Still due", value: rupees(s.due), tone: s.due ? "bad" : "good" },
    ],
    tables: [{
      title: `Class record (${classes.length})`,
      cols: ["Date", "Subject", "Session", "Amount", "Status"],
      rows: classes.slice(0, 40).map((p) => [niceDay(p.classDate), p.subject || programName(teacher.course), p.session || "Class", rupees(p.amount), { pill: p.status === "paid" ? "good" : "warn", text: p.status === "paid" ? "Paid" : "Due" }]),
      empty: "No classes recorded for this period.",
    }],
    notes: s.deduction ? [`Deductions this period: ${rupees(s.deduction)}.`] : [],
    follow: [period.month ? `${teacher.fullName} overall` : `${teacher.fullName} this month`, "Teacher pay still due this month"],
  };
}

function findTeachers(q: string, data: AssistantData) {
  const tokens = words(q).filter((w) => w.length > 2 && !STOP.has(w) && !["teacher", "teachers", "faculty", "trainer", "classes", "class", "taken", "salary", "overall", "month"].includes(w));
  if (!tokens.length) return [];
  return (data.faculty || []).filter((t) => {
    const parts = words(t.fullName);
    return tokens.some((tok) => parts.some((p) => p.startsWith(tok) || (tok.length >= 4 && p.includes(tok))));
  });
}

/* ---------------- cash & bank ---------------- */

function cashView(q: string, data: AssistantData): Answer {
  const book = data.cashBook || { openingCash: 0, openingBank: 0, updatedAt: "", syncedAt: "" };
  const entries = data.cashEntries || [];
  const overall = /\boverall\b|\ball time\b|\bso far\b/.test(q);
  const month = overall ? null : readMonth(q, data.today);
  const label = month ? niceMonth(month) : "Overall";
  const now = settleCash(book, entries, { month: "", account: "all", flow: "all", query: "" });
  const inPeriod = entries.filter((e) => !month || e.date.startsWith(month));
  const money = inPeriod.filter((e) => e.flow === "in");
  const spent = inPeriod.filter((e) => e.flow === "out");
  const total = (list: CashEntry[]) => list.reduce((sum, e) => sum + e.amount, 0);
  const balanceOnly = /\bbalance\b|\bhow much (money|cash) (do )?(i|we) have\b|\bin (the )?bank\b|\bin hand\b|\bcash in hand\b/.test(q) && !/\bexpense|\bspent\b|\bincome\b|\binflow\b|\boutflow\b/.test(q);
  const wantOut = /\bexpense|\bspent\b|\bspend|\boutflow\b|\bmoney out\b|\bpaid out\b|\bcosts?\b/.test(q) && !/\bincome\b|\binflow\b|\bmoney in\b|\band out\b|\bin and\b/.test(q);
  const wantIn = /\bincome\b|\binflow\b|\bmoney in\b|\breceived\b|\bearn/.test(q) && !/\bexpense|\boutflow\b|\bmoney out\b|\band out\b|\bin and\b/.test(q);
  const category = [...new Set(entries.map((e) => e.category))].find((c) => c && q.includes(c.toLowerCase()));

  const tiles: Answer["tiles"] = [
    { label: "Cash in hand", value: rupees(now.cash), tone: now.cash < 0 ? "bad" : "info" },
    { label: "Bank", value: rupees(now.bank), tone: now.bank < 0 ? "bad" : "info" },
    { label: "Total", value: rupees(now.total), tone: now.total < 0 ? "bad" : "good" },
  ];
  if (balanceOnly) {
    return {
      kind: "answer",
      title: "Cash & bank balance",
      sub: `As of ${niceDay(data.today)} · after every entry in the book`,
      tiles,
      tables: [{
        title: "Latest entries",
        cols: ["Date", "Type", "Account", "Category", "Amount"],
        rows: [...entries].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, 8).map(entryRow),
        empty: "No entries in the cash book yet.",
      }],
      follow: ["Money in and out this month", "Expenses this month"],
    };
  }

  const list = category ? inPeriod.filter((e) => e.category === category) : wantOut ? spent : wantIn ? money : inPeriod;
  const byCategory = new Map<string, { in: number; out: number }>();
  for (const e of inPeriod.filter((x) => x.flow !== "transfer")) {
    const row = byCategory.get(e.category || "Other") || { in: 0, out: 0 };
    row[e.flow === "in" ? "in" : "out"] += e.amount;
    byCategory.set(e.category || "Other", row);
  }
  const categoryRows = [...byCategory.entries()]
    .filter(([, v]) => (wantOut ? v.out : wantIn ? v.in : v.in + v.out) > 0)
    .sort((a, b) => (wantOut ? b[1].out - a[1].out : wantIn ? b[1].in - a[1].in : b[1].in + b[1].out - (a[1].in + a[1].out)))
    .map(([name, v]): Cell[] => wantOut ? [name, rupees(v.out)] : wantIn ? [name, rupees(v.in)] : [name, v.in ? rupees(v.in) : "—", v.out ? rupees(v.out) : "—"]);
  const title = category ? `${category} · ${label}` : wantOut ? `Expenses · ${label}` : wantIn ? `Money in · ${label}` : `Money in & out · ${label}`;
  return {
    kind: "answer",
    title,
    sub: "Cash & Bank book",
    tiles: category
      ? [{ label: "Entries", value: String(list.length), tone: "info" }, { label: "In", value: rupees(total(list.filter((e) => e.flow === "in"))), tone: "good" }, { label: "Out", value: rupees(total(list.filter((e) => e.flow === "out"))), tone: "bad" }]
      : wantOut
        ? [{ label: "Spent", value: rupees(total(spent)), tone: "bad" }, { label: "Entries", value: String(spent.length) }, tiles[2]!]
        : wantIn
          ? [{ label: "Received", value: rupees(total(money)), tone: "good" }, { label: "Entries", value: String(money.length) }, tiles[2]!]
          : [{ label: "Money in", value: rupees(total(money)), tone: "good" }, { label: "Money out", value: rupees(total(spent)), tone: "bad" }, { label: "Net", value: rupees(total(money) - total(spent)), tone: total(money) >= total(spent) ? "good" : "bad" }, tiles[2]!],
    tables: [
      ...(category ? [] : [{ title: "By category", cols: wantOut || wantIn ? ["Category", "Amount"] : ["Category", "In", "Out"], rows: categoryRows, empty: "No entries in this period." } satisfies AnswerTable]),
      {
        title: `Entries (${list.length})`,
        cols: ["Date", "Type", "Account", "Category", "Amount"],
        rows: [...list].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, 40).map(entryRow),
        empty: "No entries in this period.",
      },
    ],
    notes: list.length > 40 ? ["Showing the latest 40 entries. Open Cash & Bank for the full list."] : [],
    follow: [wantOut ? `Money in ${month ? "this month" : "overall"}` : `Expenses ${month ? "this month" : "overall"}`, "Cash and bank balance"],
  };
}

function entryRow(e: CashEntry): Cell[] {
  const type: Pill = e.flow === "in" ? { pill: "good", text: "In" } : e.flow === "out" ? { pill: "bad", text: "Out" } : { pill: "info", text: "Transfer" };
  const account = e.flow === "transfer" ? `${e.account === "cash" ? "Cash → Bank" : "Bank → Cash"}` : e.account === "cash" ? "Cash" : "Bank";
  const what = [e.category, e.party || e.description].filter(Boolean).join(" · ");
  return [niceDay(e.date), type, account, what || "—", rupees(e.amount)];
}

function promisesView(q: string, data: AssistantData): Answer {
  const scope = readScope(q, data);
  const people = new Map(roster(data, scope.batches).map((m) => [m.id, m]));
  const payments = scope.batches.flatMap((batch) => batchFeePayments(batch.id, data.members.filter((m) => m.batchId === batch.id), data.fees, data.cashEntries || []));
  const all = (data.feePromises || [])
    .filter((p) => people.has(p.memberId))
    .map((p) => ({ p, m: people.get(p.memberId)!, state: promiseState(p, payments, data.today) }));
  const wantToday = /\btoday\b/.test(q) && !/\bmissed\b|\boverdue\b|\ball\b|\bupcoming\b/.test(q);
  const wantMissed = /\bmissed\b|\boverdue\b|\bbroke\b|\bdidn'?t pay\b|\bnot paid\b/.test(q);
  const wantUpcoming = /\bupcoming\b|\bthis week\b|\bnext\b|\btomorrow\b/.test(q);
  const pick = all
    .filter(({ state }) => (wantToday ? state === "today" : wantMissed ? state === "overdue" : wantUpcoming ? state === "upcoming" : state !== "kept"))
    .sort((a, b) => a.p.payOn.localeCompare(b.p.payOn));
  const label = { today: { pill: "bad", text: "Today" }, overdue: { pill: "warn", text: "Missed" }, upcoming: { pill: "info", text: "Upcoming" }, kept: { pill: "good", text: "Paid" } } as const;
  return {
    kind: "answer",
    title: wantToday ? "Promised to pay today" : wantMissed ? "Missed payment promises" : wantUpcoming ? "Upcoming payment promises" : "Payment promises",
    sub: scope.label,
    tiles: [
      { label: "Today", value: String(all.filter((x) => x.state === "today").length), tone: "bad" },
      { label: "Missed", value: String(all.filter((x) => x.state === "overdue").length), tone: "warn" },
      { label: "Upcoming", value: String(all.filter((x) => x.state === "upcoming").length), tone: "info" },
      { label: "Kept", value: String(all.filter((x) => x.state === "kept").length), tone: "good" },
    ],
    tables: [{
      title: `Learners (${pick.length})`,
      cols: ["Name", "Batch", "Will pay on", "Amount", "Status", "Note"],
      rows: pick.map(({ p, m, state }) => [personLink(m), batchName(data, m.batchId), niceDay(p.payOn), p.amount ? rupees(p.amount) : "—", label[state], p.note || "—"]),
      empty: wantToday ? "No one promised to pay today." : "No payment promises here. Add one from Fee dues → “Will pay on…”.",
    }],
    follow: ["Missed payment promises", "Upcoming payment promises", "Fees not paid this month"],
  };
}

function help(data: AssistantData, extra?: string): Answer {
  return {
    kind: "help",
    title: extra || "Ask me about attendance, assignments, fees or a student",
    sub: `I read your live dashboard data: ${data.members.length} learners in ${data.batches.length} batches.`,
    follow: SUGGESTIONS.slice(0, 6),
  };
}

/** Read the question and answer it from the data. */
export function answerQuestion(question: string, data: AssistantData): Answer {
  const q = question.toLowerCase().replace(/[?!,]+/g, " ").replace(/\s+/g, " ").trim();
  if (!q) return help(data);

  // "details of divya", "tell me about ravi", or just a name.
  const detail = q.match(/^(?:show |give |get )?(?:me )?(?:the )?(?:full )?(?:details?|info(?:rmation)?|profile|report|record|status)\s*(?:of|for|about|on)?\s+(.+)$/)
    || q.match(/^(?:tell me about|who is|about)\s+(.+)$/);
  const TOPIC = /\babsent\b|\bpresent\b|attend|\bleave\b|\bnot marked\b|\bunmarked\b|\blate\b|assignment|submit|submission|homework|\bfees?\b|\bpaid\b|\bpayments?\b|\bunpaid\b|\bdues?\b/;
  if (detail && !(q.startsWith("who is") && TOPIC.test(detail[1]!))) {
    const { people } = findPeople(detail[1]!, data);
    if (people.length === 1) return personDetails(people[0]!, data);
    if (people.length > 1) return pickPerson(people, data);
    return help(data, `I couldn't find a learner named “${detail[1]}”.`);
  }

  // Teachers: "teacher payments", "teacher pay due", or a teacher's name.
  const teacherWords = /\bteachers?\b|\bfaculty\b|\btrainers?\b|\btutors?\b|\bsalary\b|\bclasses taken\b/.test(q);
  const teachersNamed = findTeachers(q, data);
  if (teacherWords || (teachersNamed.length === 1 && !findPeople(q, data).people.length)) {
    if (teachersNamed.length === 1) return teacherDetails(teachersNamed[0]!, q, data);
    return teachersView(q, data);
  }
  // Cash & Bank: balances, expenses, money in and out, a category.
  if (/\bcash\b|\bbank\b|\bbalance\b|\bexpense|\bspent\b|\bspend|\bincome\b|\binflow\b|\boutflow\b|\bmoney (in|out)\b|\bprofit\b|\bloss\b|\btransfer|\brent\b|\binternet\b|\bin hand\b/.test(q) && !/\bfees?\b|\bstudents?\b/.test(q)) {
    return cashView(q, data);
  }
  if (/\bpromis|\bwill pay\b|\bsaid (they|he|she)? ?(will|would) pay\b|\bpay(ing)? on\b/.test(q)) return promisesView(q, data);
  if (/\bfees?\b|\bpaid\b|\bpayments?\b|\bunpaid\b|\bcollect/.test(q) || (/\bdues?\b/.test(q) && !/assignment|submit|submission|homework/.test(q))) return feesView(q, data);
  if (/assignment|submit|submission|homework|\btask\b|\bpending\b/.test(q)) {
    // "who submitted late" / "late submissions" for one assignment (latest, named or by date); "most late" across all.
    if (/\blate\b/.test(q) && /\bmost\b|\btop\b|\bhighest\b|\bmany\b/.test(q)) return mostLate(q, data);
    if (/\bmost\b|\btop\b|\bhighest\b/.test(q)) return mostPending(q, data);
    const titled = data.assignments.some((a) => q.includes(a.title.toLowerCase()));
    if (!titled && (/%|\bpercent\b|\ball (the |their )?assignments\b|\bevery assignment\b|\bcompleted all\b|\bnever\b|\bnone\b|\bzero\b|\bany assignment|\bbelow\b|\babove\b|\bat least\b|\bless than\b|\bno pending\b|\bnothing pending\b/.test(q) || (/\bpending\b/.test(q) && /\d/.test(q)) || (/\bmore than\b/.test(q) && !/\btimes\b/.test(q)))) {
      return assignmentRate(q, data);
    }
    if (!titled && !/\bwho\b|\bwhich\b|\bsubmitted\b|\bsubmit\b|\bnot\b|\bpending\b|\blatest\b|\btoday\b|\byesterday\b|\bdue\b/.test(q)) return assignmentList(q, data);
    return assignmentStatus(q, data);
  }
  if (/\babsent\b|\bpresent\b|attend|\bleave\b|\bnot marked\b|\bunmarked\b|\blate\b|\bcame\b|\bbunk|\bperfect\b/.test(q)) {
    if (/\bbelow\b|\bless than\b|\blow\b|\bunder\b|%|\bpercent\b|\bperfect\b|\bfull attendance\b|\bnever (been )?absent\b|\bno absen|\babove\b|\bat least\b.*%/.test(q)) return attendanceRate(q, data);
    if (/\btimes\b|\bmore than\b|\bfrequent|\bregular|\bmost\b|\boften\b|\brepeated/.test(q)) return frequentAbsentees(q, data);
    return attendanceOnDay(q, data);
  }

  // Just a name typed in.
  const { people, tokens } = findPeople(q, data);
  if (tokens.length && people.length === 1) return personDetails(people[0]!, data);
  if (tokens.length && people.length > 1 && people.length <= 12) return pickPerson(people, data);
  return help(data, "I didn't quite get that. Try one of these:");
}

function pickPerson(people: BatchMember[], data: AssistantData): Answer {
  return {
    kind: "help",
    title: `${people.length} learners match. Which one?`,
    follow: people.slice(0, 8).map((m) => `Details of ${m.fullName}`),
    sub: people.map((m) => `${m.fullName} (${batchName(data, m.batchId)})`).join(" · "),
  };
}

/** Plain-text version of an answer for the Copy button / WhatsApp. */
export function answerText(answer: Answer) {
  const lines = [answer.title];
  if (answer.sub) lines.push(answer.sub);
  for (const tile of answer.tiles || []) lines.push(`${tile.label}: ${tile.value}`);
  for (const table of answer.tables || []) {
    lines.push("", table.title);
    if (!table.rows.length) lines.push(table.empty || "None");
    table.rows.forEach((row, i) => lines.push(`${i + 1}. ${row.map((c) => (typeof c === "object" ? ("text" in c ? c.text : "") : String(c))).join(" · ")}`));
  }
  return lines.join("\n");
}
