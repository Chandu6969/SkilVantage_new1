import { assignmentId, attendanceId, feeId, teacherNoteId } from "@/lib/ids";
import { assertSameOrigin, json, readJson } from "@/lib/security";
import { getStore } from "@/lib/store";
import { sessionFromRequest } from "@/lib/auth";
import { isDayStatus, isOffDay } from "@/lib/class-days";
import type { AssignmentProgress, AttendanceMark, ClassAssignment, ClassDayStatus, FeeKind } from "@/lib/types";

async function guard(req: Request) {
  if (!assertSameOrigin(req)) return { error: json({ ok: false, error: "This action can only be taken from the SkilVantage site." }, 403) };
  const session = await sessionFromRequest(req);
  if (!session) return { error: json({ ok: false, error: "Sign in required." }, 401) };
  return { session };
}

function day(value: unknown) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
}

export async function postAttendance(req: Request) {
  const access = await guard(req);
  if ("error" in access) return access.error;
  const body = await readJson(req);
  if (!body.ok || !body.data || typeof body.data !== "object") return json({ ok: false, error: "Check the attendance mark." }, 400);
  const data = body.data as { batchId?: unknown; memberId?: unknown; date?: unknown; status?: unknown };
  const batchId = String(data.batchId || "");
  const memberId = String(data.memberId || "");
  const date = day(data.date);
  const status = isDayStatus(data.status) ? data.status : "";
  const batch = await getStore().getBatch(batchId);
  const members = batch ? await getStore().listMembers(batchId) : [];
  if (!batch || !members.some((member) => member.id === memberId) || !date) {
    return json({ ok: false, error: "Choose a student and a valid day." }, 400);
  }
  if (!status) {
    await getStore().clearAttendance(batchId, memberId, date);
    return json({ ok: true, mark: null });
  }
  const mark = await getStore().markAttendance({
    id: attendanceId(),
    batchId,
    memberId,
    date,
    status: status as ClassDayStatus,
    createdAt: new Date().toISOString(),
  });
  return json({ ok: true, mark });
}

export async function postAttendanceMarks(req: Request) {
  const access = await guard(req);
  if ("error" in access) return access.error;
  const body = await readJson(req);
  if (!body.ok || !body.data || typeof body.data !== "object") return json({ ok: false, error: "Send the batch and the marks." }, 400);
  const data = body.data as { batchId?: unknown; marks?: unknown };
  const batchId = String(data.batchId || "");
  if (!batchId || !Array.isArray(data.marks) || data.marks.length === 0 || data.marks.length > 6000) {
    return json({ ok: false, error: "Send between 1 and 6000 marks for one batch." }, 400);
  }
  const members = new Set((await getStore().listMembers(batchId)).map((member) => member.id));
  if (members.size === 0) return json({ ok: false, error: "That batch has no learners." }, 400);
  const createdAt = new Date().toISOString();
  const marks: AttendanceMark[] = [];
  const rejected: number[] = [];
  data.marks.forEach((raw, index) => {
    const row = (raw && typeof raw === "object" ? raw : {}) as { memberId?: unknown; date?: unknown; status?: unknown };
    const memberId = String(row.memberId || "");
    const date = day(row.date);
    const status = row.status;
    if (!members.has(memberId) || !date || !isDayStatus(status)) {
      rejected.push(index);
      return;
    }
    marks.push({ id: attendanceId(), batchId, memberId, date, status, createdAt });
  });
  if (rejected.length) return json({ ok: false, error: `${rejected.length} marks were not valid; nothing was saved.`, rejected: rejected.slice(0, 50) }, 400);
  const result = await getStore().upsertAttendance(marks);
  return json({ ok: true, ...result });
}

export async function postHoliday(req: Request) {
  const access = await guard(req);
  if ("error" in access) return access.error;
  const body = await readJson(req);
  if (!body.ok || !body.data || typeof body.data !== "object") return json({ ok: false, error: "Choose the day to mark as a holiday." }, 400);
  const data = body.data as { date?: unknown; people?: unknown };
  const date = day(data.date);
  const kind = isOffDay(String((data as { kind?: unknown }).kind || "holiday")) ? (String((data as { kind?: unknown }).kind || "holiday") as "holiday" | "cancelled" | "noclass") : "holiday";
  const people = Array.isArray(data.people) ? data.people.slice(0, 400) : [];
  if (!date || people.length === 0) return json({ ok: false, error: "Choose the day and the batch to mark as a holiday." }, 400);
  const batches = await getStore().listBatches();
  const members = (await Promise.all(batches.map((batch) => getStore().listMembers(batch.id)))).flat();
  const allowed = new Set(members.map((member) => `${member.batchId}|${member.id}`));
  const createdAt = new Date().toISOString();
  let saved = 0;
  for (const person of people) {
    if (!person || typeof person !== "object") continue;
    const batchId = String((person as { batchId?: unknown }).batchId || "");
    const memberId = String((person as { memberId?: unknown }).memberId || "");
    if (!allowed.has(`${batchId}|${memberId}`)) continue;
    await getStore().markAttendance({
      id: attendanceId(),
      batchId,
      memberId,
      date,
      status: kind,
      createdAt,
    });
    saved += 1;
  }
  if (!saved) return json({ ok: false, error: "No one in this list could be marked." }, 400);
  return json({ ok: true, saved });
}

export async function postFee(req: Request) {
  const access = await guard(req);
  if ("error" in access) return access.error;
  const body = await readJson(req);
  if (!body.ok || !body.data || typeof body.data !== "object") return json({ ok: false, error: "Check the payment." }, 400);
  const data = body.data as { batchId?: unknown; memberId?: unknown; amount?: unknown; kind?: unknown; paidOn?: unknown; note?: unknown };
  const batchId = String(data.batchId || "");
  const memberId = String(data.memberId || "");
  const amount = Number(data.amount);
  const kind = data.kind === "cash" || data.kind === "bank" || data.kind === "upi" ? data.kind : "";
  const paidOn = day(data.paidOn);
  const note = String(data.note || "").slice(0, 240);
  const members = await getStore().listMembers(batchId);
  if (!members.some((member) => member.id === memberId) || !Number.isFinite(amount) || amount <= 0 || amount > 10000000 || !kind || !paidOn) {
    return json({ ok: false, error: "Choose the student, amount, and how it was paid." }, 400);
  }
  const fee = {
    id: feeId(),
    batchId,
    memberId,
    amount: Math.round(amount),
    kind: kind as FeeKind,
    paidOn,
    note,
    createdAt: new Date().toISOString(),
  };
  await getStore().addFee(fee);
  return json({ ok: true, fee }, 201);
}

function cashFields(kind: FeeKind, currentMode: string) {
  if (kind === "cash") return { account: "cash" as const, mode: "Cash" };
  if (kind === "upi") return { account: "bank" as const, mode: "UPI" };
  return { account: "bank" as const, mode: currentMode && currentMode !== "Cash" && currentMode !== "UPI" ? currentMode : "Bank Transfer" };
}

/** Changes a recorded payment; a matching Cash & Bank entry is changed with it so the two never disagree. */
export async function patchFee(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const access = await guard(req);
  if ("error" in access) return access.error;
  const { id } = await ctx.params;
  const body = await readJson(req);
  if (!body.ok || !body.data || typeof body.data !== "object") return json({ ok: false, error: "Check the payment." }, 400);
  const store = getStore();
  const current = (await store.listFees()).find((fee) => fee.id === id);
  if (!current) return json({ ok: false, error: "That payment is no longer recorded." }, 404);
  const data = body.data as { amount?: unknown; kind?: unknown; paidOn?: unknown; note?: unknown };
  const amount = Number(data.amount);
  const kind = data.kind === "cash" || data.kind === "bank" || data.kind === "upi" ? data.kind : "";
  const paidOn = day(data.paidOn);
  const note = String(data.note ?? "").slice(0, 240);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 10000000 || !kind || !paidOn) {
    return json({ ok: false, error: "Enter an amount above zero, how it was paid, and the date." }, 400);
  }
  const fee = { ...current, amount: Math.round(amount), kind: kind as FeeKind, paidOn, note };
  await store.updateFee(fee);
  const entry = (await store.listCashEntries()).find((item) => item.feeId === id);
  if (entry) {
    const { id: entryId, createdAt, ...rest } = entry;
    void createdAt;
    await store.updateCashEntry(entryId, { ...rest, ...cashFields(fee.kind, entry.mode), amount: fee.amount, date: paidOn, description: note });
  }
  return json({ ok: true, fee });
}

/** Removes a recorded payment and the Cash & Bank entry made for it, if any. */
export async function deleteFeePayment(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const access = await guard(req);
  if ("error" in access) return access.error;
  const { id } = await ctx.params;
  const store = getStore();
  const entry = (await store.listCashEntries()).find((item) => item.feeId === id);
  const removed = await store.deleteFee(id);
  if (!removed) return json({ ok: false, error: "That payment is no longer recorded." }, 404);
  if (entry) await store.deleteCashEntry(entry.id);
  return json({ ok: true });
}

export async function postAssignment(req: Request) {
  const access = await guard(req);
  if ("error" in access) return access.error;
  const body = await readJson(req);
  if (!body.ok || !body.data || typeof body.data !== "object") return json({ ok: false, error: "Check the assignment." }, 400);
  const data = body.data as { batchId?: unknown; title?: unknown; dueOn?: unknown };
  const batchId = String(data.batchId || "");
  const title = String(data.title || "").trim().slice(0, 120);
  const dueOn = day(data.dueOn);
  const members = await getStore().listMembers(batchId);
  if (!title || !dueOn || members.length === 0) return json({ ok: false, error: "Add students to the batch, then name the assignment." }, 400);
  const createdAt = new Date().toISOString();
  for (const member of members) {
    await getStore().addAssignment({
      id: assignmentId(),
      batchId,
      memberId: member.id,
      title,
      dueOn,
      status: "pending",
      createdAt,
    });
  }
  return json({ ok: true }, 201);
}

export async function postAssignmentMarks(req: Request) {
  const access = await guard(req);
  if ("error" in access) return access.error;
  const body = await readJson(req);
  if (!body.ok || !body.data || typeof body.data !== "object") return json({ ok: false, error: "Send the batch and the marks." }, 400);
  const data = body.data as { batchId?: unknown; items?: unknown };
  const batchId = String(data.batchId || "");
  if (!batchId || !Array.isArray(data.items) || data.items.length === 0 || data.items.length > 3000) {
    return json({ ok: false, error: "Send between 1 and 3000 marks for one batch." }, 400);
  }
  const members = new Set((await getStore().listMembers(batchId)).map((member) => member.id));
  if (members.size === 0) return json({ ok: false, error: "That batch has no learners." }, 400);
  const createdAt = new Date().toISOString();
  const items: ClassAssignment[] = [];
  const rejected: number[] = [];
  data.items.forEach((raw, index) => {
    const row = (raw && typeof raw === "object" ? raw : {}) as { memberId?: unknown; title?: unknown; dueOn?: unknown; status?: unknown };
    const memberId = String(row.memberId || "");
    const title = String(row.title || "").trim().slice(0, 120);
    const dueOn = day(row.dueOn);
    // "reviewed" was the old name for the third mark; read it as late submission.
    const status = row.status === "reviewed" ? "late" : row.status;
    if (!members.has(memberId) || !title || !dueOn || (status !== "pending" && status !== "submitted" && status !== "late")) {
      rejected.push(index);
      return;
    }
    items.push({ id: assignmentId(), batchId, memberId, title, dueOn, status, createdAt });
  });
  if (rejected.length) return json({ ok: false, error: `${rejected.length} marks were not valid; nothing was saved.`, rejected: rejected.slice(0, 50) }, 400);
  const result = await getStore().upsertAssignments(items);
  return json({ ok: true, ...result });
}

export async function deleteAssignments(req: Request) {
  const access = await guard(req);
  if ("error" in access) return access.error;
  const body = await readJson(req);
  if (!body.ok || !body.data || typeof body.data !== "object") return json({ ok: false, error: "Choose the batch and the day to clear." }, 400);
  const data = body.data as { batchId?: unknown; dueOn?: unknown; title?: unknown };
  const batchId = String(data.batchId || "");
  const dueOn = day(data.dueOn);
  const title = typeof data.title === "string" && data.title.trim() ? data.title : undefined;
  if (!batchId || !dueOn) return json({ ok: false, error: "Choose the batch and the day to clear." }, 400);
  const removed = await getStore().deleteAssignments(batchId, dueOn, title);
  if (!removed) return json({ ok: false, error: "No assignment was due on that day." }, 404);
  return json({ ok: true, removed });
}

/** Rename a topic and/or move it to another day, for everyone who has it. Marks are kept. */
export async function editAssignments(req: Request) {
  const access = await guard(req);
  if ("error" in access) return access.error;
  const body = await readJson(req);
  if (!body.ok || !body.data || typeof body.data !== "object") return json({ ok: false, error: "Choose the assignment to edit." }, 400);
  const data = body.data as { batchId?: unknown; dueOn?: unknown; title?: unknown; newTitle?: unknown; newDueOn?: unknown };
  const batchId = String(data.batchId || "");
  const dueOn = day(data.dueOn);
  const title = typeof data.title === "string" ? data.title : "";
  const newTitle = typeof data.newTitle === "string" ? data.newTitle.trim().slice(0, 160) : "";
  const newDueOn = day(data.newDueOn);
  if (!batchId || !dueOn || !title) return json({ ok: false, error: "Choose the assignment to edit." }, 400);
  if (!newTitle) return json({ ok: false, error: "The assignment name can't be empty." }, 400);
  if (!newDueOn) return json({ ok: false, error: "Choose a valid date." }, 400);
  if (newTitle === title && newDueOn === dueOn) return json({ ok: true, moved: 0 });
  const store = getStore();
  const rows = (await store.listAssignments()).filter((item) => item.batchId === batchId && item.dueOn === dueOn && item.title === title);
  if (!rows.length) return json({ ok: false, error: "That assignment was not found. Refresh and try again." }, 404);
  const createdAt = new Date().toISOString();
  // Write the new rows first, then remove the old ones, so nothing is lost if one step fails.
  await store.upsertAssignments(rows.map((item) => ({ ...item, id: assignmentId(), title: newTitle, dueOn: newDueOn, createdAt })));
  await store.deleteAssignments(batchId, dueOn, title);
  return json({ ok: true, moved: rows.length });
}

export async function patchAssignment(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const access = await guard(req);
  if ("error" in access) return access.error;
  const { id } = await ctx.params;
  const body = await readJson(req);
  if (!body.ok || !body.data || typeof body.data !== "object") return json({ ok: false, error: "Check the update." }, 400);
  const raw = (body.data as { status?: unknown }).status;
  const status = raw === "reviewed" ? "late" : raw;
  if (status !== "pending" && status !== "submitted" && status !== "late") {
    return json({ ok: false, error: "Choose pending, submitted, or late submission." }, 400);
  }
  const item = await getStore().updateAssignment(id, status as AssignmentProgress);
  if (!item) return json({ ok: false, error: "Assignment not found." }, 404);
  return json({ ok: true, item });
}

export async function postTeacherNote(req: Request) {
  const access = await guard(req);
  if ("error" in access) return access.error;
  const body = await readJson(req);
  if (!body.ok || !body.data || typeof body.data !== "object") return json({ ok: false, error: "Check the note." }, 400);
  const data = body.data as { batchId?: unknown; body?: unknown };
  const batchId = String(data.batchId || "");
  const text = String(data.body || "").trim().slice(0, 1000);
  const batch = await getStore().getBatch(batchId);
  if (!batch || !text) return json({ ok: false, error: "Choose a batch and write the note." }, 400);
  const note = { id: teacherNoteId(), batchId, body: text, createdAt: new Date().toISOString() };
  await getStore().addTeacherNote(note);
  return json({ ok: true, note }, 201);
}
