import assert from "node:assert/strict";
import test from "node:test";
import { MongoStore } from "../src/lib/store/mongo";

type Doc = { _id: string; [key: string]: unknown };

test("listing and deleting a registration does not load the rest of the database", async () => {
  const tables = new Map<string, Doc[]>();
  const opened: string[] = [];

  function bucket(name: string) {
    const rows = tables.get(name);
    if (rows) return rows;
    const created: Doc[] = [];
    tables.set(name, created);
    return created;
  }

  function match(row: Doc, filter: Record<string, unknown>) {
    return Object.entries(filter).every(([key, value]) => row[key] === value);
  }

  class Probe extends MongoStore {
    fullLoads = 0;

    protected async loadRaw() {
      this.fullLoads += 1;
      throw new Error("loaded the whole store");
    }

    protected async findRows(name: "registrations" | "files" | "followups", filter: Record<string, unknown> = {}) {
      opened.push(`find:${name}`);
      return bucket(name)
        .filter((row) => match(row, filter))
        .map((row) => ({ ...row }));
    }

    protected async deleteRows(name: "registrations" | "files" | "followups", filter: Record<string, unknown>) {
      opened.push(`delete:${name}`);
      const rows = bucket(name);
      const keep = rows.filter((row) => !match(row, filter));
      const removed = rows.length - keep.length;
      tables.set(name, keep);
      return removed;
    }
  }

  bucket("registrations").push(
    { _id: "SVS-KEEP01", id: "SVS-KEEP01", fullName: "Asha Menon", email: "asha@example.com", sample: false, resumeFileId: "SVR-KEEPFILE" },
    { _id: "SVS-DROP01", id: "SVS-DROP01", fullName: "Meera Iyer", email: "meera@example.com", sample: false, resumeFileId: "SVR-DROPFILE" },
  );
  bucket("followups").push(
    { _id: "SVF-KEEP", id: "SVF-KEEP", registrationId: "SVS-KEEP01" },
    { _id: "SVF-DROP", id: "SVF-DROP", registrationId: "SVS-DROP01" },
  );
  bucket("files").push(
    { _id: "SVR-KEEPFILE", id: "SVR-KEEPFILE", data: "keep-resume" },
    { _id: "SVR-DROPFILE", id: "SVR-DROPFILE", data: "drop-resume" },
  );
  bucket("batches").push({ _id: "SVB-SASI", id: "SVB-SASI", name: "SASI" });
  bucket("events").push({ _id: "E1", id: "E1", eventType: "page_view" });

  const store = new Probe();
  const listed = await store.listRegistrations();
  assert.deepEqual(
    listed.map((item) => item.fullName).sort(),
    ["Asha Menon", "Meera Iyer"],
  );
  assert.equal(store.fullLoads, 0);
  assert.deepEqual(opened, ["find:registrations"]);

  assert.equal(await store.deleteRegistration("SVS-DROP01"), true);
  assert.equal(store.fullLoads, 0);
  assert.deepEqual(opened, [
    "find:registrations",
    "find:registrations",
    "delete:registrations",
    "delete:followups",
    "delete:files",
  ]);

  const after = await store.listRegistrations();
  assert.deepEqual(after.map((item) => item.id), ["SVS-KEEP01"]);
  assert.equal(after[0]?.email, "asha@example.com");
  assert.deepEqual(bucket("followups").map((row) => row._id), ["SVF-KEEP"]);
  assert.deepEqual(bucket("files").map((row) => row._id), ["SVR-KEEPFILE"]);
  assert.equal(bucket("batches").length, 1);
  assert.equal(bucket("events").length, 1);

  const beforeMiss = opened.length;
  assert.equal(await store.deleteRegistration("SVS-GONE01"), false);
  assert.deepEqual(opened.slice(beforeMiss), ["find:registrations"]);
  assert.equal(bucket("registrations").length, 1);
  assert.equal(bucket("files").length, 1);
  assert.equal(store.fullLoads, 0);
});
