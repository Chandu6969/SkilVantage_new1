import type { BatchMember, CashEntry, FeePayment, FeePromise } from "@/lib/types";

/**
 * Every fee payment for a batch: payments recorded on the student pages plus
 * Student / Professional Fee entries from the Cash & Bank book that point at someone
 * in the batch (matched by id, or by name for older entries). A cash entry already
 * linked to a fee payment is counted once.
 */
export function batchFeePayments(batchId: string, members: BatchMember[], fees: FeePayment[], cash: CashEntry[]): FeePayment[] {
  const own = fees.filter((fee) => fee.batchId === batchId);
  const fromCash = cash.flatMap((entry) => {
    if (entry.flow !== "in" || (entry.category !== "Student Fee" && entry.category !== "Professional Fee")) return [];
    if (entry.batchId && entry.batchId !== batchId) return [];
    if (entry.feeId && own.some((fee) => fee.id === entry.feeId)) return [];
    const member = entry.memberId
      ? members.find((item) => item.id === entry.memberId)
      : members.find((item) => item.fullName.trim().toLowerCase() === entry.party.trim().toLowerCase());
    if (!member) return [];
    return [{
      id: entry.id,
      batchId,
      memberId: member.id,
      amount: entry.amount,
      kind: entry.mode === "UPI" ? ("upi" as const) : entry.account === "cash" ? ("cash" as const) : ("bank" as const),
      paidOn: entry.date,
      note: entry.description,
      createdAt: entry.createdAt,
    }];
  });
  return [...own, ...fromCash];
}

export type DueRow = {
  member: BatchMember;
  /** Paid in the chosen month. */
  monthPaid: number;
  monthCount: number;
  /** Every payment ever recorded. */
  totalPaid: number;
  lastPaidOn: string;
};

export type FeeDues = {
  /** No payment in the chosen month (or, for "never", no payment at all). */
  unpaid: DueRow[];
  paid: DueRow[];
  collected: number;
};

/** Who hasn't paid in `month` (YYYY-MM), or with `view: "never"` who has never paid. */
export function feeDues(members: BatchMember[], payments: FeePayment[], month: string, view: "month" | "never" = "month"): FeeDues {
  const rows = members.map((member): DueRow => {
    const mine = payments.filter((fee) => fee.memberId === member.id);
    const inMonth = mine.filter((fee) => fee.paidOn.startsWith(month));
    return {
      member,
      monthPaid: inMonth.reduce((sum, fee) => sum + fee.amount, 0),
      monthCount: inMonth.length,
      totalPaid: mine.reduce((sum, fee) => sum + fee.amount, 0),
      lastPaidOn: mine.map((fee) => fee.paidOn).sort().at(-1) || "",
    };
  });
  const byName = (a: DueRow, b: DueRow) => a.member.fullName.localeCompare(b.member.fullName);
  const owes = (row: DueRow) => (view === "never" ? row.totalPaid === 0 && !row.lastPaidOn : row.monthCount === 0);
  const unpaid = rows.filter(owes).sort((a, b) => (a.lastPaidOn || "").localeCompare(b.lastPaidOn || "") || byName(a, b));
  const paid = rows.filter((row) => !owes(row)).sort(byName);
  return { unpaid, paid, collected: rows.reduce((sum, row) => sum + (view === "never" ? row.totalPaid : row.monthPaid), 0) };
}

export function reminderText(name: string, monthLabel: string) {
  const first = name.trim().split(/\s+/)[0] || name;
  return `Hi ${first}, this is a gentle reminder from Skilvantage that your fee for ${monthLabel} is pending. Please pay at your earliest convenience. Ignore this message if you have already paid. Thank you!`;
}

export type PromiseState = "kept" | "today" | "overdue" | "upcoming";

/**
 * Where a "will pay on" promise stands today. It counts as kept as soon as any payment
 * is recorded for that learner on or after the day the promise was noted.
 */
export function promiseState(promise: FeePromise, payments: FeePayment[], today: string): PromiseState {
  const noted = promise.createdAt.slice(0, 10);
  if (payments.some((fee) => fee.memberId === promise.memberId && fee.paidOn >= noted)) return "kept";
  if (promise.payOn === today) return "today";
  return promise.payOn < today ? "overdue" : "upcoming";
}

/** Promises to chase today: due today first, then overdue (oldest first). Kept ones are left out. */
export function promisesToChase(promises: FeePromise[], payments: FeePayment[], today: string) {
  return promises
    .map((promise) => ({ promise, state: promiseState(promise, payments, today) }))
    .filter((item) => item.state === "today" || item.state === "overdue")
    .sort((a, b) => (a.state === b.state ? a.promise.payOn.localeCompare(b.promise.payOn) : a.state === "today" ? -1 : 1));
}

/** All-day Google Calendar event on the promised day, so the phone reminds even when the desk is closed. */
export function promiseCalendarLink(promise: FeePromise, name: string, batchName: string, phone = "") {
  const start = promise.payOn.replaceAll("-", "");
  const [y, m, d] = promise.payOn.split("-").map(Number);
  const next = new Date(Date.UTC(y!, m! - 1, d! + 1)).toISOString().slice(0, 10).replaceAll("-", "");
  const url = new URL("https://calendar.google.com/calendar/render");
  url.searchParams.set("action", "TEMPLATE");
  url.searchParams.set("text", `Fee: ${name} (${batchName}) said they will pay${promise.amount ? ` ₹${promise.amount}` : ""}`);
  url.searchParams.set("dates", `${start}/${next}`);
  url.searchParams.set("details", [`${name} from ${batchName} promised to pay the fee today.`, phone ? `Phone: ${phone}` : "", promise.note ? `Note: ${promise.note}` : "", "Check Fee dues on the Skilvantage desk."].filter(Boolean).join("\n"));
  return url.toString();
}
