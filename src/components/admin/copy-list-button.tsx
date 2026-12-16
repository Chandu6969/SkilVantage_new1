"use client";

import { Copy } from "lucide-react";
import { useState } from "react";

/** Copies a ready-made list (e.g. for a WhatsApp group). */
export function CopyListButton({ text, label = "Copy list" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          window.setTimeout(() => setDone(false), 1500);
        } catch {
          /* clipboard blocked */
        }
      }}
      className="inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--desk-line)] bg-[var(--desk-card)] px-3 text-sm font-medium"
    >
      <Copy className="size-4" aria-hidden="true" /> {done ? "Copied" : label}
    </button>
  );
}
