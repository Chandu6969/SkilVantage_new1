import assert from "node:assert/strict";
import test from "node:test";
import { buildStudentProfile, courseMonths } from "../src/lib/student-profile";
import type { AttendanceMark, BatchMember, CashEntry, ClassAssignment, FeePayment, Registration } from "../src/lib/types";

const member: BatchMember = {
  id: "M1",
  batchId: "SASI",
  fullName: "Bodapati Pushpa Sireesha",
  phone: "6300699967",
  email: "",
  note: "Data Scientist",
  messaged: false,
  absentToday: false,
  createdAt: "2026-09-03T05:00:00.000Z",
};

const fee = (id: string, paidOn: string, amount: number, kind: FeePayment["kind"] = "upi"): FeePayment => ({ id, batchId: "SASI", memberId: "M1", amount, kind, paidOn, note: "", createdAt: `${paidOn}T06:00:00.000Z` });
const mark = (date: string, status: AttendanceMark["status"]): AttendanceMark => ({ id: `A-${date}`, batchId: "SASI", memberId: "M1", date, status, createdAt: `${date}T06:00:00.000Z` });
const work = (id: string, dueOn: string, status: ClassAssignment["status"]): ClassAssignment => ({ id, batchId: "SASI", memberId: "M1", title: id, dueOn, status, createdAt: `${dueOn}T06:00:00.000Z` });

test("the student profile adds up fees, attendance, and assignments by month", () => {
  const cash = [{ id: "C1", feeId: "F2", mode: "PhonePe" } as unknown as CashEntry];
  const registration = { phone: "+91 63006 99967", currentYear: "4th Year", degree: "B.Tech" } as unknown as Registration;
  const profile = buildStudentProfile({
    member,
    marks: [mark("2026-09-04", "present"), mark("2026-09-05", "late"), mark("2026-09-06", "holiday"), mark("2026-10-07", "absent"), mark("2026-10-08", "leave")],
    fees: [fee("F1", "2026-09-10", 1249), fee("F2", "2026-10-07", 1249)],
    cash,
    assignments: [work("W1", "2026-09-12", "reviewed"), work("W2", "2026-09-19", "submitted"), work("W3", "2026-10-02", "pending")],
    registrations: [registration],
    today: "2026-12-02",
  });

  assert.equal(profile.academicYear, "4th Year B.Tech");
  assert.equal(profile.joinedOn, "2026-09-03");
  assert.equal(profile.durationMonths, 6);
  assert.equal(profile.courseStart, "2026-09");
  assert.equal(profile.courseEnd, "2027-02");
  assert.deepEqual(profile.months, ["2026-09", "2026-10", "2026-11", "2026-12", "2027-01", "2027-02"]);

  assert.equal(profile.fees.recorded, 2498);
  assert.equal(profile.fees.currentPaid, false);
  // November and December are unpaid so far, at the last instalment of 1,249 each.
  assert.equal(profile.fees.balanceDue, 2498);
  assert.deepEqual(profile.payments.slice(0, 3).map((row) => [row.month, row.paid, row.amount, row.method, row.paidOn]), [
    ["2026-09", true, 1249, "UPI", "2026-09-10"],
    ["2026-10", true, 1249, "PhonePe", "2026-10-07"],
    ["2026-11", false, 0, "", ""],
  ]);

  // A holiday is not a class day, and a late join counts as present.
  assert.equal(profile.attendance.percent, 50);
  assert.deepEqual([profile.attendance.present, profile.attendance.absent, profile.attendance.leave], [2, 1, 1]);
  assert.deepEqual(profile.attendance.rows[0], { month: "2026-09", classDays: 2, present: 2, absent: 0, leave: 0 });

  assert.deepEqual([profile.assignments.total, profile.assignments.submitted, profile.assignments.notSubmitted, profile.assignments.percent], [3, 2, 1, 67]);
  assert.deepEqual(profile.assignments.rows[1], { month: "2026-10", total: 1, submitted: 0, reviewed: 0, notSubmitted: 1 });
});

test("course length comes from the branch's program", () => {
  assert.equal(courseMonths("Data Analyst"), 4);
  assert.equal(courseMonths("AI / ML"), 6);
  assert.equal(courseMonths("CSE"), 0);
});
