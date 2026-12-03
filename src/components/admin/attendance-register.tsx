import Link from "next/link";
import { LogoBadge, serif } from "@/components/admin/brand-sheet";
import { PrintButton } from "@/components/admin/print-button";

export type RegisterCode = "P" | "A" | "L" | "LJ" | "H" | "CC" | "NC" | "–";

export type RegisterStudent = {
  name: string;
  sub: string;
  monthPct: number;
  trainingPct: number;
  counts: { P: number; A: number; L: number; LJ: number; H: number; CC: number; NC: number };
  cells: { day: number; code: RegisterCode }[];
};

const cellLook: Record<RegisterCode, { bg: string; ink: string }> = {
  P: { bg: "#e5f2ea", ink: "#0b7a3b" },
  A: { bg: "#f7e2e5", ink: "#c62828" },
  L: { bg: "#f8edcc", ink: "#8a5a00" },
  LJ: { bg: "#efe6fa", ink: "#6b2fa0" },
  H: { bg: "#e6e7ea", ink: "#3f4652" },
  CC: { bg: "#eceff3", ink: "#475569" },
  NC: { bg: "#e3f4f1", ink: "#0f6b60" },
  "–": { bg: "#ffffff", ink: "#7a8591" },
};

/** The monthly attendance register, laid out like the Skilvantage portal's printed register: one card per learner on portrait A4. */
export function AttendanceRegister({
  who,
  monthLabel,
  generated,
  specialDays,
  students,
  back,
}: {
  who: string;
  monthLabel: string;
  generated: string;
  specialDays: string[];
  students: RegisterStudent[];
  back: string;
}) {
  return (
    <div className="print-sheet print-letter print-register mx-auto max-w-4xl overflow-hidden rounded-3xl bg-white text-[#14211c] shadow-xl print:max-w-none print:rounded-none print:shadow-none">
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-black/5 px-5 py-3">
        <Link href={back} className="text-sm text-[#3d4a57] hover:underline">Back</Link>
        <PrintButton label="Print / Save as PDF" />
      </div>
      <div className="px-6 py-5 sm:px-8 print:p-0">
        <header className="flex items-center justify-between gap-4 rounded-xl px-4 py-3 text-white" style={{ background: "linear-gradient(110deg, #0a514d, #139488)" }}>
          <div className="flex items-center gap-3">
            <span className="origin-left scale-[0.8]"><LogoBadge /></span>
            <div style={serif}>
              <p className="text-lg font-bold tracking-[0.24em]">SKILVANTAGE</p>
              <p className="text-[0.62rem] tracking-[0.28em] text-white/80">LEARN • PRACTICE • GROW</p>
            </div>
          </div>
          <div className="text-right" style={serif}>
            <p className="text-sm font-bold tracking-[0.16em]">ATTENDANCE REGISTER</p>
            <p className="mt-0.5 text-[0.7rem] text-white/85">{monthLabel} • {who} • {students.length} {students.length === 1 ? "Student" : "Students"}</p>
            <p className="text-[0.62rem] text-white/70">Generated {generated}</p>
          </div>
        </header>
        <div className="mt-1.5 h-1 rounded-full" style={{ background: "linear-gradient(90deg, #d4a24c, #e9c27a, #d4a24c)" }} />

        <p className="mt-3 border border-[#bcc7c5] px-2.5 py-1.5 text-[0.7rem] leading-relaxed text-[#26323a]" style={serif}>
          <b>Special days:</b> {specialDays.length ? specialDays.join(" | ") : "None listed for this month"}
        </p>

        <div className="mt-3 grid gap-2.5">
          {students.map((student, index) => (
            <section key={`${student.name}-${index}`} className="break-inside-avoid border border-[#9cc9c3] bg-white px-2.5 py-2" style={serif}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 border-b border-[#c7d6d3] pb-1">
                <h2 className="text-[0.86rem] font-bold text-[#172554]">{index + 1}. {student.name}</h2>
                <p className="text-[0.8rem] font-bold text-[#172554]">
                  Month {student.monthPct}% • Training {student.trainingPct}% • P {student.counts.P} • A {student.counts.A} • L {student.counts.L}
                  {student.counts.LJ ? ` • LJ ${student.counts.LJ}` : ""} • H {student.counts.H}
                  {student.counts.CC ? ` • CC ${student.counts.CC}` : ""}
                  {student.counts.NC ? ` • NC ${student.counts.NC}` : ""}
                </p>
              </div>
              {student.sub ? <p className="mt-1 text-[0.7rem] font-bold text-[#0b7a72]">{student.sub}</p> : null}
              <div className="mt-1.5 grid gap-px" style={{ gridTemplateColumns: "repeat(31, minmax(0, 1fr))" }}>
                {student.cells.map((cell) => {
                  const look = cellLook[cell.code];
                  return (
                    <div key={cell.day} className="border border-[#cfd6d8] py-[0.15rem] text-center leading-tight" style={{ background: look.bg, color: look.ink }}>
                      <div className="text-[0.55rem] font-bold">{cell.day}</div>
                      <div className="text-[0.55rem] font-bold">{cell.code}</div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
          {students.length === 0 ? <p className="border border-[#bcc7c5] px-3 py-6 text-center text-sm text-[#5e7270]">No learners in this register.</p> : null}
        </div>

        <footer className="mt-3 text-center text-[0.68rem] text-[#55606b]" style={serif}>
          P = Present • A = Absent • L = Leave • LJ = Late join • H = Holiday or Sunday • CC = Class cancelled • NC = No class • Attendance % counts P and LJ out of P, LJ, A and L • Skilvantage
        </footer>
      </div>
    </div>
  );
}
