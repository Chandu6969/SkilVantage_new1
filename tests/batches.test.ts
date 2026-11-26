import { batchLook } from "../src/lib/batches";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

test("SASI stays green, WISE is violet, and the next batch takes another colour", () => {
  const sasi = batchLook({ name: "SASI", learnerType: "student", sort: 1 });
  const wise = batchLook({ name: "WISE", learnerType: "student", sort: 2 });
  const next = batchLook({ name: "Evening", learnerType: "student", sort: 3 });
  assert.equal(sasi.from, "#064e3b");
  assert.equal(wise.from, "#4c1d95");
  assert.notEqual(next.from, sasi.from);
  assert.notEqual(next.from, wise.from);
});

test("student batches start with SASI and WISE and keep an added person", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sv-batches-"));
  process.env.DATA_DIR = dir;
  delete process.env.DATABASE_URL;
  delete process.env.MONGODB_URI;
  const storeModule = await import("../src/lib/store/index");
  storeModule.resetStoreForTests();
  const store = storeModule.getStore();
  const batches = await store.listBatches("student");
  assert.deepEqual(batches.map((batch) => batch.name), ["SASI", "WISE"]);
  assert.equal(batches[0]?.label, "1st batch");
  assert.equal(batches[1]?.label, "2nd batch");
  const created = await store.createBatch({ name: "Evening", learnerType: "professional" });
  assert.equal(created.label, "1st batch");
  await store.addMember({
    id: "SVM-TEST01",
    batchId: batches[0]!.id,
    fullName: "Sample Student",
    phone: "9845011122",
    email: "",
    note: "",
    messaged: false,
    absentToday: false,
    createdAt: new Date().toISOString(),
  });
  const members = await store.listMembers(batches[0]!.id);
  assert.equal(members.length, 1);
  assert.equal(members[0]?.fullName, "Sample Student");
  const marked = await store.markAttendance({
    id: "SVA-TEST01",
    batchId: batches[0]!.id,
    memberId: "SVM-TEST01",
    date: "2026-11-16",
    status: "present",
    createdAt: new Date().toISOString(),
  });
  await store.markAttendance({ ...marked, id: "SVA-TEST02", status: "absent" });
  const marks = await store.listAttendance(batches[0]!.id);
  assert.equal(marks.length, 1);
  assert.equal(marks[0]?.status, "absent");
  await store.addFee({
    id: "SVY-TEST01",
    batchId: batches[0]!.id,
    memberId: "SVM-TEST01",
    amount: 5000,
    kind: "cash",
    paidOn: "2026-11-16",
    note: "First instalment",
    createdAt: new Date().toISOString(),
  });
  const fees = await store.listFees();
  assert.equal(fees[0]?.amount, 5000);
  await store.addAssignment({
    id: "SVG-TEST01",
    batchId: batches[0]!.id,
    memberId: "SVM-TEST01",
    title: "SQL practice",
    dueOn: "2026-11-20",
    status: "pending",
    createdAt: new Date().toISOString(),
  });
  const updated = await store.updateAssignment("SVG-TEST01", "reviewed");
  assert.equal(updated?.status, "reviewed");
  await store.addMember({
    id: "SVM-TEST02",
    batchId: batches[0]!.id,
    fullName: "Later Student",
    phone: "9845011133",
    email: "",
    note: "",
    messaged: false,
    absentToday: false,
    createdAt: new Date().toISOString(),
  });
  const copied = (await store.listAssignments(batches[0]!.id)).filter((item) => item.memberId === "SVM-TEST02");
  assert.equal(copied.length, 1);
  assert.equal(copied[0]?.title, "SQL practice");
  assert.equal(copied[0]?.status, "pending");
  await store.syncAssignments(batches[0]!.id);
  assert.equal((await store.listAssignments(batches[0]!.id)).filter((item) => item.memberId === "SVM-TEST02").length, 1);
  assert.equal((await store.listAssignments(batches[0]!.id)).find((item) => item.id === "SVG-TEST01")?.status, "reviewed");
  await store.addTeacherNote({
    id: "SVT-TEST01",
    batchId: batches[0]!.id,
    body: "Covered joins.",
    createdAt: new Date().toISOString(),
  });
  const notes = await store.listTeacherNotes(batches[0]!.id);
  assert.equal(notes[0]?.body, "Covered joins.");
  await store.addFaculty({
    id: "SVQ-TEST01",
    fullName: "Meera Rao",
    phone: "9845012345",
    email: "meera@example.com",
    course: "data-analyst",
    rate: 1500,
    note: "",
    createdAt: new Date().toISOString(),
  });
  await store.markFacultyDay({
    id: "SVD-TEST01",
    teacherId: "SVQ-TEST01",
    date: "2026-11-16",
    status: "present",
    createdAt: new Date().toISOString(),
  });
  const due = await store.listFacultyPays();
  assert.equal(due.length, 1);
  assert.equal(due[0]?.status, "due");
  assert.equal(due[0]?.amount, 1500);
  await store.markFacultyDay({
    id: "SVD-TEST02",
    teacherId: "SVQ-TEST01",
    date: "2026-11-16",
    status: "absent",
    createdAt: new Date().toISOString(),
  });
  assert.equal((await store.listFacultyPays()).length, 0);
  await store.addFaculty({
    id: "SVQ-TEST02",
    fullName: "Rate Default",
    phone: "9845011111",
    email: "",
    course: "data-analyst",
    rate: 0,
    note: "",
    createdAt: new Date().toISOString(),
  });
  await store.markFacultyDay({
    id: "SVD-TEST03",
    teacherId: "SVQ-TEST02",
    date: "2026-11-18",
    status: "present",
    createdAt: new Date().toISOString(),
  });
  assert.equal((await store.listFacultyPays()).find((pay) => pay.teacherId === "SVQ-TEST02")?.amount, 350);
  await store.saveFacultyPay({
    id: "SVK-SESS1",
    teacherId: "SVQ-TEST02",
    amount: 350,
    classDate: "2026-11-18",
    paidOn: "",
    status: "due",
    note: "SQL",
    subject: "SQL",
    session: "10:00 PM - 11:00 PM",
    kind: "taken",
    createdAt: new Date().toISOString(),
  });
  const evening = await store.saveFacultyPay({
    id: "SVK-SESS2",
    teacherId: "SVQ-TEST02",
    amount: 350,
    classDate: "2026-11-18",
    paidOn: "",
    status: "due",
    note: "SQL",
    subject: "SQL",
    session: "9:00 PM - 10:00 PM",
    kind: "deducted",
    createdAt: new Date().toISOString(),
  });
  const sessions = (await store.listFacultyPays()).filter((pay) => pay.teacherId === "SVQ-TEST02" && pay.session);
  assert.equal(sessions.length, 2);
  assert.equal(await store.deleteFacultyPay(evening.id), true);
  assert.equal((await store.listFacultyPays()).some((pay) => pay.id === evening.id), false);
  const saved = await store.saveFacultyPay({
    id: "SVK-TEST01",
    teacherId: "SVQ-TEST01",
    amount: 1500,
    classDate: "2026-11-17",
    paidOn: "",
    status: "due",
    note: "Evening class",
    createdAt: new Date().toISOString(),
  });
  const settled = await store.settleFacultyPay(saved.id, "2026-11-17");
  assert.equal(settled?.status, "paid");
  assert.equal(await store.deleteFaculty("SVQ-TEST01"), true);
  assert.equal((await store.listFaculty()).some((item) => item.id === "SVQ-TEST01"), false);
  assert.equal((await store.listFacultyDays()).some((item) => item.teacherId === "SVQ-TEST01"), false);
  assert.equal((await store.listFacultyPays()).some((item) => item.teacherId === "SVQ-TEST01"), false);
  assert.equal(await store.deleteFaculty("SVQ-MISSING"), false);
  const linked = await store.updateBatch(batches[0]!.id, { groupLink: "https://chat.whatsapp.com/AbCdEf123" });
  assert.equal(linked?.groupLink, "https://chat.whatsapp.com/AbCdEf123");
  assert.equal((await store.getBatch(batches[0]!.id))?.groupLink, "https://chat.whatsapp.com/AbCdEf123");
  const renamed = await store.updateBatch(batches[0]!.id, { name: "SASI Morning" });
  assert.equal(renamed?.name, "SASI Morning");
  await store.updateBatch(batches[0]!.id, { name: "SASI" });
  const edited = await store.updateMember("SVM-TEST01", { fullName: "Edited Student", phone: "9845099988", batchId: batches[1]!.id });
  assert.equal(edited?.fullName, "Edited Student");
  assert.equal(edited?.batchId, batches[1]!.id);
  assert.equal((await store.listAttendance(batches[1]!.id))[0]?.memberId, "SVM-TEST01");
  await store.updateMember("SVM-TEST01", { batchId: batches[0]!.id });
  await store.removeMember("SVM-TEST02");
  const gone = await store.removeMember("SVM-TEST01");
  assert.equal(gone?.fullName, "Edited Student");
  assert.equal((await store.listMembers(batches[0]!.id)).length, 0);
  await store.addRemoved({
    id: "SVX-TEST01",
    memberId: "SVM-TEST01",
    batchId: batches[0]!.id,
    batchName: "SASI",
    learnerType: "student",
    fullName: "Sample Student",
    phone: "9845011122",
    email: "",
    registrationId: "SVS-TEST01",
    removedAt: new Date().toISOString(),
  });
  const removed = await store.listRemoved("student");
  assert.equal(removed[0]?.fullName, "Sample Student");
  const extra = await store.createBatch({ name: "Temp Batch", learnerType: "student" });
  await store.addMember({
    id: "SVM-TEMP99",
    batchId: extra.id,
    fullName: "Temp Person",
    phone: "9845000000",
    email: "",
    note: "",
    messaged: false,
    absentToday: false,
    createdAt: new Date().toISOString(),
  });
  assert.equal(await store.deleteBatch(extra.id), true);
  assert.equal((await store.listBatches("student")).some((batch) => batch.id === extra.id), false);
  assert.equal((await store.listMembers(extra.id)).length, 0);
  assert.equal(await store.deleteBatch("SVB-MISSING"), false);
  const templates = await store.listMessageTemplates();
  assert.equal(templates.some((item) => item.label === "Call me now"), true);
  const messages = await store.saveMessageTemplates([
    ...templates,
    { id: "pay", label: "Payment Received", text: "Hi {name}, we received your payment." },
  ]);
  assert.equal(messages.at(-1)?.label, "Payment Received");
  assert.equal((await store.listMessageTemplates()).at(-1)?.id, "pay");
  storeModule.resetStoreForTests();
});
