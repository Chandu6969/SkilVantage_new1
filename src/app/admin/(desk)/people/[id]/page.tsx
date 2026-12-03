import { notFound } from "next/navigation";
import { PersonBoard } from "@/components/admin/person-board";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const store = getStore();
  const batches = await store.listBatches();
  const members = (await Promise.all(batches.map((batch) => store.listMembers(batch.id)))).flat();
  const member = members.find((item) => item.id === id);
  const batch = member ? batches.find((item) => item.id === member.batchId) : undefined;
  if (!member || !batch) notFound();
  await store.syncAssignments(batch.id);
  // Read the three lists together rather than one after another.
  const [allMarks, allFees, allAssignments] = await Promise.all([store.listAttendance(batch.id), store.listFees(), store.listAssignments()]);
  const marks = allMarks.filter((item) => item.memberId === member.id);
  const fees = allFees.filter((item) => item.memberId === member.id);
  const assignments = allAssignments.filter((item) => item.memberId === member.id);
  const peers = batches.filter((item) => item.learnerType === batch.learnerType);
  return <PersonBoard member={member} batch={batch} batches={peers} marks={marks} fees={fees} assignments={assignments} />;
}
