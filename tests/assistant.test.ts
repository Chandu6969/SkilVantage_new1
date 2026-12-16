import assert from "node:assert/strict";
import test from "node:test";
import { answerQuestion, answerText, readDay, readMonth, type AssistantData } from "../src/lib/assistant";
import type { AttendanceMark, BatchMember, CashBook, CashEntry, ClassAssignment, Faculty, FacultyPay, FeePayment, TrainingBatch } from "../src/lib/types";

const at = "2026-12-01T00:00:00.000Z";
const batches = [
  { id: "S", name: "SASI", label: "1st batch", learnerType: "student", sort: 1, createdAt: at, groupLink: "" },
  { id: "W", name: "WISE", label: "2nd batch", learnerType: "student", sort: 2, createdAt: at, groupLink: "" },
] as TrainingBatch[];
const person = (id: string, batchId: string, fullName: string) => ({ id, batchId, fullName, phone: "9876543210", email: "", note: "", messaged: false, absentToday: false, createdAt: at }) as BatchMember;
const members = [person("a", "S", "Divya Sri"), person("b", "S", "Ravi Kumar"), person("c", "W", "Sai Divya"), person("d", "W", "Anil T")];
const mark = (memberId: string, date: string, status: AttendanceMark["status"]) => ({ id: `${memberId}${date}`, batchId: members.find((m) => m.id === memberId)!.batchId, memberId, date, status, createdAt: at }) as AttendanceMark;
const marks = [
  mark("a", "2026-12-07", "present"), mark("b", "2026-12-07", "absent"), mark("c", "2026-12-07", "present"),
  mark("a", "2026-12-06", "absent"), mark("b", "2026-12-06", "absent"), mark("c", "2026-12-06", "leave"), mark("d", "2026-12-06", "present"),
  mark("b", "2026-12-05", "absent"), mark("b", "2026-12-04", "absent"), mark("d", "2026-12-05", "noclass"),
];
const work = (memberId: string, title: string, dueOn: string, status: ClassAssignment["status"]) => ({ id: `${memberId}${title}`, batchId: members.find((m) => m.id === memberId)!.batchId, memberId, title, dueOn, status, createdAt: at }) as ClassAssignment;
const assignments = [
  work("a", "SQL practice set", "2026-12-06", "submitted"), work("b", "SQL practice set", "2026-12-06", "pending"),
  work("c", "Python loops", "2026-12-05", "pending"), work("d", "Python loops", "2026-12-05", "late"),
  work("b", "Excel basics", "2026-12-01", "pending"),
];
const fees = [{ id: "f1", batchId: "S", memberId: "a", amount: 12000, kind: "upi", paidOn: "2026-12-03", note: "", createdAt: at }] as FeePayment[];
const faculty = [{ id: "t1", fullName: "Lova Raj", phone: "7661041185", email: "", course: "data-analytics", rate: 350, note: "", createdAt: at }] as Faculty[];
const pay = (id: string, classDate: string, status: FacultyPay["status"], amount = 350, kind: FacultyPay["kind"] = "taken") => ({ id, teacherId: "t1", amount, classDate, paidOn: status === "paid" ? classDate : "", status, note: "", subject: "SQL", session: "7 PM", kind, createdAt: at }) as FacultyPay;
const facultyPays = [pay("p1", "2026-12-01", "paid"), pay("p2", "2026-12-02", "due"), pay("p3", "2026-12-03", "due"), pay("p4", "2026-11-20", "paid"), pay("p5", "2026-12-03", "due", 100, "deducted")];
const cashBook = { openingCash: 1000, openingBank: 5000, updatedAt: "", syncedAt: "" } as CashBook;
const entry = (id: string, date: string, flow: CashEntry["flow"], account: CashEntry["account"], category: string, amount: number) => ({ id, date, flow, account, category, amount, party: "", reference: "", mode: "UPI", description: "", createdAt: at }) as CashEntry;
const cashEntries = [
  entry("c1", "2026-12-02", "in", "bank", "Student Fee", 12000),
  entry("c2", "2026-12-03", "out", "cash", "Rent", 800),
  entry("c3", "2026-12-04", "out", "bank", "Teacher Payment", 350),
  entry("c4", "2026-12-05", "transfer", "bank", "Transfer", 2000),
  entry("c5", "2026-11-10", "out", "bank", "Internet", 999),
];
const feePromises = [
  { id: "P1", batchId: "S", memberId: "b", payOn: "2026-12-07", amount: 2000, note: "after salary", createdAt: "2026-12-04T05:00:00.000Z" },
  { id: "P2", batchId: "W", memberId: "c", payOn: "2026-12-05", amount: 0, note: "", createdAt: "2026-12-01T05:00:00.000Z" },
  { id: "P3", batchId: "W", memberId: "d", payOn: "2026-12-10", amount: 0, note: "", createdAt: "2026-12-06T05:00:00.000Z" },
];
const data: AssistantData = { batches, members, marks, assignments, fees, faculty, facultyPays, cashBook, cashEntries, feePromises, today: "2026-12-07" };
const names = (q: string, table = 0) => (answerQuestion(q, data).tables?.[table]?.rows || []).map((r) => (typeof r[0] === "object" && "text" in r[0] ? r[0].text : String(r[0])));

test("reads days and months", () => {
  assert.equal(readDay("absent yesterday", "2026-12-07").day, "2026-12-06");
  assert.equal(readDay("absent on 5 dec", "2026-12-07").day, "2026-12-05");
  assert.equal(readDay("absent on 05/12/2026", "2026-12-07").day, "2026-12-05");
  assert.equal(readDay("absent on saturday", "2026-12-07").day, "2026-12-05");
  assert.equal(readMonth("fees last month", "2026-12-07"), "2026-11");
});

test("who was absent today / yesterday / in a batch", () => {
  assert.deepEqual(names("Who was absent today?"), ["Ravi Kumar"]);
  assert.deepEqual(names("who was absent yesterday"), ["Divya Sri", "Ravi Kumar"]);
  assert.deepEqual(names("absent yesterday in wise"), []);
  assert.deepEqual(names("who was on leave yesterday"), ["Sai Divya"]);
  assert.deepEqual(names("who is not marked today"), ["Anil T"]);
  assert.deepEqual(names("who was present today in sasi"), ["Divya Sri"]);
});

test("frequent absentees and low attendance ignore no-class days", () => {
  assert.deepEqual(names("absent 3 or more times this month"), ["Ravi Kumar"]);
  assert.deepEqual(names("absent more than 3 times this month"), ["Ravi Kumar"]);
  assert.deepEqual(names("absent more than 4 times this month"), []);
  assert.deepEqual(names("absent at least 2 times this month"), ["Ravi Kumar"]);
  assert.deepEqual(names("attendance below 75% this month"), ["Ravi Kumar", "Divya Sri", "Sai Divya"]);
});

test("100% / perfect / above attendance", () => {
  // December: Divya 1/2 = 50%, Ravi 0/4 = 0%, Sai 1/2 = 50% (leave counts), Anil 1/1 = 100% (no-class day ignored)
  assert.deepEqual(names("who has 100% attendance in sasi"), []);
  assert.deepEqual(names("who has 100% attendance"), ["Anil T"]);
  assert.deepEqual(names("perfect attendance in wise"), ["Anil T"]);
  assert.deepEqual(names("who was never absent this month"), ["Anil T"]);
  assert.deepEqual(names("attendance above 40%"), ["Anil T", "Divya Sri", "Sai Divya"]);
  assert.deepEqual(names("attendance at least 50% in sasi"), ["Divya Sri"]);
  assert.equal(answerQuestion("who has 100% attendance in sasi", data).title, "100% attendance · December 2026");
  assert.equal(answerQuestion("100% attendance overall", data).title, "100% attendance · Overall");
  assert.deepEqual(names("attendance below 75% this month"), ["Ravi Kumar", "Divya Sri", "Sai Divya"]);
});

test("assignment status", () => {
  assert.deepEqual(names("who has not submitted the latest assignment"), ["Ravi Kumar"]);
  assert.deepEqual(names("who submitted sql practice set"), ["Divya Sri"]);
  assert.deepEqual(names("who has not submitted python loops"), ["Sai Divya"]);
  assert.deepEqual(names("most pending assignments"), ["Ravi Kumar", "Sai Divya"]);
});

test("per-student assignment questions", () => {
  // Given so far: Divya 1/1, Ravi 0/2, Sai 0/1, Anil 1/1
  assert.deepEqual(names("who submitted all assignments"), ["Anil T", "Divya Sri"]);
  assert.deepEqual(names("who submitted all assignments in sasi"), ["Divya Sri"]);
  assert.deepEqual(names("100% assignments in wise"), ["Anil T"]);
  assert.deepEqual(names("who never submitted any assignment"), ["Ravi Kumar", "Sai Divya"]);
  assert.deepEqual(names("assignment submission below 50%"), ["Ravi Kumar", "Sai Divya"]);
  assert.deepEqual(names("who has 2 or more pending assignments"), ["Ravi Kumar"]);
  assert.deepEqual(names("more than 1 pending assignments"), ["Ravi Kumar"]);
  assert.equal(answerQuestion("who submitted all assignments", data).title, "Submitted every assignment · Overall");
  assert.equal(answerQuestion("who submitted all assignments this month", data).title, "Submitted every assignment · December 2026");
  // the "latest assignment" and named questions still work
  assert.deepEqual(names("who has not submitted the latest assignment"), ["Ravi Kumar"]);
  assert.deepEqual(names("who has not submitted assignment due 5 dec"), ["Sai Divya"]);
  // late submissions
  assert.deepEqual(names("who submitted python loops late"), ["Anil T"]);
  assert.deepEqual(names("most late submissions"), ["Anil T"]);
  // a list of assignments
  const list = answerQuestion("assignments this month in wise", data);
  assert.equal(list.title, "Assignments · December 2026");
  assert.equal(list.tables?.[0]?.rows.length, 1);
});

const tile = (q: string, label: string) => answerQuestion(q, data).tiles?.find((t) => t.label === label)?.value;

test("teachers", () => {
  // December: 3 classes × 350 = 1050, minus 100 deduction = 950 net, 350 paid → 600 due
  assert.equal(answerQuestion("teacher payments this month", data).title, "Teacher payments · December 2026");
  assert.equal(tile("teacher payments this month", "Classes"), "3");
  assert.equal(tile("teacher payments this month", "Still due"), "₹600");
  assert.equal(tile("teacher payments overall", "Classes"), "4");
  assert.deepEqual(names("which teacher pay is due"), ["Lova Raj"]);
  assert.equal(answerQuestion("lova raj classes this month", data).title, "Lova Raj · December 2026");
  assert.equal(answerQuestion("how many classes did lova take", data).tables?.[0]?.rows.length, 3);
});

test("cash and bank", () => {
  // Cash 1000 - 800 + 2000 = 2200; Bank 5000 + 12000 - 350 - 2000 - 999 = 13651
  assert.equal(tile("cash and bank balance", "Cash in hand"), "₹2,200");
  assert.equal(tile("what is the bank balance", "Bank"), "₹13,651");
  assert.equal(tile("expenses this month", "Spent"), "₹1,150");
  assert.equal(tile("money in and out this month", "Money in"), "₹12,000");
  assert.equal(tile("money in and out this month", "Net"), "₹10,850");
  assert.equal(tile("expenses last month", "Spent"), "₹999");
  assert.equal(answerQuestion("rent this month", data).title, "Rent · December 2026");
});

test("payment promises", () => {
  assert.deepEqual(names("who promised to pay today"), ["Ravi Kumar"]);
  assert.deepEqual(names("missed payment promises"), ["Sai Divya"]);
  assert.deepEqual(names("upcoming payment promises"), ["Anil T"]);
  assert.deepEqual(names("who will pay"), ["Sai Divya", "Ravi Kumar", "Anil T"]);
});

test("fees", () => {
  assert.deepEqual(names("fees not paid this month"), ["Anil T", "Ravi Kumar", "Sai Divya"]);
  assert.deepEqual(names("fees collected this month"), ["Divya Sri"]);
});

test("student details and names", () => {
  assert.equal(answerQuestion("details of ravi", data).title, "Ravi Kumar");
  assert.equal(answerQuestion("anil", data).title, "Anil T");
  assert.equal(answerQuestion("divya", data).kind, "help"); // two Divyas → asks which one
  assert.equal(answerQuestion("blah blah", data).kind, "help");
  assert.match(answerText(answerQuestion("Who was absent today?", data)), /1\. Ravi Kumar/);
});
