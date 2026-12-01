export default function DeskLoading() {
  return (
    <div className="grid gap-4" role="status" aria-live="polite">
      <div className="h-28 animate-pulse rounded-3xl bg-[var(--desk-muted)]/15" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-24 animate-pulse rounded-2xl bg-[var(--desk-muted)]/10" />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-3xl bg-[var(--desk-muted)]/10" />
      <span className="sr-only">Loading</span>
    </div>
  );
}
