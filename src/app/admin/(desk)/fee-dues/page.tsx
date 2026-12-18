import { MessageCircle, Phone, Printer, Wallet } from "lucide-react";
import Link from "next/link";
import { CopyListButton } from "@/components/admin/copy-list-button";
import { DeskHeader } from "@/components/admin/desk-header";
import { batchLook, callHref, displayPhone, initials, whatsAppHref } from "@/lib/batches";
import { todayIST } from "@/lib/dates";
import { FeePromiseControl } from "@/components/admin/fee-promise";
import { batchFeePayments, feeDues, promiseCalendarLink, promiseState, promisesToChase, reminderText } from "@/lib/fee-dues";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

function monthTitle(key: string) {
  const [year, month] = key.split("-").map(Number);
  return new Date(Date.UTC(year!, month! - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}
function shift(key: string, delta: number) {
  const [year, month] = key.split("-").map(Number);
  const value = new Date(Date.UTC(year!, month! - 1 + delta, 1));
  return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, "0")}`;
}
function day(iso: string) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!)).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}
const rupees = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

export default async function FeeDuesPage({ searchParams }: { searchParams: Promise<{ batch?: string; month?: string; view?: string }> }) {
  const params = await searchParams;
  const store = getStore();
  const batches = await store.listBatches();
  const batch = batches.find((item) => item.id === params.batch) || batches[0];
  const today = todayIST();
  const month = /^\d{4}-\d{2}$/.test(params.month || "") ? params.month! : today.slice(0, 7);
  const view = params.view === "never" ? "never" : "month";
  if (!batch) {
    return <p className="p-6 text-sm">No batches yet.</p>;
  }
  const [members, fees, cash, allPromises] = await Promise.all([store.listMembers(batch.id), store.listFees(), store.listCashEntries(), store.listFeePromises()]);
  const payments = batchFeePayments(batch.id, members, fees, cash);
  const ids = new Set(members.map((member) => member.id));
  const promises = allPromises.filter((promise) => ids.has(promise.memberId));
  const promiseOf = new Map(promises.map((promise) => [promise.memberId, promise]));
  const chase = promisesToChase(promises, payments, today);
  const memberOf = new Map(members.map((member) => [member.id, member]));
  const dues = feeDues(members, payments, month, view);
  const look = batchLook(batch);
  const noun = batch.learnerType === "student" ? "student" : "professional";
  const period = monthTitle(month);
  const link = (next: { batch?: string; month?: string; view?: string }) => {
    const query = new URLSearchParams({ batch: next.batch ?? batch.id, month: next.month ?? month, ...((next.view ?? view) === "never" ? { view: "never" } : {}) });
    return `/admin/fee-dues?${query.toString()}`;
  };
  const listText = [
    view === "never" ? `${batch.name} · never paid (${dues.unpaid.length})` : `${batch.name} · fee pending for ${period} (${dues.unpaid.length})`,
    ...dues.unpaid.map((row, index) => `${index + 1}. ${row.member.fullName}${row.member.phone ? ` · ${displayPhone(row.member.phone)}` : ""}`),
  ].join("\n");
  const tab = (active: boolean) => `rounded-lg px-3 py-1.5 text-sm font-medium ${active ? "bg-white text-[#14211c]" : "text-[var(--desk-muted)] hover:text-[var(--desk-text)]"}`;

  return (
    <div>
      <DeskHeader
        eyebrow={batch.label}
        tone={look}
        title={<><span className="text-white">Fee dues</span> · {batch.name}</>}
        subtitle={view === "never" ? `${noun === "student" ? "Students" : "Professionals"} with no payment recorded yet` : `${noun === "student" ? "Students" : "Professionals"} with no payment recorded in ${period}`}
      />

      <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
        <Link href={`/admin/batches/${batch.id}`} className="rounded-xl px-3 py-2 text-white" style={{ background: look.from }}>← {batch.name}</Link>
        <div className="flex flex-wrap gap-1 rounded-xl border border-[var(--desk-line)] bg-[var(--desk-card)] p-1">
          {batches.map((item) => (
            <Link key={item.id} href={link({ batch: item.id })} className={tab(item.id === batch.id)}>{item.name}</Link>
          ))}
        </div>
        <div className="flex gap-1 rounded-xl border border-[var(--desk-line)] bg-[var(--desk-card)] p-1">
          <Link href={link({ view: "month" })} className={tab(view === "month")}>This month</Link>
          <Link href={link({ view: "never" })} className={tab(view === "never")}>Never paid</Link>
        </div>
        {view === "month" ? (
          <div className="flex items-center gap-1 rounded-xl border border-[var(--desk-line)] bg-[var(--desk-card)] p-1">
            <Link href={link({ month: shift(month, -1) })} aria-label="Previous month" className="rounded-lg px-2 py-1.5 hover:bg-white/10">‹</Link>
            <span className="min-w-32 text-center font-medium">{period}</span>
            <Link href={link({ month: shift(month, 1) })} aria-label="Next month" className="rounded-lg px-2 py-1.5 hover:bg-white/10">›</Link>
          </div>
        ) : null}
        <div className="ml-auto flex flex-wrap gap-2">
          <Link href={`/admin/print?section=fees&batch=${batch.id}`} className="inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--desk-line)] bg-[var(--desk-card)] px-3 text-sm font-medium"><Printer className="size-4" aria-hidden="true" /> Payment statement</Link>
          {dues.unpaid.length ? <CopyListButton text={listText} /> : null}
        </div>
      </div>

      {chase.length ? (
        <section className="mt-4 rounded-2xl border border-rose-400/40 bg-rose-500/10 p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-rose-200">🔔 Follow up today ({chase.length})</h2>
          <ul className="mt-2 grid gap-1.5 text-sm">
            {chase.map(({ promise, state }) => {
              const member = memberOf.get(promise.memberId)!;
              const wa = whatsAppHref(member.phone, reminderText(member.fullName, period));
              return (
                <li key={promise.id} className="flex flex-wrap items-center gap-2">
                  <Link href={`/admin/people/${member.id}#payments`} className="font-semibold hover:underline">{member.fullName}</Link>
                  <span className="text-[var(--desk-muted)]">
                    {state === "today" ? "said they will pay today" : `said they would pay on ${day(promise.payOn)}`}
                    {promise.amount ? ` · ${rupees(promise.amount)}` : ""}
                    {promise.note ? ` · “${promise.note}”` : ""}
                  </span>
                  {wa ? <a href={wa} target="_blank" rel="noreferrer" className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#25d366] px-2.5 text-xs font-semibold text-[#063d1f]"><MessageCircle className="size-3.5" aria-hidden="true" /> Remind</a> : null}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <div className="mt-4 grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-[var(--desk-line)] bg-[var(--desk-card)] p-4">
          <p className="text-xs font-semibold tracking-[0.14em] text-[var(--desk-muted)] uppercase">Not paid</p>
          <p className="mt-1 text-3xl font-semibold text-rose-400 tabular-nums">{dues.unpaid.length}</p>
          <p className="text-xs text-[var(--desk-muted)]">of {members.length} {noun}s</p>
        </div>
        <div className="rounded-2xl border border-[var(--desk-line)] bg-[var(--desk-card)] p-4">
          <p className="text-xs font-semibold tracking-[0.14em] text-[var(--desk-muted)] uppercase">Paid</p>
          <p className="mt-1 text-3xl font-semibold text-emerald-400 tabular-nums">{dues.paid.length}</p>
          <p className="text-xs text-[var(--desk-muted)]">{view === "never" ? "paid at least once" : `paid in ${period}`}</p>
        </div>
        <div className="rounded-2xl border border-[var(--desk-line)] bg-[var(--desk-card)] p-4">
          <p className="text-xs font-semibold tracking-[0.14em] text-[var(--desk-muted)] uppercase">Collected</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums">{rupees(dues.collected)}</p>
          <p className="text-xs text-[var(--desk-muted)]">{view === "never" ? "all time" : period}</p>
        </div>
      </div>

      <section className="mt-4">
        <h2 className="mb-2 text-sm font-semibold">{view === "never" ? "Never paid" : `Not paid in ${period}`} ({dues.unpaid.length})</h2>
        {dues.unpaid.length === 0 ? (
          <p className="rounded-2xl border border-[var(--desk-line)] bg-[var(--desk-card)] px-4 py-8 text-center text-sm">Everyone has paid{view === "month" ? ` in ${period}` : ""}. 🎉</p>
        ) : (
          <ol className="grid gap-2">
            {dues.unpaid.map((row, index) => {
              const wa = whatsAppHref(row.member.phone, reminderText(row.member.fullName, view === "never" ? "the course" : period));
              const call = callHref(row.member.phone);
              return (
                <li key={row.member.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--desk-line)] bg-[var(--desk-card)] px-4 py-3">
                  <span className="w-6 text-sm text-[var(--desk-muted)] tabular-nums">{index + 1}.</span>
                  <span className="grid size-9 place-items-center rounded-full text-xs font-semibold text-white" style={{ background: look.from }}>{initials(row.member.fullName)}</span>
                  <div className="min-w-48 flex-1">
                    <Link href={`/admin/people/${row.member.id}`} className="font-semibold hover:underline">{row.member.fullName}</Link>
                    <p className="text-xs text-[var(--desk-muted)]">
                      {displayPhone(row.member.phone) || "No phone"} · {row.lastPaidOn ? `last paid ${day(row.lastPaidOn)} · ${rupees(row.totalPaid)} so far` : "no payment recorded yet"}
                    </p>
                  </div>
                  <div className="flex w-full flex-wrap gap-2 pl-9 sm:w-auto sm:pl-0">
                    {wa ? (
                      <a href={wa} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#25d366] px-3 text-xs font-semibold text-[#063d1f]"><MessageCircle className="size-3.5" aria-hidden="true" /> Remind</a>
                    ) : null}
                    {call ? (
                      <a href={call} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--desk-line)] px-3 text-xs font-medium"><Phone className="size-3.5" aria-hidden="true" /> Call</a>
                    ) : null}
                    <Link href={`/admin/people/${row.member.id}#payments`} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--desk-line)] px-3 text-xs font-medium"><Wallet className="size-3.5" aria-hidden="true" /> Add payment</Link>
                    {(() => {
                      const promise = promiseOf.get(row.member.id) || null;
                      return (
                        <FeePromiseControl
                          key={promise?.id || "none"}
                          memberId={row.member.id}
                          promise={promise}
                          state={promise ? promiseState(promise, payments, today) : null}
                          today={today}
                          calendarHref={promise ? promiseCalendarLink(promise, row.member.fullName, batch.name, displayPhone(row.member.phone)) : ""}
                        />
                      );
                    })()}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {dues.paid.length ? (
        <details className="mt-4 rounded-2xl border border-[var(--desk-line)] bg-[var(--desk-card)] px-4 py-3">
          <summary className="cursor-pointer text-sm font-semibold">{view === "never" ? "Paid at least once" : `Paid in ${period}`} ({dues.paid.length})</summary>
          <ul className="mt-3 grid gap-1.5 text-sm">
            {dues.paid.map((row) => (
              <li key={row.member.id} className="flex items-center justify-between gap-3">
                <Link href={`/admin/people/${row.member.id}`} className="hover:underline">{row.member.fullName}</Link>
                <span className="text-[var(--desk-muted)] tabular-nums">{view === "never" ? rupees(row.totalPaid) : `${rupees(row.monthPaid)}${row.monthCount > 1 ? ` · ${row.monthCount} payments` : ""}`}</span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      <p className="mt-4 text-xs text-[var(--desk-muted)]">“Not paid” means no payment is recorded for that month, from the student page or a Student / Professional Fee entry in Cash &amp; Bank. It doesn&apos;t know instalment plans or total course fees.</p>
    </div>
  );
}
