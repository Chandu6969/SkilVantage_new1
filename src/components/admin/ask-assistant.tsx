"use client";

import { Copy, Eraser, Maximize2, Minimize2, Send, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { SUGGESTIONS, answerText, type Answer, type Cell } from "@/lib/assistant";

type Message = { id: number; question: string; answer?: Answer; error?: string };

function Spark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 1.5l2.2 6.3 6.3 2.2-6.3 2.2L12 18.5l-2.2-6.3L3.5 10l6.3-2.2z" />
      <path d="M19 15l.9 2.6 2.6.9-2.6.9L19 22l-.9-2.6-2.6-.9 2.6-.9z" opacity=".85" />
    </svg>
  );
}

const toneClass: Record<string, string> = {
  good: "text-emerald-300",
  bad: "text-rose-300",
  warn: "text-amber-300",
  info: "text-sky-300",
};
const pillClass: Record<string, string> = {
  good: "bg-emerald-400/15 text-emerald-300",
  bad: "bg-rose-400/15 text-rose-300",
  warn: "bg-amber-400/15 text-amber-300",
  info: "bg-sky-400/15 text-sky-300",
  muted: "bg-white/10 text-white/70",
};

function CellView({ cell, onOpen }: { cell: Cell; onOpen: () => void }) {
  if (typeof cell === "object" && "link" in cell) {
    return <Link href={cell.link} onClick={onOpen} className="font-medium text-white hover:underline">{cell.text}</Link>;
  }
  if (typeof cell === "object" && "pill" in cell) {
    return <span className={`rounded-full px-2 py-0.5 text-[0.7rem] font-semibold capitalize ${pillClass[cell.pill]}`}>{cell.text}</span>;
  }
  return <>{cell}</>;
}

function AnswerCard({ answer, onAsk, onOpen, big }: { answer: Answer; onAsk: (q: string) => void; onOpen: () => void; big: boolean }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(answerText(answer));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked: nothing to do */
    }
  };
  return (
    <div className="ask-in rounded-2xl rounded-tl-md border border-white/8 bg-[#1a2230] p-3.5 text-sm text-[#d5dced]">
      <p className="font-semibold text-white">{answer.title}</p>
      {answer.sub ? <p className="mt-0.5 text-xs text-[#9aa6bd]">{answer.sub}</p> : null}
      {answer.tiles?.length ? (
        <div className="mt-3 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.min(answer.tiles.length, 5)}, minmax(0, 1fr))` }}>
          {answer.tiles.map((tile) => (
            <div key={tile.label} className="min-w-0 rounded-xl bg-white/5 px-2.5 py-2">
              <p className="truncate text-[0.6rem] tracking-wide text-[#9aa6bd] uppercase">{tile.label}</p>
              <p className={`truncate font-semibold tabular-nums ${answer.tiles!.length > 3 ? "text-base" : "text-lg"} ${tile.tone ? toneClass[tile.tone] : "text-white"}`}>{tile.value}</p>
            </div>
          ))}
        </div>
      ) : null}
      {answer.tables?.map((table) => (
        <div key={table.title} className="mt-3">
          <p className="mb-1.5 text-xs font-semibold text-[#c5cde0]">{table.title}</p>
          {table.rows.length ? (
            <div className={`${big ? "max-h-[60vh]" : "max-h-72"} overflow-auto rounded-xl border border-white/8`}>
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-[#222b3b] text-[#9aa6bd]">
                  <tr>
                    <th className="px-2.5 py-2 font-medium">#</th>
                    {table.cols.map((col) => <th key={col} className="px-2.5 py-2 font-medium">{col}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((row, index) => (
                    <tr key={index} className="border-t border-white/5 hover:bg-white/3">
                      <td className="px-2.5 py-1.5 text-[#7f8aa3] tabular-nums">{index + 1}</td>
                      {row.map((cell, j) => <td key={j} className="px-2.5 py-1.5 tabular-nums"><CellView cell={cell} onOpen={onOpen} /></td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="rounded-xl bg-white/5 px-3 py-3 text-xs text-[#9aa6bd]">{table.empty || "Nothing found."}</p>
          )}
        </div>
      ))}
      {answer.notes?.map((note) => <p key={note} className="mt-2 text-xs text-[#9aa6bd]">{note}</p>)}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {answer.kind === "answer" ? (
          <button type="button" onClick={() => void copy()} className="inline-flex items-center gap-1 rounded-full bg-white/8 px-2.5 py-1 text-xs hover:bg-white/15">
            <Copy className="size-3" aria-hidden="true" /> {copied ? "Copied" : "Copy"}
          </button>
        ) : null}
        {answer.follow?.filter((f) => f !== "Open profile").map((follow) => (
          <button key={follow} type="button" onClick={() => onAsk(follow)} className="rounded-full border border-[#4f6dff]/40 px-2.5 py-1 text-xs text-[#b9c6ff] hover:bg-[#4f6dff]/15">{follow}</button>
        ))}
      </div>
    </div>
  );
}

/** Floating "Ask AI" button + chat panel for the admin desk. Ctrl/⌘+K opens it. */
export function AskAssistant() {
  const [open, setOpen] = useState(false);
  const [big, setBig] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const counter = useRef(0);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) window.setTimeout(() => field.current?.focus(), 120);
  }, [open]);

  useEffect(() => {
    body.current?.scrollTo({ top: body.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  async function ask(text: string) {
    const question = text.trim();
    if (!question || busy) return;
    const id = ++counter.current;
    setMessages((list) => [...list, { id, question }]);
    setInput("");
    setBusy(true);
    try {
      const response = await fetch("/api/v1/admin/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const data = (await response.json()) as { ok?: boolean; answer?: Answer; error?: string };
      setMessages((list) => list.map((m) => (m.id === id ? { ...m, answer: data.answer, error: data.ok ? undefined : data.error || "Something went wrong." } : m)));
    } catch {
      setMessages((list) => list.map((m) => (m.id === id ? { ...m, error: "Couldn't reach the server. Check your connection and try again." } : m)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="no-print">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open Skilvantage AI assistant"
        title="Ask Skilvantage AI (Ctrl+K)"
        className={`ask-fab fixed right-5 bottom-5 z-40 inline-flex items-center gap-2 rounded-full px-4 py-3 text-sm font-semibold text-white shadow-xl transition ${open ? "pointer-events-none scale-90 opacity-0" : "opacity-100"}`}
      >
        <Spark className="ask-spark size-4" />
        Ask AI
      </button>

      {open && big ? <div className="ask-in fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px]" onClick={() => setBig(false)} aria-hidden="true" /> : null}
      <section
        role="dialog"
        aria-label="Skilvantage AI assistant"
        aria-hidden={!open}
        className={`fixed z-50 flex flex-col ${big ? "inset-3 sm:inset-6" : "right-3 bottom-3 h-[min(42rem,calc(100vh-1.5rem))] w-[min(30rem,calc(100vw-1.5rem))]"} overflow-hidden rounded-3xl border border-white/10 bg-[#121722] text-white shadow-2xl transition duration-200 ${open ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"}`}
      >
        <header className="ask-head flex items-center gap-3 px-4 py-3" onDoubleClick={() => setBig((value) => !value)}>
          <span className="grid size-9 place-items-center rounded-xl bg-white/15"><Spark className="size-5 text-white" /></span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Skilvantage AI</p>
            <p className="text-xs text-white/75">Answers from your live dashboard data</p>
          </div>
          {messages.length ? (
            <button type="button" onClick={() => setMessages([])} aria-label="Clear conversation" title="Clear conversation" className="grid size-8 place-items-center rounded-lg hover:bg-white/15"><Eraser className="size-4" /></button>
          ) : null}
          <button
            type="button"
            onClick={() => setBig((value) => !value)}
            aria-label={big ? "Restore size" : "Maximise"}
            title={big ? "Restore size" : "Maximise"}
            className="grid size-8 place-items-center rounded-lg hover:bg-white/15"
          >
            {big ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
          </button>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close" title="Close (Esc)" className="grid size-8 place-items-center rounded-lg hover:bg-white/15"><X className="size-4" /></button>
        </header>

        <div ref={body} className={`flex-1 space-y-3 overflow-y-auto px-4 py-4 ${big ? "sm:px-[max(1rem,calc((100%-60rem)/2))]" : ""}`} aria-live="polite">
          {messages.length === 0 ? (
            <div className="ask-in rounded-2xl bg-[#1a2230] p-4">
              <p className="font-semibold">Hi! I&apos;m your Skilvantage assistant ✨</p>
              <p className="mt-1 text-sm text-[#c5cde0]">Ask about <b>attendance</b>, <b>assignments</b>, <b>fees</b> or any <b>student by name</b>. You can mention a batch (SASI, WISE…) or a day (today, yesterday, 5 Dec, Monday).</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {SUGGESTIONS.map((s) => (
                  <button key={s} type="button" onClick={() => void ask(s)} className="rounded-full border border-[#4f6dff]/40 px-2.5 py-1 text-xs text-[#b9c6ff] hover:bg-[#4f6dff]/15">{s}</button>
                ))}
              </div>
            </div>
          ) : null}
          {messages.map((message) => (
            <div key={message.id} className="space-y-2">
              <div className="flex justify-end"><p className="max-w-[85%] rounded-2xl rounded-br-md bg-[#4f6dff] px-3.5 py-2 text-sm">{message.question}</p></div>
              {message.answer ? <AnswerCard answer={message.answer} big={big} onAsk={(q) => void ask(q)} onOpen={() => setOpen(false)} /> : null}
              {message.error ? <p className="rounded-2xl bg-rose-500/15 px-3.5 py-2 text-sm text-rose-200">{message.error}</p> : null}
              {!message.answer && !message.error ? (
                <div className="flex w-fit gap-1 rounded-2xl bg-[#1a2230] px-3.5 py-3" aria-label="Thinking">
                  {[0, 1, 2].map((i) => <i key={i} className="ask-dot size-1.5 rounded-full bg-[#9aa6bd]" style={{ animationDelay: `${i * 150}ms` }} />)}
                </div>
              ) : null}
            </div>
          ))}
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            void ask(input);
          }}
          className={`flex items-center gap-2 border-t border-white/8 p-3 ${big ? "sm:px-[max(0.75rem,calc((100%-60rem)/2))]" : ""}`}
        >
          <input
            ref={field}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Ask about attendance, assignments, fees…"
            aria-label="Your question"
            maxLength={300}
            className="h-11 min-w-0 flex-1 rounded-xl bg-[#1f2736] px-3.5 text-sm text-white outline-none placeholder:text-[#7f8aa3] focus:ring-2 focus:ring-[#4f6dff]/60"
          />
          <button type="submit" disabled={busy || !input.trim()} aria-label="Send" className="ask-send grid size-11 place-items-center rounded-xl text-white disabled:opacity-40"><Send className="size-4" /></button>
        </form>
      </section>
    </div>
  );
}
