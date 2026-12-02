import assert from "node:assert/strict";
import test from "node:test";
import { emptyCashBook } from "../src/lib/cash-book";
import { MongoStore } from "../src/lib/store/mongo";
import type { Faculty } from "../src/lib/types";

function desk(extra: Record<string, unknown> = {}) {
  return JSON.stringify({
    meta: {},
    registrations: [],
    enquiries: [],
    followups: [],
    events: [],
    sessions: [],
    batches: [],
    learners: [],
    removed: [],
    attendance: [],
    fees: [],
    assignments: [],
    teacherNotes: [],
    teachers: [],
    teacherDays: [],
    teacherPays: [],
    cashEntries: [],
    files: [],
    cashBook: emptyCashBook(),
    ...extra,
  });
}

const kiran: Faculty = {
  id: "SVQ-KIRAN",
  fullName: "Kiran Das",
  phone: "9876504444",
  email: "kiran@example.com",
  course: "data-analyst",
  rate: 350,
  note: "",
  createdAt: "2026-12-01T00:00:00.000Z",
};

test("a change made by another server copy shows up once the short snapshot window passes", async () => {
  class Probe extends MongoStore {
    fetches = 0;
    snapshot = desk();

    protected async fetchAll() {
      this.fetches += 1;
      return this.snapshot;
    }
  }

  const realNow = Date.now;
  let now = realNow();
  Date.now = () => now;
  try {
    const store = new Probe();
    store.reload();
    assert.equal((await store.listFaculty()).length, 0);
    assert.equal(store.fetches, 1);

    // Another copy of the server adds a teacher straight in the database.
    store.snapshot = desk({ teachers: [kiran] });

    // Reads in the same page render still share one snapshot.
    now += 200;
    assert.equal((await store.listFaculty()).length, 0);
    assert.equal(store.fetches, 1);

    // A refresh a few seconds later sees the new teacher without any reload call.
    now += 5000;
    const teachers = await store.listFaculty();
    assert.deepEqual(teachers.map((item) => item.id), ["SVQ-KIRAN"]);
    assert.equal(store.fetches, 2);

    // And a delete made elsewhere disappears the same way.
    store.snapshot = desk();
    now += 5000;
    assert.equal((await store.listFaculty()).length, 0);
    assert.equal(store.fetches, 3);
  } finally {
    Date.now = realNow;
  }
});

test("clearing a day's assignment removes only that batch, day, and title", async () => {
  const removed: string[] = [];
  const row = (id: string, batchId: string, title: string, dueOn: string) => ({ id, batchId, memberId: `M-${id}`, title, dueOn, status: "pending", createdAt: "2026-12-01T00:00:00.000Z" });
  const assignments = [
    row("A1", "SASI", "SQL practice set", "2026-12-02"),
    row("A2", "SASI", "SQL practice set", "2026-12-02"),
    row("A3", "SASI", "Pandas quiz", "2026-12-02"),
    row("A4", "SASI", "SQL practice set", "2026-12-03"),
    row("A5", "WISE", "SQL practice set", "2026-12-02"),
  ];
  class Probe extends MongoStore {
    protected async fetchAll() {
      return desk({ assignments });
    }
    protected async putDocs() {}
    protected async removeIds(name: string, ids: string[]) {
      if (ids.length) removed.push(`${name}:${ids.sort().join(",")}`);
    }
    protected async putSetting() {}
    protected async writeFile() {}
  }
  const store = new Probe();
  store.reload();
  assert.equal(await store.deleteAssignments("SASI", "2026-12-02", "SQL practice set"), 2);
  assert.deepEqual(removed, ["assignments:A1,A2"]);
  assert.deepEqual((await store.listAssignments()).map((item) => item.id).sort(), ["A3", "A4", "A5"]);
  assert.equal(await store.deleteAssignments("SASI", "2026-12-02"), 1);
  assert.deepEqual(removed.at(-1), "assignments:A3");
  assert.equal(await store.deleteAssignments("SASI", "2026-12-09"), 0);
});

test("bulk marks add new rows and update existing ones without duplicating", async () => {
  const put: string[] = [];
  const existing = [{ id: "A1", batchId: "SASI", memberId: "M1", title: "SQL DAY 2", dueOn: "2026-09-15", status: "pending", createdAt: "2026-09-15T00:00:00.000Z" }];
  class Probe extends MongoStore {
    protected async fetchAll() {
      return desk({ assignments: existing });
    }
    protected async putDocs(name: string, docs: { _id: unknown }[]) {
      if (docs.length) put.push(`${name}:${docs.map((doc) => String(doc._id)).sort().join(",")}`);
    }
    protected async removeIds() {}
    protected async putSetting() {}
    protected async writeFile() {}
  }
  const store = new Probe();
  store.reload();
  const row = (id: string, memberId: string, status: "pending" | "submitted" | "reviewed") => ({ id, batchId: "SASI", memberId, title: "SQL DAY 2", dueOn: "2026-09-15", status, createdAt: "2026-12-02T00:00:00.000Z" });
  assert.deepEqual(await store.upsertAssignments([row("NEW1", "M1", "submitted"), row("NEW2", "M2", "pending")]), { added: 1, updated: 1 });
  const rows = await store.listAssignments("SASI");
  assert.deepEqual(rows.map((item) => [item.id, item.memberId, item.status]).sort(), [["A1", "M1", "submitted"], ["NEW2", "M2", "pending"]]);
  assert.deepEqual(await store.upsertAssignments([row("NEW3", "M1", "submitted")]), { added: 0, updated: 0 });
});

test("bulk attendance adds new days and replaces a changed mark", async () => {
  const existing = [{ id: "T1", batchId: "SASI", memberId: "M1", date: "2026-09-01", status: "absent", createdAt: "2026-09-01T00:00:00.000Z" }];
  class Probe extends MongoStore {
    protected async fetchAll() {
      return desk({ attendance: existing });
    }
    protected async putDocs() {}
    protected async removeIds() {}
    protected async putSetting() {}
    protected async writeFile() {}
  }
  const store = new Probe();
  store.reload();
  const mark = (id: string, memberId: string, date: string, status: "present" | "absent" | "holiday") => ({ id, batchId: "SASI", memberId, date, status, createdAt: "2026-12-02T00:00:00.000Z" });
  assert.deepEqual(await store.upsertAttendance([mark("N1", "M1", "2026-09-01", "present"), mark("N2", "M1", "2026-09-02", "absent"), mark("N3", "M2", "2026-09-04", "holiday")]), { added: 2, updated: 1 });
  const rows = (await store.listAttendance("SASI")).map((item) => [item.memberId, item.date, item.status]).sort();
  assert.deepEqual(rows, [["M1", "2026-09-01", "present"], ["M1", "2026-09-02", "absent"], ["M2", "2026-09-04", "holiday"]]);
  assert.deepEqual(await store.upsertAttendance([mark("N4", "M1", "2026-09-01", "present")]), { added: 0, updated: 0 });
});
