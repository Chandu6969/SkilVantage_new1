import { sessionFromRequest } from "@/lib/auth";
import { answerQuestion } from "@/lib/assistant";
import { assertSameOrigin, json, readJson } from "@/lib/security";
import { getStore } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Answers a desk question from live data. Runs entirely on our server: no outside AI service. */
export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return json({ ok: false, error: "This can only be used from the SkilVantage site." }, 403);
  const session = await sessionFromRequest(req);
  if (!session) return json({ ok: false, error: "Sign in required." }, 401);
  if (session.role !== "admin") return json({ ok: false, error: "The assistant is available to admins only." }, 403);
  const body = await readJson(req, 4_000);
  const question = body.ok && body.data && typeof body.data === "object" ? String((body.data as { question?: unknown }).question || "").slice(0, 300) : "";
  const store = getStore();
  const batches = await store.listBatches();
  const [members, marks, assignments, fees, faculty, facultyPays, cashBook, cashEntries, feePromises] = await Promise.all([
    Promise.all(batches.map((batch) => store.listMembers(batch.id))).then((lists) => lists.flat()),
    Promise.all(batches.map((batch) => store.listAttendance(batch.id))).then((lists) => lists.flat()),
    store.listAssignments(),
    store.listFees(),
    store.listFaculty(),
    store.listFacultyPays(),
    store.getCashBook(),
    store.listCashEntries(),
    store.listFeePromises(),
  ]);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Calcutta" });
  const answer = answerQuestion(question, { batches, members, marks, assignments, fees, faculty, facultyPays, cashBook, cashEntries, feePromises, today });
  return json({ ok: true, answer });
}
