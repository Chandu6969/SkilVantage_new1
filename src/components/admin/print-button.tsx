"use client";

export function PrintButton({ label }: { label: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="h-10 rounded-xl bg-[#0b5f5a] px-4 text-sm font-medium text-white">
      {label}
    </button>
  );
}
