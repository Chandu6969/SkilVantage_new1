import { BrandFrame, Section, Tile, line, serif, teal } from "@/components/admin/brand-sheet";
import type { BatchMember, FeePayment } from "@/lib/types";

const rupees = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

function day(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}

const MODE: Record<FeePayment["kind"], string> = { cash: "Cash", bank: "Bank", upi: "UPI" };

/**
 * Batch payment statement: every recorded fee payment, per learner, so students can
 * check what has been received from them.
 */
export function PaymentStatement({
  back,
  batchName,
  audience,
  period,
  generated,
  members,
  payments,
}: {
  back: string;
  batchName: string;
  audience: string;
  period: string;
  generated: string;
  members: BatchMember[];
  payments: FeePayment[];
}) {
  const people = [...members].sort((a, b) => a.fullName.localeCompare(b.fullName));
  const rows = people.map((member) => {
    const own = payments.filter((p) => p.memberId === member.id).sort((a, b) => a.paidOn.localeCompare(b.paidOn) || a.createdAt.localeCompare(b.createdAt));
    return { member, own, total: own.reduce((sum, p) => sum + p.amount, 0), last: own.at(-1)?.paidOn || "" };
  });
  const total = rows.reduce((sum, row) => sum + row.total, 0);
  const paidPeople = rows.filter((row) => row.own.length).length;
  const count = rows.reduce((sum, row) => sum + row.own.length, 0);
  const th = "border px-2 py-1.5 text-[0.66rem] font-semibold text-white";
  const td = "border px-2 py-1 text-[0.74rem]";
  const head = (cols: [string, string, string][]) => (
    <thead style={{ display: "table-header-group" }}>
      <tr style={{ background: "#075e59" }}>
        {cols.map(([label, align]) => <th key={label} className={`${th} ${align}`} style={{ borderColor: "#0b6e67" }}>{label}</th>)}
      </tr>
    </thead>
  );

  return (
    <BrandFrame
      back={back}
      kicker="FEE PAYMENT STATEMENT"
      generated={generated}
      label={audience}
      title={batchName}
      subtitle={`${period} • ${people.length} ${audience.toLowerCase()} • ${count} payments recorded`}
      footer={`Skilvantage • ${batchName} • Fee payments received, as recorded on ${generated}`}
    >
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label="Total received" value={rupees(total)} tint="green" />
        <Tile label="Payments" value={String(count)} tint="teal" />
        <Tile label={`${audience} who paid`} value={`${paidPeople} / ${people.length}`} tint="navy" />
        <Tile label="Average per person" value={paidPeople ? rupees(Math.round(total / paidPeople)) : "—"} tint="teal" />
      </div>

      <Section title="Each student at a glance">
        <table className="mt-1 w-full table-fixed border-collapse" style={{ ...serif, borderColor: line }}>
          <colgroup>
            <col style={{ width: "6%" }} />
            <col style={{ width: "40%" }} />
            <col style={{ width: "14%" }} />
            <col style={{ width: "18%" }} />
            <col style={{ width: "22%" }} />
          </colgroup>
          {head([["#", "text-center", ""], [audience === "Students" ? "Student" : "Name", "text-left", ""], ["Payments", "text-center", ""], ["Total paid", "text-right", ""], ["Last paid on", "text-center", ""]])}
          <tbody>
            {rows.map((row, index) => (
              <tr key={row.member.id} className="break-inside-avoid" style={{ background: index % 2 ? "#f7fbfa" : "white" }}>
                <td className={`${td} text-center text-[#5d6f68]`} style={{ borderColor: line }}>{index + 1}</td>
                <td className={`${td} leading-tight font-semibold break-words`} style={{ borderColor: line, color: teal }}>{row.member.fullName}</td>
                <td className={`${td} text-center`} style={{ borderColor: line }}>{row.own.length}</td>
                <td className={`${td} text-right font-semibold tabular-nums`} style={{ borderColor: line, color: row.total ? "#166534" : "#b91c1c" }}>{row.total ? rupees(row.total) : "Nil"}</td>
                <td className={`${td} text-center`} style={{ borderColor: line }}>{row.last ? day(row.last) : "—"}</td>
              </tr>
            ))}
            <tr style={{ background: "#eaf6f4" }}>
              <td className={td} style={{ borderColor: line }} />
              <td className={`${td} font-bold`} style={{ borderColor: line }}>Total</td>
              <td className={`${td} text-center font-bold`} style={{ borderColor: line }}>{count}</td>
              <td className={`${td} text-right font-bold tabular-nums`} style={{ borderColor: line }}>{rupees(total)}</td>
              <td className={td} style={{ borderColor: line }} />
            </tr>
          </tbody>
        </table>
      </Section>

      <Section title="Payment details">
        <div className="mt-2 grid gap-3">
          {rows.map((row, index) => (
            <div key={row.member.id} className="break-inside-avoid overflow-hidden rounded-lg border" style={{ borderColor: line }}>
              <div className="flex items-baseline justify-between gap-3 px-3 py-1.5" style={{ background: "#eaf6f4", ...serif }}>
                <p className="text-[0.8rem] font-bold" style={{ color: teal }}>{index + 1}. {row.member.fullName}</p>
                <p className="text-[0.74rem] font-semibold tabular-nums">{row.own.length ? `${row.own.length} ${row.own.length === 1 ? "payment" : "payments"} · ${rupees(row.total)}` : "No payment recorded"}</p>
              </div>
              {row.own.length ? (
                <table className="w-full table-fixed border-collapse" style={serif}>
                  <colgroup>
                    <col style={{ width: "8%" }} />
                    <col style={{ width: "24%" }} />
                    <col style={{ width: "20%" }} />
                    <col style={{ width: "14%" }} />
                    <col style={{ width: "34%" }} />
                  </colgroup>
                  <thead>
                    <tr className="text-[0.62rem] text-[#4f6462] uppercase">
                      <th className="px-2 py-1 text-center font-semibold">S.No</th>
                      <th className="px-2 py-1 text-left font-semibold">Paid on</th>
                      <th className="px-2 py-1 text-right font-semibold">Amount</th>
                      <th className="px-2 py-1 text-center font-semibold">Mode</th>
                      <th className="px-2 py-1 text-left font-semibold">Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {row.own.map((p, i) => (
                      <tr key={p.id} className="border-t text-[0.74rem]" style={{ borderColor: line }}>
                        <td className="px-2 py-1 text-center text-[#5d6f68]">{i + 1}</td>
                        <td className="px-2 py-1">{day(p.paidOn)}</td>
                        <td className="px-2 py-1 text-right font-semibold tabular-nums">{rupees(p.amount)}</td>
                        <td className="px-2 py-1 text-center">{MODE[p.kind] || p.kind}</td>
                        <td className="px-2 py-1 break-words text-[#4f6462]">{p.note || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : null}
            </div>
          ))}
        </div>
      </Section>

      <p className="mt-5 text-[0.72rem] text-[#4f6462]" style={serif}>
        This statement lists every fee payment recorded by Skilvantage for this batch up to {generated}. If a payment you made is missing or any detail is wrong, please contact the office with your payment receipt so we can correct it.
      </p>
    </BrandFrame>
  );
}
