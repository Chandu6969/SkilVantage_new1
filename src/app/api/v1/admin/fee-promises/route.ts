import { sessionFromRequest } from "@/lib/auth";
import { randomCode } from "@/lib/ids";
import { assertSameOrigin, json, readJson } from "@/lib/security";
import { getStore } from "@/lib/store";
import type { FeePromise } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function adminOnly(req: Request) {
  if (!assertSameOrigin(req)) return json({ ok: false, error: "This can only be used from the SkilVantage site." }, 403);
  const session = await sessionFromRequest(req);
  if (!session) return json({ ok: false, error: "Sign in required." }, 401);
  if (session.role !== "admin") return json({ ok: false, error: "Only admins can change fee reminders." }, 403);
  return null;
}

/** Save "will pay on" for one learner (replaces their earlier promise). */
export async function POST(req: Request) {
  const blocked = await adminOnly(req);
  if (blocked) return blocked;
  const body = await readJson(req, 4_000);
  const data = (body.ok ? body.data : {}) as { memberId?: unknown; payOn?: unknown; amount?: unknown; note?: unknown };
  const memberId = String(data.memberId || "");
  const payOn = String(data.payOn || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(payOn)) return json({ ok: false, error: "Choose the day they will pay." }, 400);
  const store = getStore();
  const batches = await store.listBatches();
  const lists = await Promise.all(batches.map((batch) => store.listMembers(batch.id)));
  const member = lists.flat().find((item) => item.id === memberId);
  if (!member) return json({ ok: false, error: "That learner was not found." }, 404);
  const amount = Math.max(0, Math.round(Number(data.amount) || 0));
  const promise: FeePromise = {
    id: `SVP-${randomCode(6)}`,
    batchId: member.batchId,
    memberId: member.id,
    payOn,
    amount,
    note: String(data.note || "").trim().slice(0, 200),
    createdAt: new Date().toISOString(),
  };
  await store.saveFeePromise(promise);
  return json({ ok: true, promise });
}

/** Clear a promise. */
export async function DELETE(req: Request) {
  const blocked = await adminOnly(req);
  if (blocked) return blocked;
  const id = new URL(req.url).searchParams.get("id") || "";
  const removed = await getStore().deleteFeePromise(id);
  return removed ? json({ ok: true }) : json({ ok: false, error: "That reminder was already cleared." }, 404);
}
