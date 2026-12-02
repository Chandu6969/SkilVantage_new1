import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { PrintButton } from "@/components/admin/print-button";
import type { StudentProfile } from "@/lib/student-profile";

const ink = "#12302d";
const teal = "#0b5f5a";
const gold = "#d4a24c";
const line = "#d3e5e2";
const serif: CSSProperties = { fontFamily: 'Georgia, "Times New Roman", serif' };

const tints = {
  teal: { bg: "#eaf6f4", top: "#1a9c90", value: teal },
  green: { bg: "#e9f6ee", top: "#2f9e5c", value: "#17663d" },
  navy: { bg: "#f1f4f8", top: "#24406b", value: "#24406b" },
} as const;

function rupees(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
}

function monthLabel(key: string) {
  const [year, month] = key.split("-").map(Number);
  if (!year || !month) return key;
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

function shortMonth(key: string) {
  const [year, month] = key.split("-").map(Number);
  if (!year || !month) return key;
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }).toUpperCase();
}

function dayLabel(iso: string) {
  const [year, month, date] = iso.slice(0, 10).split("-").map(Number);
  if (!year || !month || !date) return "";
  return new Date(Date.UTC(year, month - 1, date)).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

function stampLabel(iso: string) {
  const value = new Date(iso);
  if (Number.isNaN(value.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }).format(value);
}

function percent(part: number, whole: number) {
  return whole ? `${Math.round((part / whole) * 100)}%` : "—";
}

const Dash = () => <span className="text-[#9aaeab]">—</span>;

function Pill({ paid }: { paid: boolean }) {
  return paid ? (
    <span className="inline-flex items-center rounded-full border border-[#8fd0a8] bg-[#e6f6ec] px-2.5 py-0.5 text-xs font-semibold text-[#17663d]">✓ Paid</span>
  ) : (
    <span className="inline-flex items-center rounded-full border border-[#d2d8d7] bg-[#eef1f1] px-2.5 py-0.5 text-xs font-medium text-[#5e6d6b]">Not recorded</span>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6 break-inside-avoid">
      <h2 className="flex items-center gap-2.5 border-b pb-1.5 text-[0.95rem] font-bold tracking-[0.16em] uppercase" style={{ ...serif, color: teal, borderColor: "#7fbab4" }}>
        <span className="h-4 w-1.5 rounded-sm" style={{ background: gold }} />
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Field({ label, children, highlight = false }: { label: string; children: ReactNode; highlight?: boolean }) {
  return (
    <div className="rounded-lg border px-3 py-2.5" style={{ borderColor: line, background: highlight ? "#e9f5f3" : "#f8fbfb" }}>
      <p className="text-[0.62rem] font-semibold tracking-[0.14em] text-[#5e7270] uppercase">{label}</p>
      <div className="mt-1 text-[0.95rem] font-bold" style={{ ...serif, color: ink }}>{children}</div>
    </div>
  );
}

function Tile({ label, value, tint }: { label: string; value: ReactNode; tint: keyof typeof tints }) {
  const tone = tints[tint];
  return (
    <div className="overflow-hidden rounded-lg border" style={{ borderColor: line, background: tone.bg }}>
      <div className="h-1" style={{ background: tone.top }} />
      <div className="px-3 py-2.5">
        <p className="text-[0.62rem] font-semibold tracking-[0.14em] text-[#4f6462] uppercase">{label}</p>
        <div className="mt-1 text-2xl font-bold" style={{ ...serif, color: tone.value }}>{value}</div>
      </div>
    </div>
  );
}

function Table({ head, rows, align }: { head: string[]; rows: ReactNode[][]; align: ("left" | "right")[] }) {
  return (
    <table className="w-full border-collapse text-sm" style={serif}>
      <thead>
        <tr style={{ background: "#075e59" }}>
          {head.map((cell, index) => (
            <th key={cell} className="px-3 py-2.5 text-[0.68rem] font-bold tracking-[0.1em] whitespace-nowrap text-white uppercase print:px-2 print:tracking-[0.04em]" style={{ textAlign: align[index] }}>{cell}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, rowIndex) => (
          <tr key={rowIndex} style={{ background: rowIndex % 2 ? "#f3f9f8" : "#ffffff" }}>
            {row.map((cell, index) => (
              <td key={index} className={`border px-3 py-2 ${index === 0 ? "font-bold whitespace-nowrap" : ""}`} style={{ borderColor: line, textAlign: align[index], color: ink }}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function LogoBadge() {
  return (
    <span className="grid size-16 shrink-0 place-items-center rounded-full border-4 border-white/80 bg-white shadow">
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden="true">
        <path d="M8 21.5 16 9.5l8 12" fill="none" stroke="#12a36a" strokeWidth="2.4" strokeLinejoin="round" />
        <circle cx="16" cy="9.5" r="1.9" fill="#12a36a" />
      </svg>
      <span className="-mt-2 text-[0.5rem] font-bold text-[#0b5f5a]" style={serif}>Skillvantage</span>
    </span>
  );
}

export function StudentProfileSheet({
  name,
  phone,
  batchName,
  noun,
  profile,
  generated,
  back,
}: {
  name: string;
  phone: string;
  batchName: string;
  noun: "Student" | "Professional";
  profile: StudentProfile;
  generated: string;
  back: string;
}) {
  const subtitle = [profile.academicYear, profile.branch, batchName].filter(Boolean).join(" · ");
  const fees = profile.payments;
  const att = profile.attendance;
  const work = profile.assignments;
  return (
    <div className="print-sheet print-letter mx-auto max-w-4xl overflow-hidden rounded-3xl bg-white shadow-xl print:rounded-none print:shadow-none" style={{ color: ink }}>
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-black/5 px-5 py-3">
        <Link href={back} className="text-sm text-[#3d4a57] hover:underline">Back</Link>
        <PrintButton label="Print / Save as PDF" />
      </div>

      <div className="px-6 py-6 sm:px-8 print:px-0 print:py-0">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-xl px-5 py-4 text-white" style={{ background: "linear-gradient(110deg, #0a514d, #139488)" }}>
          <div className="flex items-center gap-4">
            <LogoBadge />
            <div style={serif}>
              <p className="text-2xl font-bold tracking-[0.28em]">SKILLVANTAGE</p>
              <p className="mt-1 text-[0.7rem] tracking-[0.3em] text-white/80">LEARN • PRACTICE • GROW</p>
            </div>
          </div>
          <div className="text-right" style={serif}>
            <p className="text-lg font-bold tracking-[0.2em]">{noun.toUpperCase()} PROFILE</p>
            <p className="mt-1 text-xs text-white/85">Generated {generated}</p>
          </div>
        </header>
        <div className="mt-2 h-1.5 rounded-full" style={{ background: `linear-gradient(90deg, ${gold}, #e9c27a, ${gold})` }} />

        <div className="mt-4 rounded-lg border border-l-4 px-4 py-3" style={{ borderColor: line, borderLeftColor: "#139488", background: "#e8f5f3" }}>
          <p className="text-[0.65rem] font-bold tracking-[0.18em] uppercase" style={{ color: teal }}>{noun}</p>
          <h1 className="text-2xl font-bold" style={serif}>{name}</h1>
          {subtitle ? <p className="text-sm text-[#4f6462]" style={serif}>{subtitle}</p> : null}
        </div>

        <Section title={`${noun} information`}>
          <div className="grid gap-2.5 sm:grid-cols-3 print:grid-cols-3">
            <Field label={`${noun} name`}>{name}</Field>
            <Field label="Phone number" highlight><span className="text-lg" style={{ ...serif, color: teal }}>{phone || "Not recorded"}</span></Field>
            <Field label="Academic year">{profile.academicYear || <em className="font-normal text-[#8a9a98]">Not recorded</em>}</Field>
            <Field label="Course / branch">{profile.branch || <em className="font-normal text-[#8a9a98]">Not recorded</em>}</Field>
            <Field label="Joining date">{profile.joinedOn ? dayLabel(profile.joinedOn) : <em className="font-normal text-[#8a9a98]">Not recorded</em>}</Field>
            <Field label="Course duration">
              {profile.durationMonths ? (
                <>
                  {profile.durationMonths} months
                  <p className="text-xs font-normal text-[#5e7270]">{monthLabel(profile.courseStart)} – {monthLabel(profile.courseEnd)}</p>
                </>
              ) : <em className="font-normal text-[#8a9a98]">Not recorded</em>}
            </Field>
            <Field label="Record last updated">{stampLabel(profile.lastUpdated)}</Field>
          </div>
        </Section>

        <Section title="Fee summary">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 print:grid-cols-4">
            <Tile label="Total fee (recorded)" value={rupees(profile.fees.recorded)} tint="teal" />
            <Tile label="Amount paid" value={rupees(profile.fees.recorded)} tint="green" />
            <Tile label="Balance due" value={rupees(profile.fees.balanceDue)} tint="teal" />
            <Tile label={`Status · ${shortMonth(profile.fees.currentMonth)}`} value={<span className="text-base"><Pill paid={profile.fees.currentPaid} /></span>} tint="navy" />
          </div>
        </Section>

        <Section title="Payment schedule">
          <Table
            head={["Month", "Status", "Amount", "Method", "Paid on"]}
            align={["left", "left", "right", "left", "left"]}
            rows={fees.map((row) => [
              monthLabel(row.month),
              <Pill key="status" paid={row.paid} />,
              row.paid ? rupees(row.amount) : <Dash key="amount" />,
              row.method || <Dash key="method" />,
              row.paidOn ? dayLabel(row.paidOn) : <Dash key="date" />,
            ])}
          />
        </Section>

        <Section title="Attendance summary">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 print:grid-cols-4">
            <Tile label="Overall attendance" value={att.percent === null ? "—" : `${att.percent}%`} tint="green" />
            <Tile label="Days present" value={att.present} tint="green" />
            <Tile label="Days absent" value={att.absent} tint="teal" />
            <Tile label="Days on leave" value={att.leave} tint="navy" />
          </div>
          <div className="mt-3">
            <Table
              head={["Month", "Class days", "Present", "Absent", "Leave", "Attendance %"]}
              align={["left", "right", "right", "right", "right", "right"]}
              rows={att.rows.map((row) => row.classDays
                ? [monthLabel(row.month), row.classDays, row.present, row.absent, row.leave, percent(row.present, row.classDays)]
                : [monthLabel(row.month), <Dash key="a" />, <Dash key="b" />, <Dash key="c" />, <Dash key="d" />, <Dash key="e" />])}
            />
          </div>
        </Section>

        <Section title="Assignment summary">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 print:grid-cols-4">
            <Tile label="Total assignments" value={work.total} tint="teal" />
            <Tile label="Submitted" value={work.submitted} tint="green" />
            <Tile label="Not submitted" value={work.notSubmitted} tint="teal" />
            <Tile label="Completion" value={work.percent === null ? "—" : `${work.percent}%`} tint="green" />
          </div>
          <div className="mt-3">
            <Table
              head={["Month", "Assignments", "Submitted", "Reviewed", "Not submitted", "Completion %"]}
              align={["left", "right", "right", "right", "right", "right"]}
              rows={work.rows.map((row) => row.total
                ? [monthLabel(row.month), row.total, row.submitted, row.reviewed, row.notSubmitted, percent(row.submitted, row.total)]
                : [monthLabel(row.month), <Dash key="a" />, <Dash key="b" />, <Dash key="c" />, <Dash key="d" />, <Dash key="e" />])}
            />
          </div>
        </Section>

        <footer className="mt-8 flex flex-wrap justify-between gap-2 border-t pt-3 text-xs text-[#5e7270]" style={{ ...serif, borderColor: "#7fbab4" }}>
          <span>Skillvantage • {noun} record from the {noun}s Portal</span>
          <span>Confidential — for internal use</span>
        </footer>
      </div>
    </div>
  );
}
