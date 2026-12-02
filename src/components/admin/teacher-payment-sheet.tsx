import Link from "next/link";
import { PrintButton } from "@/components/admin/print-button";

export interface TeacherSheetClass {
  date: string;
  course: string;
  session: string;
  rate: number;
}

export interface TeacherSheet {
  id: string;
  name: string;
  phone: string;
  email: string;
  subject: string;
  joined: string;
  active: boolean;
  rateLabel: string;
  gross: number;
  deduction: number;
  classes: TeacherSheetClass[];
}

function money(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
}

function day(iso: string) {
  const [year, month, date] = iso.slice(0, 10).split("-").map(Number);
  if (!year || !month || !date) return iso || "—";
  return new Date(Date.UTC(year, month - 1, date)).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}

// Same look as the teacher record printed from the Skilvantage portal.
const css = `
.tps{font-family:"Times New Roman",Times,serif;color:#172029;font-size:11px}
.tps .sheet{max-width:190mm;margin:0 auto}
.tps .sheet+.sheet{margin-top:28px}
.tps .head{border:1px solid #cfe1e1;border-radius:12px;background:linear-gradient(135deg,#075e5d 0%,#0f807c 65%,#24b8b3 100%);color:#fff;padding:15px 18px 14px;position:relative;overflow:hidden}
.tps .head:after{content:"";position:absolute;width:150px;height:150px;border-radius:50%;right:-55px;top:-75px;border:1px solid rgba(255,255,255,.25);box-shadow:0 0 0 24px rgba(255,255,255,.06)}
.tps .brand{text-align:center;font-size:9px;font-weight:800;letter-spacing:.18em;color:#dff8f2;margin-bottom:4px}
.tps h1{text-align:center;font-size:22px;line-height:1.1;font-weight:800;margin:0;color:#fff}
.tps .sub{text-align:center;font-size:10.5px;margin:5px 0 0;color:#e9fbfa}
.tps .date{position:absolute;right:15px;top:12px;font-size:9.5px;font-weight:700;color:#eefafa;z-index:2}
.tps .strip{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;margin-top:9px}
.tps .box{border:1px solid #d7e7e6;border-radius:9px;background:#f8fcfc;padding:7px 8px}
.tps .box span{display:block}
.tps .lbl{font-size:7.5px;text-transform:uppercase;letter-spacing:.07em;color:#6b747b;font-weight:800}
.tps .val{font-size:14px;color:#075e5d;font-weight:800;margin-top:2px}
.tps section{margin-top:11px;border:1px solid #dfe7e7;border-radius:10px;overflow:hidden}
.tps .title{background:#f0f8f8;color:#075e5d;font-size:12px;font-weight:800;padding:8px 10px;border-bottom:1px solid #d8e8e7}
.tps table{width:100%;border-collapse:collapse;table-layout:fixed}
.tps th,.tps td{border:1px solid #d5dfdf;padding:6px 7px;vertical-align:middle;text-align:left}
.tps th{background:#075e5d;color:#fff;font-size:9px;font-weight:800}
.tps td{font-size:9.5px;background:#fff}
.tps tr:nth-child(even) td{background:#f8fbfb}
.tps .small th,.tps .small td{font-size:9px;padding:5px 6px}
.tps .wrap{overflow-wrap:anywhere;word-break:break-word}
.tps .c{text-align:center}
.tps .pill{display:inline-block;padding:3px 6px;border-radius:999px;font-size:8px;font-weight:800;line-height:1;text-transform:uppercase;letter-spacing:.03em}
.tps .on{background:#e6f7f1;color:#075e5d;border:1px solid #bfe6dc}
.tps .off{background:#f7e9e9;color:#8b4448;border:1px solid #e5cccc}
.tps .empty{text-align:center;color:#6b747b;padding:14px;background:#fbfcfc!important}
.tps .ded{color:#8b4448}
.tps .total{display:flex;justify-content:flex-end;gap:18px;align-items:center;font-size:10.5px;line-height:1.35;font-weight:800;color:#075e5d;padding:8px 9px;border-top:1px solid #d8e8e7;white-space:nowrap}
.tps .total .g{color:#5c6b70}.tps .total .d{color:#8b4448}
.tps .sign{margin-top:16px;display:grid;grid-template-columns:1fr 180px 1fr;gap:14px;align-items:end}
.tps .hr{padding-bottom:6px;display:flex;flex-direction:column;align-items:flex-start}
.tps .hr img{width:32mm;max-width:100%;height:auto;display:block;margin:0 0 2mm}
.tps .hr b{font-size:10px;color:#075e5d}
.tps .hr small{font-size:8.5px;color:#6b747b;margin-top:2px}
.tps .stamp{display:flex;justify-content:center;align-items:flex-end;min-height:96px;text-align:center}
.tps .stamp img{display:block;width:165px;height:auto;transform:rotate(-5deg);opacity:.84;mix-blend-mode:multiply}
.tps .note{font-size:7.5px;color:#7b858a;margin-top:-2px}
.tps .ok{font-size:8.5px;font-weight:800;color:#075e5d;margin-top:4px;white-space:nowrap}
.tps .issued{text-align:right;padding-bottom:8px;font-size:9px;color:#6b747b;font-weight:700}
.tps .issued strong{color:#172029}
.tps .foot{margin-top:8px;text-align:center;font-size:7.5px;color:#8a9498}
.tps thead{display:table-header-group}
.tps tr,.tps section,.tps .strip,.tps .sign{break-inside:avoid}
.tps *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
@media print{.tps .sheet+.sheet{margin-top:0;break-before:page}}
`;

export function TeacherPaymentSheets({
  sheets,
  period,
  issued,
  back,
  prev,
  next,
}: {
  sheets: TeacherSheet[];
  period: string;
  issued: string;
  back: string;
  prev?: string;
  next?: string;
}) {
  return (
    <div className="print-sheet print-letter mx-auto max-w-4xl overflow-hidden rounded-3xl bg-white shadow-xl print:rounded-none print:shadow-none">
      <style>{css}</style>
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-black/5 px-5 py-3 text-[#172029]">
        <Link href={back} className="text-sm text-[#3d4a57] hover:underline">Back</Link>
        <div className="flex items-center gap-2 text-sm">
          {prev ? <Link href={prev} aria-label="Previous month" className="rounded-lg px-2 py-1 hover:bg-black/5">‹</Link> : null}
          <span className="font-medium">{period}</span>
          {next ? <Link href={next} aria-label="Next month" className="rounded-lg px-2 py-1 hover:bg-black/5">›</Link> : null}
        </div>
        <PrintButton label="Print / Save as PDF" />
      </div>
      <div className="tps px-6 py-6 print:p-0">
        {sheets.length === 0 ? <p className="py-10 text-center text-sm text-[#6b747b]">No teachers on file.</p> : null}
        {sheets.map((teacher) => {
          const net = Math.max(0, teacher.gross - teacher.deduction);
          return (
            <div key={teacher.id} className="sheet">
              <header className="head">
                <div className="date">Date: {issued}</div>
                <div className="brand">SKILVANTAGE • TEACHER MANAGEMENT</div>
                <h1>Skilvantage - Teacher Record</h1>
                <p className="sub">{teacher.name} • {period}</p>
              </header>

              <div className="strip">
                <div className="box"><span className="lbl">Month Classes</span><span className="val">{teacher.classes.length}</span></div>
                <div className="box"><span className="lbl">Amount / Class</span><span className="val">{teacher.rateLabel}</span></div>
                <div className="box"><span className="lbl">Gross Payment</span><span className="val">{money(teacher.gross)}</span></div>
                <div className="box"><span className="lbl">Net Payable</span><span className="val">{money(net)}</span></div>
              </div>

              <section>
                <div className="title">Teacher Details</div>
                <table>
                  <colgroup><col style={{ width: "16%" }} /><col style={{ width: "16%" }} /><col style={{ width: "20%" }} /><col style={{ width: "17%" }} /><col style={{ width: "15%" }} /><col style={{ width: "16%" }} /></colgroup>
                  <thead><tr><th>Teacher Name</th><th>Phone</th><th>Email</th><th>Subject / Course</th><th>Joining Date</th><th>Status</th></tr></thead>
                  <tbody>
                    <tr>
                      <td><strong>{teacher.name}</strong></td>
                      <td>{teacher.phone || "—"}</td>
                      <td className="wrap">{teacher.email || "No Email"}</td>
                      <td>{teacher.subject || "—"}</td>
                      <td>{teacher.joined ? day(teacher.joined) : "—"}</td>
                      <td><span className={`pill ${teacher.active ? "on" : "off"}`}>{teacher.active ? "Active" : "Inactive"}</span></td>
                    </tr>
                  </tbody>
                </table>
              </section>

              <section>
                <div className="title">Teacher Payment Summary • {period}</div>
                <table className="small">
                  <colgroup><col style={{ width: "27%" }} /><col style={{ width: "13%" }} /><col style={{ width: "14%" }} /><col style={{ width: "15%" }} /><col style={{ width: "14%" }} /><col style={{ width: "17%" }} /></colgroup>
                  <thead><tr><th>Teacher</th><th>Classes</th><th>Amount / Class</th><th>Gross</th><th>Deduction</th><th>Net Payable</th></tr></thead>
                  <tbody>
                    <tr>
                      <td><strong>{teacher.name}</strong></td>
                      <td className="c">{teacher.classes.length}</td>
                      <td className="c">{teacher.rateLabel}</td>
                      <td className="c"><strong>{money(teacher.gross)}</strong></td>
                      <td className="c ded">{money(teacher.deduction)}</td>
                      <td className="c"><strong>{money(net)}</strong></td>
                    </tr>
                  </tbody>
                </table>
                <div className="total">
                  <span className="g">Gross: {money(teacher.gross)}</span>
                  <span className="d">Deduction: {money(teacher.deduction)}</span>
                  <span>Net: {money(net)}</span>
                </div>
              </section>

              <section>
                <div className="title">Class Record • {period}</div>
                <table className="small">
                  <colgroup><col style={{ width: "16%" }} /><col style={{ width: "27%" }} /><col style={{ width: "22%" }} /><col style={{ width: "17%" }} /><col style={{ width: "18%" }} /></colgroup>
                  <thead><tr><th>Date</th><th>Course / Subject</th><th>Class / Session</th><th>Amount / Class</th><th>Status</th></tr></thead>
                  <tbody>
                    {teacher.classes.map((row, index) => (
                      <tr key={`${row.date}-${index}`}>
                        <td>{day(row.date)}</td>
                        <td>{row.course || "—"}</td>
                        <td>{row.session || "—"}</td>
                        <td className="c">{row.rate ? money(row.rate) : "—"}</td>
                        <td className="c"><span className="pill on">Taken</span></td>
                      </tr>
                    ))}
                    {teacher.classes.length === 0 ? <tr><td colSpan={5} className="empty">No classes taken for this month.</td></tr> : null}
                  </tbody>
                </table>
              </section>

              <div className="sign">
                <div className="hr">
                  <img src="/brand/hr-signature.png" alt="HR signature, Shalem Raj" />
                  <b>HR</b>
                  <small>Skilvantage</small>
                </div>
                <div className="stamp">
                  <div>
                    <img src="/brand/skilvantage-stamp.png" alt="PAID official stamp" />
                    <div className="note">Official stamp</div>
                    <div className="ok">Approved by Chandrashekhar</div>
                  </div>
                </div>
                <div className="issued"><strong>Issued:</strong><br />{issued}<br /><span style={{ fontWeight: 500 }}>Payment period: {period}</span></div>
              </div>
              <div className="foot">Skilvantage • Teacher Management Record • Printed document</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
