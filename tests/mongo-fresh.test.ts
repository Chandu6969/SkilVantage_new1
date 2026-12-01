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
