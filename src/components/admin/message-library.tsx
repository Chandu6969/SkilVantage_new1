"use client";

import { Pencil, Plus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { MESSAGE_TEMPLATES, type MessageTemplate } from "@/lib/batches";

function newId() {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return `msg-${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}

export function MessageLibrary({
  active,
  onApply,
  tone = "#14967c",
  accent = "#d6ff4a",
}: {
  active: string;
  onApply: (template: MessageTemplate) => void;
  tone?: string;
  accent?: string;
}) {
  const [templates, setTemplates] = useState<MessageTemplate[]>(MESSAGE_TEMPLATES);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState({ label: "", text: "" });
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/v1/admin/messages")
      .then(async (response) => {
        const data = (await response.json()) as { ok?: boolean; templates?: MessageTemplate[] };
        if (!cancelled && response.ok && data.ok && data.templates) setTemplates(data.templates);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  function startEdit(item: MessageTemplate) {
    setEditing(item.id);
    setForm({ label: item.label, text: item.text });
    setError("");
  }

  function startNew() {
    setEditing("new");
    setForm({ label: "", text: "Hi {name}, " });
    setError("");
  }

  async function persist(next: MessageTemplate[]) {
    setPending(true);
    setError("");
    const response = await fetch("/api/v1/admin/messages", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    });
    const data = (await response.json()) as { ok?: boolean; error?: string; fields?: Record<string, string>; templates?: MessageTemplate[] };
    setPending(false);
    if (!response.ok || !data.ok || !data.templates) {
      setError(data.fields ? Object.values(data.fields)[0] || data.error || "The message could not be saved." : data.error || "The message could not be saved.");
      return false;
    }
    setTemplates(data.templates);
    setEditing(null);
    return true;
  }

  async function saveEdit(event: React.FormEvent) {
    event.preventDefault();
    const label = form.label.trim();
    const text = form.text.trim();
    if (!label || !text) {
      setError("Enter a name and the message.");
      return;
    }
    if (editing === "new") {
      const created = { id: newId(), label, text };
      const saved = await persist([...templates, created]);
      if (saved) onApply(created);
      return;
    }
    const next = templates.map((item) => (item.id === editing ? { ...item, label, text } : item));
    const saved = await persist(next);
    if (saved && editing === active) onApply({ id: editing, label, text });
  }

  async function remove(item: MessageTemplate) {
    const sure = window.confirm(`Delete “${item.label}”?`);
    if (!sure) return;
    await persist(templates.filter((row) => row.id !== item.id));
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">
      {templates.length === 0 ? <p className="w-full text-sm text-[var(--desk-muted)]">No messages yet. Add the first one.</p> : null}
      {templates.map((item) => editing === item.id ? (
        <form key={item.id} onSubmit={(event) => void saveEdit(event)} className="grid w-full gap-2 rounded-2xl border border-[var(--desk-line)] bg-[var(--desk-card-2)] p-3">
          <input value={form.label} onChange={(event) => setForm({ ...form, label: event.target.value })} placeholder="Message name" maxLength={40} className="h-10 rounded-xl border border-[var(--desk-line)] bg-transparent px-3 text-sm" />
          <textarea value={form.text} onChange={(event) => setForm({ ...form, text: event.target.value })} placeholder="Hi {name}, …" maxLength={500} className="min-h-20 rounded-xl border border-[var(--desk-line)] bg-transparent px-3 py-2 text-sm" />
          <span className="flex gap-2">
            <button type="submit" disabled={pending} className="h-9 rounded-xl px-3 text-sm text-white disabled:opacity-60" style={{ background: tone }}>{pending ? "Saving…" : "Save"}</button>
            <button type="button" onClick={() => setEditing(null)} className="h-9 rounded-xl border border-[var(--desk-line)] px-3 text-sm">Cancel</button>
          </span>
        </form>
      ) : (
        <div key={item.id} className={`inline-flex max-w-full items-center rounded-full border ${active === item.id ? "text-white" : "border-[var(--desk-line)] bg-[var(--desk-card-2)] text-[var(--desk-text)]"}`} style={active === item.id ? { background: tone, borderColor: tone } : undefined}>
          <button type="button" onClick={() => onApply(item)} className="min-w-0 truncate py-1 pr-1 pl-3 text-left text-xs font-medium">
            {item.label}
          </button>
          <button type="button" onClick={() => startEdit(item)} aria-label={`Edit ${item.label}`} className="grid size-6 place-items-center rounded-full opacity-70 hover:bg-black/10 hover:opacity-100">
            <Pencil className="size-3" />
          </button>
          <button type="button" onClick={() => void remove(item)} aria-label={`Delete ${item.label}`} className="mr-0.5 grid size-6 place-items-center rounded-full opacity-70 hover:bg-black/10 hover:opacity-100">
            <X className="size-3" />
          </button>
        </div>
      ))}
      {editing === "new" ? (
        <form onSubmit={(event) => void saveEdit(event)} className="grid w-full gap-2 rounded-2xl border border-[var(--desk-line)] bg-[var(--desk-card-2)] p-3">
          <input value={form.label} onChange={(event) => setForm({ ...form, label: event.target.value })} placeholder="Message name" maxLength={40} className="h-10 rounded-xl border border-[var(--desk-line)] bg-transparent px-3 text-sm" />
          <textarea value={form.text} onChange={(event) => setForm({ ...form, text: event.target.value })} placeholder="Hi {name}, …" maxLength={500} className="min-h-20 rounded-xl border border-[var(--desk-line)] bg-transparent px-3 py-2 text-sm" />
          <span className="flex gap-2">
            <button type="submit" disabled={pending} className="h-9 rounded-xl px-3 text-sm text-white disabled:opacity-60" style={{ background: tone }}>{pending ? "Saving…" : "Save"}</button>
            <button type="button" onClick={() => setEditing(null)} className="h-9 rounded-xl border border-[var(--desk-line)] px-3 text-sm">Cancel</button>
          </span>
        </form>
      ) : (
        <button type="button" onClick={startNew} className="inline-flex items-center gap-1 rounded-full border border-dashed border-[var(--desk-line)] px-3 py-1 text-xs font-medium" style={{ color: accent }}>
          <Plus className="size-3" /> New
        </button>
      )}
      {error ? <p className="w-full text-sm text-red-300" role="alert">{error}</p> : null}
    </div>
  );
}
