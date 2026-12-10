import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { PrintButton } from "@/components/admin/print-button";
import type { ReportDocument } from "@/lib/report-pdf";

// Shared look for printed Skilvantage sheets: the student profile and the attendance and assignment reports.
export const ink = "#12302d";
export const teal = "#0b5f5a";
export const gold = "#d4a24c";
export const line = "#d3e5e2";
export const serif: CSSProperties = { fontFamily: 'Georgia, "Times New Roman", serif' };

const tints = {
  teal: { bg: "#eaf6f4", top: "#1a9c90", value: teal },
  green: { bg: "#e9f6ee", top: "#2f9e5c", value: "#17663d" },
  navy: { bg: "#f1f4f8", top: "#24406b", value: "#24406b" },
} as const;

export type Tint = keyof typeof tints;

export function LogoBadge() {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a fixed brand mark that must also print
    <img src="/brand/skilvantage-logo.png" alt="Skilvantage logo" width={68} height={68} className="size-[68px] shrink-0 rounded-full bg-white shadow" />
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6 print:mt-4">
      <h2 className="flex break-after-avoid items-center gap-2.5 border-b pb-1.5 text-[0.95rem] font-bold tracking-[0.16em] uppercase" style={{ ...serif, color: teal, borderColor: "#7fbab4", breakAfter: "avoid" }}>
        <span className="h-4 w-1.5 rounded-sm" style={{ background: gold }} />
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function Tile({ label, value, tint }: { label: string; value: ReactNode; tint: Tint }) {
  const tone = tints[tint];
  return (
    <div className="break-inside-avoid overflow-hidden rounded-lg border" style={{ borderColor: line, background: tone.bg }}>
      <div className="h-1" style={{ background: tone.top }} />
      <div className="px-3 py-2.5">
        <p className="text-[0.62rem] font-semibold tracking-[0.14em] text-[#4f6462] uppercase">{label}</p>
        <div className="mt-1 text-2xl font-bold" style={{ ...serif, color: tone.value }}>{value}</div>
      </div>
    </div>
  );
}

export function Table({ head, rows, align, compact = false }: { head: string[]; rows: ReactNode[][]; align: ("left" | "right" | "center")[]; compact?: boolean }) {
  const cell = compact ? "px-1 py-1.5 text-[0.7rem]" : "px-3 py-2";
  return (
    <div className="overflow-x-auto print:overflow-visible">
      <table className={`w-full border-collapse ${compact ? "min-w-[980px] print:min-w-0" : "text-sm"}`} style={serif}>
        <thead>
          <tr style={{ background: "#075e59" }}>
            {head.map((text, index) => (
              <th
                key={`${text}-${index}`}
                className={`${compact ? "px-1 py-2 text-[0.6rem]" : "px-3 py-2.5 text-[0.68rem] tracking-[0.1em] print:px-2 print:tracking-[0.04em]"} font-bold whitespace-nowrap text-white uppercase`}
                style={{ textAlign: align[index] }}
              >
                {text}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex} className="break-inside-avoid" style={{ background: rowIndex % 2 ? "#f3f9f8" : "#ffffff" }}>
              {row.map((value, index) => (
                <td key={index} className={`border ${cell} ${index === 0 && !compact ? "font-bold whitespace-nowrap" : ""}`} style={{ borderColor: line, textAlign: align[index], color: ink }}>
                  {value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function BrandFrame({
  back,
  kicker,
  generated,
  label,
  title,
  subtitle,
  footer,
  wide = false,
  children,
}: {
  back: string;
  kicker: string;
  generated: string;
  label: string;
  title: string;
  subtitle?: string;
  footer: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`print-sheet print-letter mx-auto overflow-hidden rounded-3xl bg-white shadow-xl print:rounded-none print:shadow-none ${wide ? "print-wide max-w-6xl" : "max-w-4xl"}`} style={{ color: ink }}>
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-black/5 px-5 py-3">
        <Link href={back} className="text-sm text-[#3d4a57] hover:underline">Back</Link>
        <PrintButton label="Print / Save as PDF" />
      </div>
      <div className="px-6 py-6 sm:px-8 print:px-0 print:py-0">
        <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl px-5 py-4 text-white sm:flex-nowrap print:flex-nowrap print:px-4 print:py-3" style={{ background: "linear-gradient(110deg, #0a514d, #139488)" }}>
          <div className="flex min-w-0 items-center gap-4 print:gap-3">
            <LogoBadge />
            <div className="min-w-0" style={serif}>
              <p className="text-2xl font-bold tracking-[0.28em] print:text-xl print:tracking-[0.22em]">SKILVANTAGE</p>
              <p className="mt-1 text-[0.7rem] tracking-[0.3em] text-white/80 print:tracking-[0.22em]">LEARN • PRACTICE • GROW</p>
            </div>
          </div>
          <div className="min-w-0 text-right" style={serif}>
            <p className="text-lg leading-snug font-bold tracking-[0.18em] print:text-sm print:tracking-[0.12em]">{kicker}</p>
            <p className="mt-1 text-xs text-white/85">Generated {generated}</p>
          </div>
        </header>
        <div className="mt-2 h-1.5 rounded-full" style={{ background: `linear-gradient(90deg, ${gold}, #e9c27a, ${gold})` }} />

        <div className="mt-4 rounded-lg border border-l-4 px-4 py-3" style={{ borderColor: line, borderLeftColor: "#139488", background: "#e8f5f3" }}>
          <p className="text-[0.65rem] font-bold tracking-[0.18em] uppercase" style={{ color: teal }}>{label}</p>
          <h1 className="text-2xl font-bold" style={serif}>{title}</h1>
          {subtitle ? <p className="text-sm text-[#4f6462]" style={serif}>{subtitle}</p> : null}
        </div>

        {children}

        <footer className="mt-8 flex flex-wrap justify-between gap-2 border-t pt-3 text-xs text-[#5e7270]" style={{ ...serif, borderColor: "#7fbab4" }}>
          <span>{footer}</span>
          <span>Confidential — for internal use</span>
        </footer>
      </div>
    </div>
  );
}

const marks: Record<string, { color: string; bg: string }> = {
  p: { color: "#17663d", bg: "#e6f6ec" },
  present: { color: "#17663d", bg: "#e6f6ec" },
  "late submission": { color: "#5b21b6", bg: "#f1ebfe" },
  a: { color: "#b4232f", bg: "#fdecee" },
  absent: { color: "#b4232f", bg: "#fdecee" },
  l: { color: "#9a5b07", bg: "#fdf3e1" },
  leave: { color: "#9a5b07", bg: "#fdf3e1" },
  pending: { color: "#9a5b07", bg: "#fdf3e1" },
  lj: { color: "#6b2fa0", bg: "#f3ebfb" },
  "late join": { color: "#6b2fa0", bg: "#f3ebfb" },
  h: { color: "#1f5f8b", bg: "#e7f1f8" },
  holiday: { color: "#1f5f8b", bg: "#e7f1f8" },
  cc: { color: "#475569", bg: "#eceff3" },
  "class cancelled": { color: "#475569", bg: "#eceff3" },
  nc: { color: "#0f6b60", bg: "#e3f4f1" },
  "no class": { color: "#0f6b60", bg: "#e3f4f1" },
  submitted: { color: "#1f5f8b", bg: "#e7f1f8" },
};

function Mark({ value, compact }: { value: string; compact: boolean }) {
  const key = value.trim().toLowerCase();
  if (key === "—" || key === "-" || key === "wo" || key === "not marked") return <span className="text-[#9aaeab]">{value}</span>;
  const look = marks[key];
  if (!look) return <>{value}</>;
  return (
    <span className={`inline-flex items-center justify-center rounded-full font-semibold ${compact ? "min-w-5 px-1 text-[0.62rem]" : "px-2.5 py-0.5 text-xs"}`} style={{ color: look.color, background: look.bg }}>
      {value}
    </span>
  );
}

const tilePattern: Tint[] = ["teal", "green", "teal", "navy", "green"];

function sectionTitle(report: ReportDocument) {
  if (report.tableHeading) return report.tableHeading;
  const kind = report.kicker.toLowerCase();
  if (kind.includes("attendance")) return "Attendance register";
  if (kind.includes("assignment")) return "Assignment register";
  return "Details";
}

function ReportTable({ columns, rows, foot, empty }: { columns: string[]; rows: string[][]; foot?: string; empty: string }) {
  const compact = columns.length > 12;
  const numeric = (text: string) => /^s\.?no$/i.test(text);
  const align = columns.map((text, index) => (numeric(text) ? "center" : compact && index > 1 ? "center" : "left")) as ("left" | "center")[];
  if (rows.length === 0) {
    return <p className="rounded-lg border px-4 py-6 text-sm text-[#5e7270]" style={{ borderColor: line, ...serif }}>{empty}</p>;
  }
  return (
    <>
      <Table
        head={columns}
        align={align}
        compact={compact}
        rows={rows.map((row) => row.map((value, index) => {
          if (numeric(columns[index] || "")) return value;
          const lastColumn = index === row.length - 1;
          return lastColumn || (compact && index > 1) || marks[value.trim().toLowerCase()] ? <Mark key={index} value={value} compact={compact} /> : value;
        }))}
      />
      {foot ? <p className="pt-2 text-right text-sm font-bold" style={{ ...serif, color: teal }}>{foot}</p> : null}
    </>
  );
}

/** An attendance or assignment report in the Skilvantage sheet style. */
export function BrandReport({ report, back }: { report: ReportDocument; back: string }) {
  const count = Math.min(Math.max(report.stats.length, 1), 6);
  return (
    <BrandFrame
      back={back}
      kicker={report.kicker}
      generated={report.generated}
      label="Report for"
      title={report.title}
      subtitle={report.subtitle}
      footer={report.footer}
      wide={report.wide}
    >
      <Section title="Summary">
        <div className="grid gap-2.5" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>
          {report.stats.map((stat, index) => (
            <Tile key={stat.label} label={stat.label} value={stat.value} tint={tilePattern[index % tilePattern.length]!} />
          ))}
        </div>
      </Section>
      <Section title={sectionTitle(report)}>
        <ReportTable columns={report.columns} rows={report.rows} empty="Nothing recorded yet." />
      </Section>
      {(report.sections ?? []).map((section) => (
        <Section key={section.heading} title={section.heading}>
          <ReportTable columns={section.columns} rows={section.rows} foot={section.foot} empty="Nothing recorded yet." />
        </Section>
      ))}
    </BrandFrame>
  );
}
