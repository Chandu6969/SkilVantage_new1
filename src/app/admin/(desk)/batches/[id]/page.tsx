import Link from "next/link";
import { notFound } from "next/navigation";
import { BatchBoard } from "@/components/admin/batch-board";
import { BatchRename } from "@/components/admin/batch-rename";
import { DeleteBatch } from "@/components/admin/delete-batch";
import { DeskHeader } from "@/components/admin/desk-header";
import { batchLook } from "@/lib/batches";
import { todayIST } from "@/lib/dates";
import { batchFeePayments } from "@/lib/fee-dues";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function BatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const store = getStore();
  const batch = await store.getBatch(id);
  if (!batch) notFound();
  const members = await store.listMembers(id);
  const [allFees, cash] = await Promise.all([store.listFees(), store.listCashEntries()]);
  const payments = batchFeePayments(id, members, allFees, cash);
  const today = todayIST();
  const todayMarks = (await store.listAttendance(id)).filter((mark) => mark.date === today);
  const peers = await store.listBatches(batch.learnerType);
  const back = batch.learnerType === "student" ? "/admin/students" : "/admin/professionals";
  const look = batchLook(batch);

  return (
    <div>
      <DeskHeader
        eyebrow={batch.label}
        tone={look}
        title={<><span className="text-white">SkilVantage</span> · {batch.name}</>}
        subtitle={`${batch.learnerType === "student" ? "Student" : "Professional"} communication · add people · WhatsApp`}
      />
      <div className="mt-4 flex gap-2 overflow-x-auto text-sm">
        <Link href={back} className="rounded-xl px-3 py-2 text-white" style={{ background: look.from }}>{batch.learnerType === "student" ? "Students" : "Professionals"}</Link>
        <Link href={`/admin/attendance?batch=${batch.id}`} className="rounded-xl border border-[var(--desk-line)] bg-[var(--desk-card)] px-3 py-2">Take Attendance</Link>
        <Link href="/admin/assignments" className="rounded-xl border border-[var(--desk-line)] bg-[var(--desk-card)] px-3 py-2">Assignments</Link>
        <Link href={`/admin/fee-dues?batch=${batch.id}`} className="rounded-xl border border-[var(--desk-line)] bg-[var(--desk-card)] px-3 py-2">Fee Dues</Link>
        <Link href={`/admin/print?section=fees&batch=${batch.id}`} className="rounded-xl border border-[var(--desk-line)] bg-[var(--desk-card)] px-3 py-2">Payment statement</Link>
        <Link href="/admin/attendance" className="rounded-xl border border-[var(--desk-line)] bg-[var(--desk-card)] px-3 py-2">Attendance Reports</Link>
        <BatchRename batch={batch} tone={look.from} />
        <DeleteBatch id={batch.id} name={batch.name} count={members.length} back={back} light />
      </div>
      <BatchBoard batch={batch} members={members} batches={peers} fees={payments} today={today} todayMarks={todayMarks} />
    </div>
  );
}
