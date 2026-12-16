import assert from "node:assert/strict";
import test from "node:test";
import { batchFeePayments, feeDues, reminderText } from "../src/lib/fee-dues";
import type { BatchMember, CashEntry, FeePayment } from "../src/lib/types";

const at = "2026-12-01T00:00:00.000Z";
const person = (id: string, fullName: string) => ({ id, batchId: "S", fullName, phone: "9876543210", email: "", note: "", messaged: false, absentToday: false, createdAt: at }) as BatchMember;
const members = [person("a", "Divya Sri"), person("b", "Ravi Kumar"), person("c", "Anil T"), person("d", "Sai Divya")];
const fee = (id: string, memberId: string, paidOn: string, amount = 1000) => ({ id, batchId: "S", memberId, amount, kind: "upi", paidOn, note: "", createdAt: at }) as FeePayment;
const cash = (id: string, party: string, date: string, extra: Partial<CashEntry> = {}) => ({ id, date, flow: "in", account: "bank", category: "Student Fee", amount: 500, party, reference: "", mode: "UPI", description: "", createdAt: at, ...extra }) as CashEntry;

test("cash book fee entries count, once", () => {
  const fees = [fee("f1", "a", "2026-12-03")];
  const entries = [
    cash("c1", "Ravi Kumar", "2026-12-05"), // matched by name
    cash("c2", "", "2026-12-06", { memberId: "c" }), // matched by id
    cash("c3", "Divya Sri", "2026-12-03", { feeId: "f1" }), // same as f1: not double counted
    cash("c4", "Someone Else", "2026-12-06"), // not in batch
    cash("c5", "Sai Divya", "2026-12-06", { category: "Rent" }), // not a fee
  ];
  assert.deepEqual(batchFeePayments("S", members, fees, entries).map((p) => p.memberId).sort(), ["a", "b", "c"]);
});

test("who hasn't paid this month, and who has never paid", () => {
  const payments = [fee("1", "a", "2026-12-03"), fee("2", "b", "2026-11-20"), fee("3", "b", "2026-10-02")];
  const dec = feeDues(members, payments, "2026-12");
  assert.deepEqual(dec.unpaid.map((r) => r.member.fullName), ["Anil T", "Sai Divya", "Ravi Kumar"]); // never paid first, then oldest payment
  assert.deepEqual(dec.paid.map((r) => r.member.fullName), ["Divya Sri"]);
  assert.equal(dec.collected, 1000);
  assert.equal(dec.unpaid.find((r) => r.member.id === "b")?.lastPaidOn, "2026-11-20");
  const never = feeDues(members, payments, "2026-12", "never");
  assert.deepEqual(never.unpaid.map((r) => r.member.fullName), ["Anil T", "Sai Divya"]);
});

test("reminder message", () => {
  assert.match(reminderText("Ravi Kumar", "December 2026"), /^Hi Ravi, .*December 2026 is pending/);
});
