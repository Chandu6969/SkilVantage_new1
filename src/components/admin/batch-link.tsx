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
      className="relative flex items-center gap-3 rounded-2xl px-4 py-4"
      style={{
        color: "white",
        background: `linear-gradient(115deg, ${look.from}, ${look.to})`,
        boxShadow: `0 14px 32px color-mix(in srgb, ${look.from} 40%, transparent)`,
      }}
    >
      <Link href={`/admin/batches/${batch.id}`} className="min-w-0 flex-1 pr-24">
        <span className="block text-xs font-semibold tracking-[0.14em] uppercase text-white/80">{batch.label}</span>
        <span className="mt-1 block text-2xl font-semibold">{batch.name}</span>
        <span className="mt-1 block text-sm text-white/85">{people}</span>
      </Link>
      <span className="absolute top-3 right-3 flex gap-1.5">
        <BatchRename batch={batch} tone="#ffffff" ink={look.from} icon />
        <DeleteBatch id={batch.id} name={batch.name} count={count} back={batch.learnerType === "student" ? "/admin/students" : "/admin/professionals"} light icon />
      </span>
    </article>
  );
}
