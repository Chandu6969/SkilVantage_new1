import type { ReactNode } from "react";
import { BrandFrame, Section, Table, Tile, ink, line, serif, teal } from "@/components/admin/brand-sheet";
import type { StudentProfile } from "@/lib/student-profile";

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

function Field({ label, children, highlight = false }: { label: string; children: ReactNode; highlight?: boolean }) {
  return (
    <div className="rounded-lg border px-3 py-2.5" style={{ borderColor: line, background: highlight ? "#e9f5f3" : "#f8fbfb" }}>
      <p className="text-[0.62rem] font-semibold tracking-[0.14em] text-[#5e7270] uppercase">{label}</p>
      <div className="mt-1 text-[0.95rem] font-bold" style={{ ...serif, color: ink }}>{children}</div>
    </div>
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
    <BrandFrame
      back={back}
      kicker={`${noun.toUpperCase()} PROFILE`}
      generated={generated}
      label={noun}
      title={name}
      subtitle={subtitle}
      footer={`Skilvantage • ${noun} record from the ${noun}s Portal`}
    >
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
              head={["Month", "Assignments", "Submitted", "Late submission", "Not submitted", "Completion %"]}
              align={["left", "right", "right", "right", "right", "right"]}
              rows={work.rows.map((row) => row.total
                ? [monthLabel(row.month), row.total, row.submitted, row.late, row.notSubmitted, percent(row.submitted + row.late, row.total)]
                : [monthLabel(row.month), <Dash key="a" />, <Dash key="b" />, <Dash key="c" />, <Dash key="d" />, <Dash key="e" />])}
            />
          </div>
        </Section>

    </BrandFrame>
  );
}
