"use client";

import Link from "next/link";
import type { LearnerType } from "@/lib/types";
import { AttendanceLine, CourseBars, FEE_COLORS, FeeDoughnut, MonthColumns, TeacherProgress, type MonthPoint } from "@/components/admin/overview-charts";

export type OverviewFee = {
  at: string;
  name: string;
  amount: number;
  kind: "cash" | "bank" | "upi";
  who: LearnerType;
  batch: string;
};

export type OverviewLead = {
  at: string;
  name: string;
  learnerType: LearnerType;
  program: string;
  status: string;
};

export type OverviewProgram = {
  slug: string;
  name: string;
  count: number;
  from: string;
  to: string;
};

export type OverviewPay = {
  at: string;
  name: string;
  amount: number;
  status: "due" | "paid";
  course: string;
};

export type OverviewData = {
  students: number;
  professionals: number;
  siteStudents: number;
  siteProfessionals: number;
  presentToday: number;
  absentToday: number;
  openAssignments: number;
  contacted: number;
  pending: number;
  programs: OverviewProgram[];
  leads: OverviewLead[];
  fees: OverviewFee[];
  teacherPays: OverviewPay[];
  months: MonthPoint[];
  feeReminders?: { id: string; memberId: string; name: string; batchId: string; batchName: string; payOn: string; amount: number; note: string; state: "today" | "overdue" | "kept" | "upcoming" }[];
};

function rupees(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
}

export function DeskOverview({ data }: { data: OverviewData }) {
  const collected = data.fees.reduce((sum, fee) => sum + fee.amount, 0);
  const cash = data.fees.filter((fee) => fee.kind === "cash").reduce((sum, fee) => sum + fee.amount, 0);
  const bank = data.fees.filter((fee) => fee.kind === "bank").reduce((sum, fee) => sum + fee.amount, 0);
  const upi = data.fees.filter((fee) => fee.kind === "upi").reduce((sum, fee) => sum + fee.amount, 0);
  const teacherDue = data.teacherPays.filter((pay) => pay.status === "due").reduce((sum, pay) => sum + pay.amount, 0);
  const teacherPaid = data.teacherPays.filter((pay) => pay.status === "paid").reduce((sum, pay) => sum + pay.amount, 0);
  const programTotal = data.programs.reduce((sum, item) => sum + item.count, 0);
  const activity = recentActivity(data);
  const feeSlices = [
    { label: "Cash", value: cash, color: FEE_COLORS.cash },
    { label: "Bank", value: bank, color: FEE_COLORS.bank },
    { label: "UPI", value: upi, color: FEE_COLORS.upi },
  ];
  return (
    <section className="dash-board rounded-[28px] p-3 sm:p-5">
      {data.feeReminders?.length ? <FeeReminders items={data.feeReminders} /> : null}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <GradientCard from="#065f46" to="#10b981" title="Students" value={String(data.students)} detail={`${data.siteStudents} registered on the website`} />
        <GradientCard from="#312e81" to="#818cf8" title="Professionals" value={String(data.professionals)} detail={`${data.siteProfessionals} registered on the website`} />
        <GradientCard from="#1e3a8a" to="#60a5fa" title="Fees collected" value={rupees(collected)} detail={`${data.fees.length} payments recorded`} />
        <GradientCard from="#9a3412" to="#fb923c" title="Teacher pay" value={rupees(teacherDue)} detail={`${rupees(teacherPaid)} already paid · ${data.presentToday} present today`} />
        <GradientCard from="#14532d" to="#22c55e" title="Contacted" value={String(data.contacted)} detail="Website registrations already reached" />
        <GradientCard from="#9a3412" to="#fb923c" title="Pending" value={String(data.pending)} detail="Website registrations still waiting" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <article className="dash-book rounded-3xl p-4 sm:p-5">
          <h2 className="text-lg font-semibold">Payments</h2>
          <p className="dash-muted text-sm">How learners paid their fees, and how much teacher pay is settled.</p>
          <FeeDoughnut slices={feeSlices} total={collected} count={data.fees.length} />
          <TeacherProgress paid={teacherPaid} due={teacherDue} />
        </article>
        <article className="dash-book rounded-3xl p-4 sm:p-5">
          <h2 className="text-lg font-semibold">Courses</h2>
          <p className="dash-muted text-sm">Website registrations for each course, largest first.</p>
          <CourseBars items={data.programs.map((item) => ({ label: item.name, value: item.count }))} />
          <p className="dash-muted mt-4 text-xs">{programTotal} registered on the website</p>
        </article>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <article className="dash-book rounded-3xl p-4 sm:p-5">
          <h2 className="text-lg font-semibold">Money by month</h2>
          <p className="dash-muted text-sm">Fees collected against teacher pay, last six months.</p>
          <MonthColumns months={data.months} />
        </article>
        <article className="dash-book rounded-3xl p-4 sm:p-5">
          <h2 className="text-lg font-semibold">Attendance by month</h2>
          <p className="dash-muted text-sm">Share of marked classes attended, all batches, last six months.</p>
          <AttendanceLine months={data.months} />
        </article>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[0.85fr_1.15fr]">
        <article className="dash-book rounded-3xl p-4 sm:p-5">
          <h3 className="font-semibold">Recent activity</h3>
          <ul className="mt-3 grid gap-3">
            {activity.length === 0 ? <li className="dash-soft text-sm">Registrations, fees, and class payments will show up here.</li> : null}
            {activity.map((item) => (
              <li key={item.id} className={`flex gap-3 text-sm ${item.status === "Contacted" ? "rounded-2xl bg-[#15803d] px-3 py-2 text-white" : item.status === "Pending" ? "rounded-2xl bg-[#ea580c] px-3 py-2 text-white" : ""}`}>
                <span className="mt-1 size-2.5 shrink-0 rounded-full" style={{ background: item.status === "Contacted" || item.status === "Pending" ? "white" : item.color }} />
                <span>
                  <span className="block font-medium">{item.title}</span>
                  <span className={item.status === "Contacted" || item.status === "Pending" ? "text-white/85" : "dash-soft"}>{item.detail}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="dash-soft mt-4 text-xs">Open assignments {data.openAssignments} · absent today {data.absentToday}</p>
        </article>
        <article className="dash-book overflow-hidden rounded-3xl">
          <div className="flex items-center justify-between px-4 py-4 sm:px-5">
            <div>
              <h3 className="font-semibold">Payments</h3>
              <p className="dash-soft text-sm">Student fees and teacher class pay</p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-[#1f2433] text-xs tracking-wide text-white uppercase">
                <tr>
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">From</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {paymentRows(data).map((row) => (
                  <tr key={row.id} className="border-t border-[var(--dash-line)]">
                    <td className="px-4 py-3 font-medium">{row.name}</td>
                    <td className="dash-soft px-4 py-3">{row.from}</td>
                    <td className="px-4 py-3">{rupees(row.amount)}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full px-2.5 py-1 text-xs font-medium text-white" style={{ background: row.color }}>{row.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {paymentRows(data).length === 0 ? <p className="dash-soft px-5 py-8 text-sm">No payments yet. Cash, bank, and UPI from learners, and class pay for teachers, land in this table.</p> : null}
          </div>
        </article>
      </div>
    </section>
  );
}

function GradientCard({ from, to, title, value, detail }: { from: string; to: string; title: string; value: string; detail: string }) {
  return (
    <article
      className="dash-book relative overflow-hidden rounded-3xl p-4"
      style={{
        color: "var(--dash-ink)",
        background: `linear-gradient(165deg, color-mix(in srgb, ${to} 46%, var(--dash-mix)), color-mix(in srgb, ${from} 28%, var(--dash-mix)))`,
      }}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-10 -right-8 size-32 rounded-full"
        style={{ background: `radial-gradient(circle, color-mix(in srgb, ${to} 70%, white), transparent 68%)` }}
      />
      <div className="relative">
        <p className="text-sm font-medium">{title}</p>
        <p className="mt-2 text-2xl font-semibold">{value}</p>
        <p className="mt-3 text-sm leading-5">{detail}</p>
      </div>
    </article>
  );
}

function recentActivity(data: OverviewData) {
  const rows = [
    ...data.leads.map((lead) => ({
      id: `lead-${lead.at}-${lead.name}`,
      at: lead.at,
      title: lead.name,
      detail: `${lead.learnerType === "student" ? "Student" : "Professional"} · ${lead.program} · ${lead.status}`,
      color: lead.status === "Contacted" ? "#15803d" : lead.status === "Pending" ? "#ea580c" : lead.learnerType === "student" ? "#10b981" : "#6366f1",
      status: lead.status,
    })),
    ...data.fees.map((fee) => ({
      id: `fee-${fee.at}-${fee.name}-${fee.amount}`,
      at: fee.at,
      title: `${fee.name} paid ${rupees(fee.amount)}`,
      detail: `${fee.kind.toUpperCase()} · ${fee.batch}`,
      color: fee.kind === "cash" ? "#10b981" : fee.kind === "bank" ? "#3b82f6" : "#f97316",
      status: "",
    })),
    ...data.teacherPays.map((pay) => ({
      id: `pay-${pay.at}-${pay.name}`,
      at: pay.at,
      title: `${pay.name} class pay ${rupees(pay.amount)}`,
      detail: `${pay.course} · ${pay.status === "paid" ? "Paid" : "Due"}`,
      color: pay.status === "paid" ? "#10b981" : "#f97316",
      status: "",
    })),
  ];
  return rows.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);
}

function paymentRows(data: OverviewData) {
  const fees = data.fees.map((fee) => ({
    id: `fee-${fee.at}-${fee.name}-${fee.amount}`,
    at: fee.at,
    name: fee.name,
    from: `${fee.who === "student" ? "Student" : "Professional"} · ${fee.batch}`,
    amount: fee.amount,
    status: fee.kind === "cash" ? "Cash" : fee.kind === "bank" ? "Bank" : "UPI",
    color: fee.kind === "cash" ? "#10b981" : fee.kind === "bank" ? "#3b82f6" : "#f97316",
  }));
  const pays = data.teacherPays.map((pay) => ({
    id: `pay-${pay.at}-${pay.name}-${pay.amount}`,
    at: pay.at,
    name: pay.name,
    from: `Teacher · ${pay.course}`,
    amount: pay.amount,
    status: pay.status === "paid" ? "Paid" : "Due",
    color: pay.status === "paid" ? "#8b5cf6" : "#f43f5e",
  }));
  return [...fees, ...pays].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8);
}

function FeeReminders({ items }: { items: NonNullable<OverviewData["feeReminders"]> }) {
  const today = items.filter((item) => item.state === "today");
  const missed = items.filter((item) => item.state === "overdue");
  const shortDay = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(Date.UTC(y!, m! - 1, d!)).toLocaleDateString("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" });
  };
  return (
    <div className="mb-4 rounded-3xl border border-rose-300/60 bg-gradient-to-r from-rose-50 to-amber-50 p-4 text-[#3b1d1d] shadow-sm">
      <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
        <span className="text-lg" aria-hidden="true">🔔</span>
        Fee reminders
        {today.length ? <span className="rounded-full bg-rose-600 px-2 py-0.5 text-xs text-white">{today.length} today</span> : null}
        {missed.length ? <span className="rounded-full bg-amber-500 px-2 py-0.5 text-xs text-white">{missed.length} missed</span> : null}
      </p>
      <ul className="mt-2 grid gap-1.5 text-sm sm:grid-cols-2">
        {items.slice(0, 8).map((item) => (
          <li key={item.id} className="flex flex-wrap items-baseline gap-x-2">
            <Link href={`/admin/fee-dues?batch=${item.batchId}`} className="font-semibold hover:underline">{item.name}</Link>
            <span className="text-xs text-[#7a4b4b]">
              {item.batchName} · {item.state === "today" ? "said they will pay today" : `promised ${shortDay(item.payOn)}`}
              {item.amount ? ` · ${rupees(item.amount)}` : ""}
            </span>
          </li>
        ))}
      </ul>
      {items.length > 8 ? <p className="mt-2 text-xs text-[#7a4b4b]">+{items.length - 8} more on the Fee dues pages</p> : null}
    </div>
  );
}
