import assert from "node:assert/strict";
import test from "node:test";
import { emptyCashBook } from "../src/lib/cash-book";
import { MongoStore } from "../src/lib/store/mongo";
import type { BatchMember, Faculty, FeePayment } from "../src/lib/types";

type Doc = { _id: string; [key: string]: unknown };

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
    files: [{ id: "SVR-ASHA", filename: "asha.pdf", mime: "application/pdf", size: 4, createdAt: "2026-12-01T00:00:00.000Z" }],
    cashBook: emptyCashBook(),
    ...extra,
  });
}

test("adding a person writes that document and desk reads share one snapshot", async () => {
  const asha: BatchMember = {
    id: "SVM-ASHA",
    batchId: "SVB-SASI",
    fullName: "Asha Menon",
    phone: "9876501234",
    email: "asha@example.com",
    note: "",
    messaged: false,
    absentToday: false,
    createdAt: "2026-12-01T00:00:00.000Z",
  };

  class Probe extends MongoStore {
    fetches = 0;
    puts: { name: string; ids: string[] }[] = [];
    removed: { name: string; ids: string[] }[] = [];
    fileWrites: { id: string; bytes: number | null }[] = [];
    settings: string[] = [];
    files = new Map<string, Buffer>([["SVR-ASHA", Buffer.from("%PDF")]]);
    snapshot = desk({ learners: [asha] });

    protected async fetchAll() {
      this.fetches += 1;
      await new Promise((resolve) => setTimeout(resolve, 30));
      return this.snapshot;
    }

    protected async putDocs(name: "learners" | "fees" | "files", docs: Doc[]) {
      this.puts.push({ name, ids: docs.map((doc) => String(doc._id)) });
    }

    protected async removeIds(name: "learners" | "fees" | "files", ids: string[]) {
      if (!ids.length) return;
      this.removed.push({ name, ids });
    }

    protected async putSetting(id: "meta" | "cashBook") {
      this.settings.push(id);
    }

    protected async readFile(id: string) {
      const data = this.files.get(id);
      if (!data) return null;
      return { _id: id, id, filename: `${id}.pdf`, mime: "application/pdf", size: data.length, createdAt: "2026-12-01T00:00:00.000Z", data };
    }

    protected async writeFile(id: string, meta: { size?: number }, data: Buffer | null) {
      this.fileWrites.push({ id, bytes: data ? data.length : null });
      if (data) this.files.set(id, data);
      else if (!this.files.has(id)) this.files.set(id, Buffer.alloc(Number(meta.size || 0)));
    }
  }

  const store = new Probe();
  store.invalidate();
  const [fees, teachers, enquiries] = await Promise.all([
    store.listFees(),
    store.listFaculty(),
    store.listEnquiries(),
  ]);
  assert.equal(fees.length, 0);
  assert.equal(teachers.length, 0);
  assert.equal(enquiries.length, 0);
  assert.equal(store.fetches, 1);

  const meera: BatchMember = { ...asha, id: "SVM-MEERA", fullName: "Meera Iyer", email: "meera@example.com", phone: "9876502222" };
  await store.addMember(meera);
  assert.equal(store.fetches, 1);
  assert.deepEqual(store.puts, [{ name: "learners", ids: ["SVM-MEERA"] }]);
  assert.deepEqual(store.removed, []);
  assert.deepEqual(store.fileWrites, []);
  assert.deepEqual(store.settings, []);

  const rohan: BatchMember = { ...asha, id: "SVM-ROHAN", fullName: "Rohan Das", email: "rohan@example.com", phone: "9876503333" };
  await store.addMember(rohan);
  assert.equal(store.fetches, 1);
  assert.deepEqual(store.puts.at(-1), { name: "learners", ids: ["SVM-ROHAN"] });

  const people = await store.listMembers("SVB-SASI");
  assert.deepEqual(people.map((person) => person.id).sort(), ["SVM-ASHA", "SVM-MEERA", "SVM-ROHAN"]);
  assert.equal(store.fetches, 1);

  const fee: FeePayment = {
    id: "SVU-MEERA",
    batchId: "SVB-SASI",
    memberId: "SVM-MEERA",
    amount: 5000,
    kind: "upi",
    paidOn: "2026-12-01",
    note: "First instalment",
    createdAt: "2026-12-01T00:00:00.000Z",
  };
  await store.addFee(fee);
  assert.equal(store.fetches, 1);
  assert.deepEqual(store.puts.at(-1), { name: "fees", ids: ["SVU-MEERA"] });
  assert.deepEqual((await store.listFees()).map((item) => item.id), ["SVU-MEERA"]);

  await store.saveFile(
    { id: "SVR-MEERA", filename: "meera.pdf", mime: "application/pdf", size: 4, createdAt: "2026-12-01T00:00:00.000Z" },
    Buffer.from("%PDF"),
  );
  assert.deepEqual(store.fileWrites, [{ id: "SVR-MEERA", bytes: 4 }]);
  const kept = await store.getFile("SVR-ASHA");
  assert.equal(kept?.data.toString(), "%PDF");
  assert.equal(store.removed.length, 0);
});

test("saving a teacher writes that person and a stale snapshot can reload them", async () => {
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

  class Probe extends MongoStore {
    puts: { name: string; ids: string[] }[] = [];
    snapshot = desk();

    protected async fetchAll() {
      return this.snapshot;
    }

    protected async putDocs(name: "teachers", docs: Doc[]) {
      this.puts.push({ name, ids: docs.map((doc) => String(doc._id)) });
    }

    protected async removeIds() {
      return;
    }

    protected async putSetting() {
      return;
    }

    protected async writeFile() {
      return;
    }

    protected async readFile() {
      return null;
    }
  }

  const store = new Probe();
  store.reload();
  await store.addFaculty(kiran);
  assert.deepEqual(store.puts, [{ name: "teachers", ids: ["SVQ-KIRAN"] }]);
  assert.equal((await store.listFaculty()).some((teacher) => teacher.fullName === "Kiran Das"), true);

  store.snapshot = desk();
  store.reload();
  assert.equal((await store.listFaculty()).length, 0);
  store.snapshot = desk({ teachers: [kiran] });
  assert.equal((await store.listFaculty()).some((teacher) => teacher.id === "SVQ-KIRAN"), false);
  store.reload();
  const found = (await store.listFaculty()).find((teacher) => teacher.id === "SVQ-KIRAN");
  assert.equal(found?.phone, "9876504444");
  assert.equal(found?.course, "data-analyst");
});
