import { FileStore } from "@/lib/store/file";
import { MongoStore } from "@/lib/store/mongo";
import { PostgresStore } from "@/lib/store/postgres";
import type { LeadStore } from "@/lib/store/types";

const globalStore = globalThis as unknown as { skilVantageStore?: LeadStore };

function createStore() {
  if (process.env.MONGODB_URI) return new MongoStore();
  if (process.env.DATABASE_URL) return new PostgresStore();
  return new FileStore();
}

export function getStore() {
  const current = globalStore.skilVantageStore as (LeadStore & { storeVersion?: number }) | undefined;
  if (current?.storeVersion === 2) return current;
  const created = createStore();
  globalStore.skilVantageStore = created;
  return created;
}

export function resetStoreForTests() {
  globalStore.skilVantageStore = undefined;
}

export type { LeadStore };
