import { Binary, MongoClient } from "mongodb";
import { emptyCashBook } from "@/lib/cash-book";
import { FileStore } from "@/lib/store/file";
import type { AnalyticsEvent, Registration } from "@/lib/types";

const lists = [
  "registrations",
  "enquiries",
  "followups",
  "events",
  "sessions",
  "batches",
  "learners",
  "removed",
  "attendance",
  "fees",
  "assignments",
  "teacherNotes",
  "teachers",
  "teacherDays",
  "teacherPays",
  "cashEntries",
  "feePromises",
] as const;

type ListName = (typeof lists)[number];

// Analytics events live in their own collection and are read with a date filter.
// They are kept out of the desk snapshot so every desk page does not download them.
const snapshotLists = lists.filter((name) => name !== "events");

// A snapshot is shared only by reads that arrive within this window, which covers the
// parallel reads of one page render. Vercel runs several copies of this server, and a
// copy must not keep showing data that another copy has since changed.
const SNAPSHOT_TTL_MS = 1500;
type Row = Record<string, unknown>;
type MongoDoc = { _id: string; body?: unknown; data?: unknown; [key: string]: unknown };

const globalMongo = globalThis as unknown as {
  skilVantageMongo?: MongoClient;
  skilVantageMongoCache?: { version: number; json: string | null; at: number };
};

let version = 0;

function uri() {
  const value = process.env.MONGODB_URI;
  if (!value) throw new Error("MONGODB_URI is not set");
  return value;
}

function client() {
  if (!globalMongo.skilVantageMongo) {
    globalMongo.skilVantageMongo = new MongoClient(uri(), { family: 4, serverSelectionTimeoutMS: 10000 });
  }
  return globalMongo.skilVantageMongo;
}

function database() {
  return client().db(process.env.MONGODB_DB || "skilvantage");
}

function collection(name: string) {
  return database().collection<MongoDoc>(name);
}

function asBuffer(value: unknown) {
  if (Buffer.isBuffer(value)) return value;
  if (value instanceof Binary) return Buffer.from(value.buffer);
  if (value instanceof Uint8Array) return Buffer.from(value);
  return Buffer.alloc(0);
}

function keyFor(name: ListName, row: Row) {
  return String(name === "sessions" ? row.tokenHash : row.id);
}

function withoutId(doc: MongoDoc) {
  const row: Row = { ...doc };
  delete row._id;
  return row;
}

function sameJson(left: unknown, right: unknown) {
  return JSON.stringify(left ?? null) === JSON.stringify(right ?? null);
}

function withoutData(row: Row) {
  const copy = { ...row };
  delete copy.data;
  delete copy._id;
  return copy;
}

function cacheJson(body: unknown) {
  const clone = JSON.parse(JSON.stringify(body)) as { files?: Row[] };
  if (Array.isArray(clone.files)) {
    for (const file of clone.files) delete file.data;
  }
  return JSON.stringify(clone);
}

export class MongoStore extends FileStore {
  kind = "mongo" as const;
  private flight: Promise<string | null> | null = null;
  private flightVersion = -1;

  protected async findRows(name: ListName | "files", filter: Record<string, unknown> = {}) {
    return collection(name).find(filter).toArray();
  }

  protected async deleteRows(name: ListName | "files", filter: Record<string, unknown>) {
    const result = await collection(name).deleteMany(filter);
    return result.deletedCount;
  }

  protected invalidate() {
    version += 1;
    globalMongo.skilVantageMongoCache = undefined;
    this.flight = null;
    this.flightVersion = -1;
  }

  reload() {
    this.invalidate();
  }

  override async recordEvent(event: AnalyticsEvent) {
    await collection("events").replaceOne({ _id: event.id }, { ...event, _id: event.id }, { upsert: true });
  }

  override async listEventsSince(iso: string): Promise<AnalyticsEvent[]> {
    const docs = await collection("events").find({ createdAt: { $gte: iso } }).toArray();
    return docs.map((doc) => withoutId(doc) as unknown as AnalyticsEvent);
  }

  override async listRegistrations(): Promise<Registration[]> {
    const docs = await this.findRows("registrations");
    return docs.map((doc) => withoutId(doc) as unknown as Registration);
  }

  override async deleteRegistration(id: string) {
    return this.locked(async () => {
      const current = (await this.findRows("registrations", { _id: id }))[0];
      if (!current) return false;
      await this.deleteRows("registrations", { _id: id });
      await this.deleteRows("followups", { registrationId: id });
      const resumeId = typeof current.resumeFileId === "string" ? current.resumeFileId : "";
      if (resumeId) await this.deleteRows("files", { _id: resumeId });
      this.invalidate();
      return true;
    });
  }

  protected async putDocs(name: ListName, docs: MongoDoc[]) {
    if (!docs.length) return;
    await collection(name).bulkWrite(docs.map((doc) => ({
      replaceOne: { filter: { _id: doc._id }, replacement: doc, upsert: true },
    })), { ordered: false });
  }

  protected async removeIds(name: ListName | "files", ids: string[]) {
    if (!ids.length) return;
    await collection(name).deleteMany({ _id: { $in: ids } });
  }

  protected async putSetting(id: "meta" | "cashBook", doc: Row) {
    const clean = { ...doc };
    delete clean._id;
    await collection("settings").replaceOne({ _id: id }, { _id: id, ...clean }, { upsert: true });
  }

  protected async readFile(id: string) {
    return collection("files").findOne({ _id: id });
  }

  protected async writeFile(id: string, meta: Row, data: Buffer | null) {
    const clean = { ...meta };
    delete clean._id;
    delete clean.data;
    const table = collection("files");
    if (data) {
      await table.replaceOne({ _id: id }, { ...clean, _id: id, data }, { upsert: true });
      return;
    }
    await table.updateOne({ _id: id }, { $set: { ...clean, _id: id } }, { upsert: true });
  }

  override async getFile(id: string) {
    const doc = await this.readFile(id);
    if (!doc) return null;
    const row = withoutId(doc);
    const data = Buffer.from(asBuffer(doc.data));
    return {
      id: String(row.id || id),
      filename: String(row.filename || "file"),
      mime: String(row.mime || "application/octet-stream"),
      size: Number(row.size || data.length),
      createdAt: String(row.createdAt || new Date(0).toISOString()),
      data,
    };
  }

  protected async loadRaw(): Promise<string | null> {
    const seen = version;
    const cached = globalMongo.skilVantageMongoCache;
    if (cached && cached.version === seen && Date.now() - cached.at < SNAPSHOT_TTL_MS) return cached.json;
    if (cached && cached.version === seen) {
      // The snapshot is too old to trust: fetch a fresh one under a new version.
      version += 1;
      return this.loadRaw();
    }
    if (!this.flight || this.flightVersion !== seen) {
      this.flightVersion = seen;
      const run = this.fetchAll();
      this.flight = run;
      void run.finally(() => {
        if (this.flight === run) this.flight = null;
      });
    }
    const json = await this.flight;
    if (version === seen) globalMongo.skilVantageMongoCache = { version, json, at: Date.now() };
    const current = globalMongo.skilVantageMongoCache;
    if (current && current.version === version) return current.json;
    return json;
  }

  protected async fetchAll() {
    const [rows, settings, files, legacy] = await Promise.all([
      Promise.all(snapshotLists.map((name) => collection(name).find().toArray())),
      collection("settings").find().toArray(),
      collection("files").find({}, { projection: { data: 0 } }).toArray(),
      collection("desk").findOne({ _id: "store" }),
    ]);
    if (rows.every((docs) => docs.length === 0) && settings.length === 0 && legacy?.body) {
      if (typeof legacy.body === "object") {
        const old = legacy.body as Parameters<FileStore["saveRaw"]>[0];
        await this.saveRaw(old);
        if (Array.isArray(old.events) && old.events.length) {
          await this.putDocs("events", old.events.map((row) => ({ ...(row as unknown as Row), _id: row.id })));
        }
        await collection("desk").deleteOne({ _id: "store" });
        return cacheJson({ ...old, events: [] });
      }
      return null;
    }
    if (rows.every((docs) => docs.length === 0) && settings.length === 0) return null;
    const body: Record<string, unknown> = {};
    snapshotLists.forEach((name, index) => {
      body[name] = rows[index].map(withoutId);
    });
    body.events = [];
    const meta = settings.find((doc) => doc._id === "meta");
    const cashBook = settings.find((doc) => doc._id === "cashBook");
    body.meta = meta ? withoutId(meta) : {};
    body.cashBook = cashBook ? withoutId(cashBook) : emptyCashBook();
    body.files = files.map((file) => withoutData(withoutId(file)));
    if (legacy) await collection("desk").deleteOne({ _id: "store" });
    return JSON.stringify(body);
  }

  protected async saveRaw(body: Parameters<FileStore["saveRaw"]>[0]) {
    const record = body as unknown as Record<ListName | "meta" | "cashBook" | "files", unknown>;
    const previous: Record<string, unknown> | null = globalMongo.skilVantageMongoCache?.json
      ? JSON.parse(globalMongo.skilVantageMongoCache.json) as Record<string, unknown>
      : null;
    for (const name of snapshotLists) {
      const next = Array.isArray(record[name]) ? record[name] as Row[] : [];
      const prev = previous && Array.isArray(previous[name]) ? previous[name] as Row[] : null;
      await this.syncList(name, previous ? prev ?? [] : null, next);
    }
    const nextMeta = (record.meta || {}) as Row;
    const prevMeta = (previous?.meta || {}) as Row;
    if (!sameJson(prevMeta, nextMeta) && Object.keys(nextMeta).length) await this.putSetting("meta", nextMeta);
    const nextBook = (record.cashBook || emptyCashBook()) as Row;
    const prevBook = previous ? (previous.cashBook || emptyCashBook()) as Row : null;
    if (!sameJson(prevBook, nextBook) && !(prevBook === null && sameJson(nextBook, emptyCashBook()))) {
      await this.putSetting("cashBook", nextBook);
    }
    const nextFiles = Array.isArray(record.files) ? record.files as Row[] : [];
    const prevFiles = previous && Array.isArray(previous.files) ? previous.files as Row[] : null;
    await this.syncFiles(previous ? prevFiles ?? [] : null, nextFiles);
    version += 1;
    globalMongo.skilVantageMongoCache = { version, json: cacheJson({ ...body, events: [] }), at: Date.now() };
  }

  private async syncList(name: ListName, prev: Row[] | null, next: Row[]) {
    if (!prev) {
      if (!next.length) return;
      await this.putDocs(name, next.map((row) => ({ ...row, _id: keyFor(name, row) })));
      return;
    }
    if (sameJson(prev, next)) return;
    const prevBy = new Map(prev.map((row) => [keyFor(name, row), row]));
    const keep = new Set<string>();
    const changed: MongoDoc[] = [];
    for (const row of next) {
      const _id = keyFor(name, row);
      keep.add(_id);
      const before = prevBy.get(_id);
      if (!before || !sameJson(before, row)) changed.push({ ...row, _id });
      prevBy.delete(_id);
    }
    await this.putDocs(name, changed);
    await this.removeIds(name, [...prevBy.keys()]);
  }

  private async syncFiles(prev: Row[] | null, next: Row[]) {
    if (!prev) {
      for (const file of next) {
        const id = String(file.id || "");
        if (!id || typeof file.data !== "string") continue;
        await this.writeFile(id, withoutData(file), Buffer.from(file.data, "base64"));
      }
      return;
    }
    if (sameJson(prev.map(withoutData), next.map(withoutData)) && next.every((file) => typeof file.data !== "string")) return;
    const prevBy = new Map(prev.map((file) => [String(file.id || ""), file]));
    const keep = new Set<string>();
    for (const file of next) {
      const id = String(file.id || "");
      if (!id) continue;
      keep.add(id);
      const before = prevBy.get(id);
      const meta = withoutData(file);
      const metaChanged = !before || !sameJson(withoutData(before), meta);
      if (typeof file.data === "string") await this.writeFile(id, meta, Buffer.from(file.data, "base64"));
      else if (metaChanged) await this.writeFile(id, meta, null);
    }
    await this.removeIds("files", [...prevBy.keys()].filter((id) => id && !keep.has(id)));
  }
}
