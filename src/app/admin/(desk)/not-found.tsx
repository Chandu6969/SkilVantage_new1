import Link from "next/link";

export default function DeskNotFound() {
  return (
    <div className="mx-auto max-w-lg py-16">
      <p className="text-sm font-semibold tracking-[0.14em] text-[#0f766e] uppercase">Desk</p>
      <h1 className="mt-2 text-3xl font-semibold">That desk page is not here.</h1>
      <p className="mt-3 text-sm text-[var(--desk-muted)]">The link may be old. Teachers, batches, and registrations are still on this desk.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/admin/teacher" className="inline-flex h-10 items-center rounded-full bg-[#0f766e] px-4 text-sm font-medium text-white">Teachers</Link>
        <Link href="/admin" className="inline-flex h-10 items-center rounded-full border border-[var(--desk-line)] px-4 text-sm font-medium">Desk home</Link>
      </div>
    </div>
  );
}
