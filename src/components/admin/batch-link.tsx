import Link from "next/link";
import { BatchRename } from "@/components/admin/batch-rename";
import { DeleteBatch } from "@/components/admin/delete-batch";
import { batchLook } from "@/lib/batches";
import type { TrainingBatch } from "@/lib/types";

export function BatchLink({ batch, count, noun }: { batch: TrainingBatch; count: number; noun: string }) {
  const look = batchLook(batch);
  const people = `${count} ${noun}${count === 1 ? "" : "s"}`;
  return (
    <article
      className="flex items-center justify-between gap-3 rounded-2xl px-4 py-4"
      style={{
        color: "white",
        background: `linear-gradient(115deg, ${look.from}, ${look.to})`,
        boxShadow: `0 14px 32px color-mix(in srgb, ${look.from} 40%, transparent)`,
      }}
    >
      <Link href={`/admin/batches/${batch.id}`} className="min-w-0 flex-1">
        <span className="block text-xs font-semibold tracking-[0.14em] uppercase text-white/80">{batch.label}</span>
        <span className="mt-1 block text-2xl font-semibold">{batch.name}</span>
        <span className="mt-1 block text-sm text-white/85">{people}</span>
      </Link>
      <span className="flex shrink-0 flex-col items-end gap-2">
        <Link href={`/admin/batches/${batch.id}`} className="inline-flex h-9 items-center rounded-full bg-white px-3 text-sm font-medium" style={{ color: look.from }}>Open</Link>
        <BatchRename batch={batch} tone="#ffffff" ink={look.from} />
        <DeleteBatch id={batch.id} name={batch.name} count={count} back={batch.learnerType === "student" ? "/admin/students" : "/admin/professionals"} light />
      </span>
    </article>
  );
}
