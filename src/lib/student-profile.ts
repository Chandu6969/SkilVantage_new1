import { isOffDay } from "@/lib/class-days";
import { getProgram } from "@/lib/content";
import { programChoices } from "@/lib/palette";
import type { AttendanceMark, BatchMember, CashEntry, ClassAssignment, FeePayment, Registration } from "@/lib/types";

export type PaymentRow = { month: string; paid: boolean; amount: number; method: string; paidOn: string };
export type AttendanceRow = { month: string; classDays: number; present: number; absent: number; leave: number };
export type AssignmentRow = { month: string; total: number; submitted: number; late: number; notSubmitted: number };

export type StudentProfile = {
  academicYear: string;
  branch: string;
  joinedOn: string;
  durationMonths: number;
  courseStart: string;
  courseEnd: string;
  lastUpdated: string;
  months: string[];
  fees: { recorded: number; balanceDue: number; currentMonth: string; currentPaid: boolean };
  payments: PaymentRow[];
  attendance: { percent: number | null; present: number; absent: number; leave: number; rows: AttendanceRow[] };
  assignments: { total: number; submitted: number; notSubmitted: number; percent: number | null; rows: AssignmentRow[] };
};

const digits = (value: string) => value.replace(/\D/g, "").slice(-10);

export function monthKey(iso: string) {
  return iso.slice(0, 7);
}

export function addMonths(key: string, count: number) {
  const [year, month] = key.split("-").map(Number);
  const value = new Date(Date.UTC(year || 1970, (month || 1) - 1 + count, 1));
  return value.toISOString().slice(0, 7);
}

function monthsBetween(start: string, end: string) {
  const out: string[] = [];
  for (let key = start; key <= end && out.length < 36; key = addMonths(key, 1)) out.push(key);
  return out;
}

/** Course length in months from the program that matches the learner's branch, such as "About 6 months". */
export function courseMonths(branch: string) {
  const choice = programChoices.find((item) => item.name.toLowerCase() === branch.trim().toLowerCase());
  const duration = choice ? getProgram(choice.slug)?.duration || "" : "";
  const count = Number(duration.match(/\d+/)?.[0] || 0);
  return count > 0 && count <= 24 ? count : 0;
}

function methodLabel(fee: FeePayment, cash: CashEntry[]) {
  const linked = cash.find((entry) => entry.feeId === fee.id)?.mode;
  if (linked) return linked;
  if (fee.note && fee.note.length <= 24) return fee.note;
  return fee.kind === "upi" ? "UPI" : fee.kind === "bank" ? "Bank" : "Cash";
}

export function buildStudentProfile(input: {
  member: BatchMember;
  marks: AttendanceMark[];
  fees: FeePayment[];
  cash: CashEntry[];
  assignments: ClassAssignment[];
  registrations: Registration[];
  today: string;
}): StudentProfile {
  const { member, marks, fees, cash, assignments, registrations, today } = input;
  const phone = digits(member.phone);
  const registration = phone ? registrations.find((item) => digits(item.phone) === phone) : undefined;
  const academicYear = [registration?.currentYear, registration?.degree].filter(Boolean).join(" ").trim();

  const firstMark = marks.map((mark) => mark.date).sort()[0];
  const joinedOn = [member.createdAt.slice(0, 10), firstMark].filter(Boolean).sort()[0] || "";
  const durationMonths = courseMonths(member.note);
  const thisMonth = monthKey(today);
  const courseStart = joinedOn ? monthKey(joinedOn) : thisMonth;
  const courseEnd = durationMonths ? addMonths(courseStart, durationMonths - 1) : "";

  const activity = [
    ...fees.map((fee) => fee.paidOn),
    ...marks.map((mark) => mark.date),
    ...assignments.map((item) => item.dueOn),
  ].filter(Boolean).map(monthKey).sort();
  const first = [courseStart, activity[0]].filter(Boolean).sort()[0] || thisMonth;
  const last = [courseEnd || thisMonth, activity.at(-1)].filter(Boolean).sort().at(-1) || thisMonth;
  const months = monthsBetween(first, last);

  const payments = months.map((month) => {
    const rows = fees.filter((fee) => monthKey(fee.paidOn) === month).sort((a, b) => a.paidOn.localeCompare(b.paidOn));
    return {
      month,
      paid: rows.length > 0,
      amount: rows.reduce((sum, fee) => sum + fee.amount, 0),
      method: [...new Set(rows.map((fee) => methodLabel(fee, cash)))].join(", "),
      paidOn: rows.at(-1)?.paidOn || "",
    };
  });
  const recorded = fees.reduce((sum, fee) => sum + fee.amount, 0);
  const lastInstalment = [...fees].sort((a, b) => a.paidOn.localeCompare(b.paidOn)).at(-1)?.amount || 0;
  const unpaidToDate = payments.filter((row) => !row.paid && row.month <= thisMonth && row.month >= courseStart).length;

  const rated = marks.filter((mark) => !isOffDay(mark.status));
  const present = rated.filter((mark) => mark.status === "present" || mark.status === "late").length;
  const absent = rated.filter((mark) => mark.status === "absent").length;
  const leave = rated.filter((mark) => mark.status === "leave").length;

  const done = (item: ClassAssignment) => item.status === "submitted" || item.status === "late";
  const submitted = assignments.filter(done).length;

  const stamps = [member.createdAt, ...fees.map((fee) => fee.createdAt), ...marks.map((mark) => mark.createdAt), ...assignments.map((item) => item.createdAt)];

  return {
    academicYear,
    branch: member.note,
    joinedOn,
    durationMonths,
    courseStart,
    courseEnd,
    lastUpdated: stamps.filter(Boolean).sort().at(-1) || member.createdAt,
    months,
    fees: {
      recorded,
      balanceDue: unpaidToDate * lastInstalment,
      currentMonth: thisMonth,
      currentPaid: fees.some((fee) => monthKey(fee.paidOn) === thisMonth),
    },
    payments,
    attendance: {
      percent: rated.length ? Math.round((present / rated.length) * 100) : null,
      present,
      absent,
      leave,
      rows: months.map((month) => {
        const rows = rated.filter((mark) => monthKey(mark.date) === month);
        return {
          month,
          classDays: rows.length,
          present: rows.filter((mark) => mark.status === "present" || mark.status === "late").length,
          absent: rows.filter((mark) => mark.status === "absent").length,
          leave: rows.filter((mark) => mark.status === "leave").length,
        };
      }),
    },
    assignments: {
      total: assignments.length,
      submitted,
      notSubmitted: assignments.length - submitted,
      percent: assignments.length ? Math.round((submitted / assignments.length) * 100) : null,
      rows: months.map((month) => {
        const rows = assignments.filter((item) => monthKey(item.dueOn) === month);
        return {
          month,
          total: rows.length,
          // On time and late are separate columns; both count as handed in.
          submitted: rows.filter((item) => item.status === "submitted").length,
          late: rows.filter((item) => item.status === "late").length,
          notSubmitted: rows.filter((item) => !done(item)).length,
        };
      }),
    },
  };
}
