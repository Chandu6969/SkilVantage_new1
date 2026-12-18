import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Letterhead } from "@/components/admin/letterhead";
import { TeacherPaymentSheets, type TeacherSheet } from "@/components/admin/teacher-payment-sheet";
import { StudentProfileSheet } from "@/components/admin/student-profile";
import { AttendanceRegister, type RegisterCode, type RegisterStudent } from "@/components/admin/attendance-register";
import { HOLIDAY_NAMES } from "@/lib/holiday-names";
import { isOffDay } from "@/lib/class-days";
import { reportFileTitle } from "@/lib/report-names";
import { AssignmentMatrix } from "@/components/admin/assignment-matrix";
import { PaymentStatement } from "@/components/admin/payment-statement";
import { batchFeePayments } from "@/lib/fee-dues";
import { buildStudentProfile } from "@/lib/student-profile";
import { displayPhone } from "@/lib/batches";
import { classPay } from "@/lib/faculty";
import { programName } from "@/lib/palette";
import type { ReportDocument, ReportTone } from "@/lib/report-pdf";
import { settleCash } from "@/lib/cash-book";
import { getStore } from "@/lib/store";
import type { ClassDayStatus, LearnerType, TrainingBatch } from "@/lib/types";

export const dynamic = "force-dynamic";

function rupees(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
}

function dayStamp(iso: string) {
  const [year, month, date] = iso.split("-").map(Number);
  if (!year || !month || !date) return iso;
  const value = new Date(Date.UTC(year, month - 1, date));
  const long = value.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const weekday = value.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
  return `${long} • ${weekday}`;
}

function generatedStamp() {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date());
}


function toneOf(learnerType: LearnerType): ReportTone {
  return learnerType === "professional" ? "professional" : "student";
}

function statusLabel(status: ClassDayStatus | undefined) {
  if (status === "present") return "Present";
  if (status === "absent") return "Absent";
  if (status === "leave") return "Leave";
  if (status === "late") return "Late join";
  if (status === "holiday") return "Holiday";
  if (status === "cancelled") return "Class cancelled";
  if (status === "noclass") return "No class";
  return "Not marked";
}

function longDay(iso: string) {
  const [year, month, date] = iso.split("-").map(Number);
  if (!year || !month || !date) return iso;
  return new Date(Date.UTC(year, month - 1, date)).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

function monthTitle(key: string) {
  const [year, month] = key.split("-").map(Number);
  if (!year || !month) return key;
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

function issueDate(month: string, today: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const last = new Date(Date.UTC(year, monthNumber, 0)).toISOString().slice(0, 10);
  return today.startsWith(month) && today < last ? today : last;
}

function monthName(key: string) {
  const [year, month] = key.split("-").map(Number);
  if (!year || !month) return key;
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });
}

type PrintParams = { section?: string; batch?: string; date?: string; id?: string; month?: string; audience?: string; span?: string; student?: string };

/** The page title becomes the default file name in the browser's "Save as PDF". */
export async function generateMetadata({ searchParams }: { searchParams: Promise<PrintParams> }): Promise<Metadata> {
  return { title: { absolute: await printTitle(await searchParams) } };
}

async function printTitle(params: PrintParams) {
  const store = getStore();
  const section = params.section === "assignments" || params.section === "teachers" || params.section === "person" || params.section === "cash" || params.section === "fees" ? params.section : "attendance";
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Calcutta" });
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.date || "") ? params.date! : today;
  const month = /^\d{4}-\d{2}$/.test(params.month || "") ? params.month! : section === "teachers" ? today.slice(0, 7) : "";
  try {
    const batches = await store.listBatches();
    const batch = batches.find((item) => item.id === params.batch);
    let personName = "";
    let professional = false;
    if (section === "person") {
      const members = (await Promise.all(batches.map((item) => store.listMembers(item.id)))).flat();
      const member = members.find((item) => item.id === params.id);
      personName = member?.fullName || "";
      professional = batches.find((item) => item.id === member?.batchId)?.learnerType === "professional";
    } else if (section === "assignments" && params.span === "student" && batch) {
      personName = (await store.listMembers(batch.id)).find((item) => item.id === params.student)?.fullName || "";
    } else if (section === "teachers" && params.id) {
      personName = (await store.listFaculty()).find((item) => item.id === params.id)?.fullName || "";
    }
    return reportFileTitle({ section, date, month, span: params.span, batchName: section === "attendance" || section === "assignments" || section === "fees" ? batch?.name : undefined, personName, professional });
  } catch {
    return reportFileTitle({ section, date, month, span: params.span });
  }
}

export default async function PrintPage({ searchParams }: { searchParams: Promise<PrintParams> }) {
  const params = await searchParams;
  const pdfName = `${await printTitle(params)}.pdf`;
  const section = params.section === "assignments" || params.section === "teachers" || params.section === "person" || params.section === "cash" || params.section === "fees" ? params.section : "attendance";
  const store = getStore();
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Calcutta" });
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.date || "") ? params.date! : today;
  const generated = generatedStamp();

  if (section === "person") {
    const batches = await store.listBatches();
    const members = (await Promise.all(batches.map((batch) => store.listMembers(batch.id)))).flat();
    const member = members.find((item) => item.id === params.id);
    const batch = member ? batches.find((item) => item.id === member.batchId) : undefined;
    if (!member || !batch) {
      return (
        <div className="mx-auto max-w-3xl">
          <h1 className="text-2xl font-semibold">Learner not found</h1>
          <Link href="/admin/students" className="mt-3 inline-block text-sm underline">Back to students</Link>
        </div>
      );
    }
    await store.syncAssignments(batch.id);
    const [marks, fees, cash, assignments, registrations] = await Promise.all([
      store.listAttendance(batch.id),
      store.listFees(),
      store.listCashEntries(),
      store.listAssignments(),
      store.listRegistrations(),
    ]);
    const profile = buildStudentProfile({
      member,
      marks: marks.filter((item) => item.memberId === member.id),
      fees: fees.filter((item) => item.memberId === member.id),
      cash,
      assignments: assignments.filter((item) => item.memberId === member.id),
      registrations,
      today,
    });
    return (
      <StudentProfileSheet
        name={member.fullName}
        phone={displayPhone(member.phone)}
        batchName={batch.name}
        noun={batch.learnerType === "professional" ? "Professional" : "Student"}
        profile={profile}
        generated={generated}
        back={`/admin/${batch.learnerType === "professional" ? "professionals" : "students"}`}
      />
    );
  }

  if (section === "teachers") {
    const [listedTeachers, listedPays] = await Promise.all([store.listFaculty(), store.listFacultyPays()]);
    const chosen = listedTeachers.find((teacher) => teacher.id === params.id);
    const month = /^\d{4}-\d{2}$/.test(params.month || "") ? params.month! : today.slice(0, 7);
    const inMonth = listedPays.filter((pay) => pay.classDate.startsWith(month));
    const pool = chosen ? [chosen] : listedTeachers.filter((teacher) => inMonth.some((pay) => pay.teacherId === teacher.id));
    const roster = pool.length ? pool : listedTeachers;
    const period = monthTitle(month);
    const issued = longDay(issueDate(month, today));
    const sheets: TeacherSheet[] = roster.map((teacher) => {
      const mine = inMonth.filter((pay) => pay.teacherId === teacher.id);
      const taken = mine.filter((pay) => pay.kind !== "deducted").sort((a, b) => a.classDate.localeCompare(b.classDate) || (a.session || "").localeCompare(b.session || ""));
      const gross = taken.reduce((sum, pay) => sum + pay.amount, 0);
      const deduction = mine.filter((pay) => pay.kind === "deducted").reduce((sum, pay) => sum + pay.amount, 0);
      const rates = [...new Set(taken.map((pay) => pay.amount).filter(Boolean))];
      return {
        id: teacher.id,
        name: teacher.fullName,
        phone: teacher.phone,
        email: teacher.email,
        subject: programName(teacher.course),
        joined: teacher.createdAt,
        active: true,
        rateLabel: rates.length === 1 ? rupees(rates[0]!) : rates.length > 1 ? "Mixed rates" : rupees(classPay(teacher.rate)),
        gross,
        deduction,
        classes: taken.map((pay) => ({ date: pay.classDate, course: pay.subject || programName(teacher.course), session: pay.session || "Class", rate: pay.amount })),
      };
    });
    const link = (key: string) => `/admin/print?section=teachers${chosen ? `&id=${chosen.id}` : ""}&month=${key}`;
    const shift = (delta: number) => {
      const [year, monthNumber] = month.split("-").map(Number);
      const value = new Date(Date.UTC(year!, monthNumber! - 1 + delta, 1));
      return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, "0")}`;
    };
    return (
      <TeacherPaymentSheets
        sheets={sheets}
        period={period}
        issued={issued}
        back={chosen ? `/admin/teacher/${chosen.id}` : "/admin/teacher"}
        prev={link(shift(-1))}
        next={link(shift(1))}
      />
    );
  }

  if (section === "cash") {
    const month = /^\d{4}-\d{2}$/.test(params.month || "") ? params.month! : "";
    const [book, entries] = await Promise.all([store.getCashBook(), store.listCashEntries()]);
    const snapshot = settleCash(book, entries, { month, account: "all", flow: "all", query: "" });
    const report: ReportDocument = {
      tone: "student",
      kicker: "CASH AND BANK BOOK",
      title: "Cash & Bank",
      subtitle: month ? monthName(month) : "All months",
      generated,
      stats: [
        { label: "Cash", value: rupees(snapshot.cash) },
        { label: "Bank", value: rupees(snapshot.bank) },
        { label: "Inflow", value: rupees(snapshot.periodIn) },
        { label: "Outflow", value: rupees(snapshot.periodOut) },
      ],
      columns: ["S.No", "Date", "Type", "Account", "Party", "Amount"],
      rows: snapshot.rows.map((row, index) => [
        String(index + 1),
        dayStamp(row.entry.date),
        row.entry.flow === "in" ? "Inflow" : row.entry.flow === "out" ? "Outflow" : "Transfer",
        row.entry.account === "cash" ? "Cash" : "Bank",
        row.entry.party || row.entry.description || row.entry.category,
        rupees(row.entry.amount),
      ]),
      footer: "Skilvantage • Cash and bank book • Opening balances are not income",
    };
    return (
      <Letterhead
        report={report}
        back="/admin/cash"
        summary={`Skilvantage cash book\nCash ${rupees(snapshot.cash)}\nBank ${rupees(snapshot.bank)}\nNet ${rupees(snapshot.net)}`}
        fileName={pdfName}
      />
    );
  }

  const batches = await store.listBatches();
  const audienceFilter = params.audience === "student" || params.audience === "professional" ? params.audience : "all";
  const batch = batches.find((item) => item.id === params.batch);
  const month = /^\d{4}-\d{2}$/.test(params.month || "") ? params.month! : "";
  if (section === "attendance" && month) {
    const visible = batch ? [batch] : batches.filter((item) => audienceFilter === "all" || item.learnerType === audienceFilter);
    const members = (await Promise.all(visible.map((item) => store.listMembers(item.id)))).flat().sort((a, b) => {
      const order = (visible.find((item) => item.id === a.batchId)?.sort || 0) - (visible.find((item) => item.id === b.batchId)?.sort || 0);
      return order || a.fullName.localeCompare(b.fullName);
    });
    const [allMarks, registrations] = await Promise.all([
      Promise.all(visible.map((item) => store.listAttendance(item.id))).then((lists) => lists.flat()),
      store.listRegistrations(),
    ]);
    const marked = new Map(allMarks.map((mark) => [`${mark.memberId}|${mark.date}`, mark.status]));
    const days = monthDays(month);
    const digits = (value: string) => value.replace(/\D/g, "").slice(-10);
    const yearOf = new Map(registrations.map((item) => [digits(item.phone), [item.currentYear, item.degree].filter(Boolean).join(" ").trim()]));
    const rate = (present: number, rated: number) => (rated ? Math.round((present / rated) * 100) : 0);

    const students: RegisterStudent[] = members.map((member) => {
      const counts = { P: 0, A: 0, L: 0, LJ: 0, H: 0, CC: 0, NC: 0 };
      const cells = days.map((day, index) => {
        const code = registerCode(marked.get(`${member.id}|${day.iso}`), day.off);
        if (code !== "–") counts[code] += 1;
        return { day: index + 1, code };
      });
      let present = 0;
      let rated = 0;
      for (const mark of allMarks) {
        if (mark.memberId !== member.id) continue;
        if (mark.status === "present" || mark.status === "late") present += 1;
        if (!isOffDay(mark.status)) rated += 1;
      }
      return {
        name: member.fullName,
        sub: [yearOf.get(digits(member.phone)), member.note].filter(Boolean).join(" · "),
        monthPct: rate(counts.P + counts.LJ, counts.P + counts.LJ + counts.A + counts.L),
        trainingPct: rate(present, rated),
        counts,
        cells,
      };
    });

    const holidayDays = new Set(allMarks.filter((mark) => mark.status === "holiday" && mark.date.startsWith(month)).map((mark) => mark.date));
    const cancelledDays = new Set(allMarks.filter((mark) => mark.status === "cancelled" && mark.date.startsWith(month)).map((mark) => mark.date));
    const noClassDays = new Set(allMarks.filter((mark) => mark.status === "noclass" && mark.date.startsWith(month)).map((mark) => mark.date));
    const specialDays = days.flatMap((day, index) => {
      const label = `${index + 1} ${monthShort(month)}`;
      if (holidayDays.has(day.iso)) return [`${label} – Holiday: ${HOLIDAY_NAMES[day.iso] || "Holiday"}`];
      if (cancelledDays.has(day.iso)) return [`${label} – Class cancelled`];
      if (noClassDays.has(day.iso)) return [`${label} – No class`];
      if (day.off && !members.some((member) => marked.has(`${member.id}|${day.iso}`))) return [`${label} – Holiday: Sunday`];
      return [];
    });
    const who = batch ? batch.name : audienceFilter === "student" ? "Students" : audienceFilter === "professional" ? "Professionals" : "All batches";
    return (
      <AttendanceRegister
        who={who}
        monthLabel={monthTitle(month)}
        generated={generated}
        specialDays={specialDays}
        students={students}
        back="/admin/attendance"
      />
    );
  }
  if (!batch && section === "attendance") {
    const visible = batches.filter((item) => audienceFilter === "all" || item.learnerType === audienceFilter);
    const members = (await Promise.all(visible.map((item) => store.listMembers(item.id)))).flat().sort((a, b) => a.fullName.localeCompare(b.fullName));
    const marks = (await Promise.all(visible.map((item) => store.listAttendance(item.id)))).flat().filter((mark) => mark.date === date);
    const count = (status: ClassDayStatus) => marks.filter((mark) => mark.status === status && members.some((member) => member.id === mark.memberId)).length;
    const present = count("present");
    const absent = count("absent");
    const leave = count("leave");
    const late = count("late");
    const holiday = count("holiday");
    const noClass = count("cancelled") + count("noclass");
    const rated = present + late + absent + leave;
    const rate = rated ? `${Math.round(((present + late) / rated) * 100)}%` : "0%";
    const who = audienceFilter === "student" ? "Students" : audienceFilter === "professional" ? "Professionals" : "All batches";
    const report: ReportDocument = {
      tone: audienceFilter === "professional" ? "professional" : "student",
      kicker: "DAILY ATTENDANCE REPORT",
      title: who,
      subtitle: dayStamp(date),
      generated,
      stats: [
        { label: "Present", value: String(present) },
        { label: "Absent", value: String(absent) },
        { label: "Leave", value: String(leave) },
        { label: "Late join", value: String(late) },
        { label: "Holiday", value: String(holiday) },
      ...(noClass ? [{ label: "Cancelled / no class", value: String(noClass) }] : []),
        { label: "Attendance", value: rate },
      ],
      columns: ["S.No", "Name", "Batch", "Status"],
      rows: members.map((member, index) => [
        String(index + 1),
        member.fullName,
        visible.find((item) => item.id === member.batchId)?.name || "Batch",
        statusLabel(marks.find((mark) => mark.memberId === member.id)?.status),
      ]),
      footer: "P = Present • A = Absent • L = Leave • LJ = Late join • H = Holiday • Skilvantage • Daily Attendance Report",
    };
    return (
      <Letterhead
        report={report}
        brand
        back="/admin/attendance"
        summary={`Skilvantage daily attendance\n${dayStamp(date)}\nPresent ${present}\nAbsent ${absent}\nLeave ${leave}\nLate join ${late}\nHoliday ${holiday}\nAttendance ${rate}`}
        fileName={pdfName}
      />
    );
  }
  if (!batch) {
    return (
      <div className="mx-auto max-w-3xl">
        <h1 className="text-2xl font-semibold">Open a batch first</h1>
        <p className="mt-1 text-sm text-[var(--desk-muted)]">Print uses the batch already open on the assignments page.</p>
        <Link href="/admin/assignments" className="mt-3 inline-block text-sm underline">Back to assignments</Link>
      </div>
    );
  }

  const members = (await store.listMembers(batch.id)).sort((a, b) => a.fullName.localeCompare(b.fullName));
  const tone = toneOf(batch.learnerType);
  const audience = batch.learnerType === "professional" ? "Professionals" : "Students";

  if (section === "fees") {
    // Every fee payment received from each learner, for sharing with the batch.
    const monthKey = /^\d{4}-\d{2}$/.test(params.month || "") ? params.month! : "";
    const [fees, cash] = await Promise.all([store.listFees(), store.listCashEntries()]);
    const payments = batchFeePayments(batch.id, members, fees, cash).filter((p) => !monthKey || p.paidOn.startsWith(monthKey));
    return (
      <PaymentStatement
        back={`/admin/fee-dues?batch=${batch.id}`}
        batchName={batch.name}
        audience={audience}
        period={monthKey ? monthTitle(monthKey) : "All payments so far"}
        generated={generated}
        members={members}
        payments={payments}
      />
    );
  }

  if (section === "assignments" && params.span === "batch") {
    // Every learner × every assignment, so students can see what they still owe.
    const monthKey = /^\d{4}-\d{2}$/.test(params.month || "") ? params.month! : "";
    const items = (await store.listAssignments(batch.id)).filter((item) => item.batchId === batch.id && (!monthKey || item.dueOn.startsWith(monthKey)));
    return (
      <AssignmentMatrix
        back="/admin/assignments"
        batchName={batch.name}
        audience={audience}
        period={monthKey ? monthTitle(monthKey) : "All assignments so far"}
        generated={generated}
        members={members}
        items={items}
      />
    );
  }

  if (section === "assignments" && params.span === "student") {
    const learner = members.find((member) => member.id === params.student);
    if (!learner) notFound();
    const items = (await store.listAssignments(batch.id))
      .filter((item) => item.memberId === learner.id)
      .sort((a, b) => a.dueOn.localeCompare(b.dueOn) || a.title.localeCompare(b.title));
    const submitted = items.filter((item) => item.status === "submitted").length;
    const late = items.filter((item) => item.status === "late").length;
    const pending = items.length - submitted - late;
    const completion = items.length ? `${Math.round(((submitted + late) / items.length) * 100)}%` : "0%";
    const report: ReportDocument = {
      tone,
      kicker: "STUDENT ASSIGNMENT HISTORY",
      title: learner.fullName,
      subtitle: [batch.name, learner.note, displayPhone(learner.phone)].filter(Boolean).join(" • "),
      generated,
      stats: [
        { label: "Total assignments", value: String(items.length) },
        { label: "Submitted", value: String(submitted) },
        { label: "Late submission", value: String(late) },
        { label: "Pending", value: String(pending) },
        { label: "Completion", value: completion },
      ],
      tableHeading: "Assignment history",
      columns: ["S.No", "Date", "Assignment", "Status"],
      rows: items.map((item, index) => [String(index + 1), dayStamp(item.dueOn), item.title, item.status[0]?.toUpperCase() + item.status.slice(1)]),
      footer: `Skilvantage • ${batch.name} • Student assignment history`,
    };
    return (
      <Letterhead
        report={report}
        brand
        back="/admin/assignments"
        summary={`Skilvantage assignment history\n${learner.fullName}\n${items.length} assignments, ${completion} complete`}
        fileName={pdfName}
      />
    );
  }

  if (section === "assignments") {
    const monthly = params.span === "monthly";
    const monthKey = /^\d{4}-\d{2}$/.test(params.month || "") ? params.month! : date.slice(0, 7);
    const items = (await store.listAssignments(batch.id))
      .filter((item) => item.batchId === batch.id && (monthly ? item.dueOn.startsWith(monthKey) : item.dueOn === date))
      .sort((a, b) => a.dueOn.localeCompare(b.dueOn) || a.title.localeCompare(b.title));
    const pending = items.filter((item) => item.status === "pending").length;
    const submitted = items.filter((item) => item.status === "submitted").length;
    const late = items.filter((item) => item.status === "late").length;
    const period = monthly ? monthTitle(monthKey) : dayStamp(date);
    const report: ReportDocument = {
      tone,
      kicker: monthly ? "MONTHLY ASSIGNMENT REPORT" : "DAILY ASSIGNMENT REPORT",
      title: batch.name,
      subtitle: `${audience} • ${period}`,
      generated,
      stats: [
        { label: "Work", value: String(items.length) },
        { label: "Pending", value: String(pending) },
        { label: "Submitted", value: String(submitted) },
        { label: "Late submission", value: String(late) },
      ],
      columns: ["S.No", audience === "Students" ? "Student Name" : "Professional", "Work", "Due", "Status"],
      rows: items.map((item, index) => [
        String(index + 1),
        members.find((member) => member.id === item.memberId)?.fullName || "Learner",
        item.title,
        dayStamp(item.dueOn),
        item.status[0]?.toUpperCase() + item.status.slice(1),
      ]),
      footer: `Skilvantage • ${batch.name} • ${monthly ? "Monthly" : "Daily"} assignment report`,
    };
    return (
      <Letterhead
        report={report}
        brand
        back="/admin/assignments"
        summary={`Skilvantage ${batch.name} assignments\n${period}\n${items.length} pieces of work`}
        fileName={pdfName}
      />
    );
  }

  const marks = (await store.listAttendance(batch.id)).filter((mark) => mark.batchId === batch.id && mark.date === date);
  const count = (status: ClassDayStatus) => marks.filter((mark) => mark.status === status).length;
  const present = count("present");
  const absent = count("absent");
  const leave = count("leave");
  const late = count("late");
  const holiday = count("holiday");
  const noClass = count("cancelled") + count("noclass");
  const rated = present + late + absent + leave;
  const rate = rated ? `${Math.round(((present + late) / rated) * 100)}%` : "0%";
  const report: ReportDocument = {
    tone,
    kicker: "DAILY ATTENDANCE REPORT",
    title: batch.name,
    subtitle: `${audience} • ${dayStamp(date)}`,
    generated,
    stats: [
      { label: "Present", value: String(present) },
      { label: "Absent", value: String(absent) },
      { label: "Leave", value: String(leave) },
      { label: "Late join", value: String(late) },
      { label: "Holiday", value: String(holiday) },
      ...(noClass ? [{ label: "Cancelled / no class", value: String(noClass) }] : []),
      { label: "Attendance", value: rate },
    ],
    columns: ["S.No", audience === "Students" ? "Student Name" : "Professional", "Year / Course", "Status"],
    rows: members.map((member, index) => [
      String(index + 1),
      member.fullName,
      member.note || "—",
      statusLabel(marks.find((mark) => mark.memberId === member.id)?.status),
    ]),
    footer: "P = Present • A = Absent • L = Leave • LJ = Late join • H = Holiday • Skilvantage • Daily Attendance Report",
  };
  return (
    <Letterhead
      report={report}
      brand
      back="/admin/attendance"
      summary={`Skilvantage ${batch.name}\n${dayStamp(date)}\nPresent ${present}\nAbsent ${absent}\nLeave ${leave}\nLate join ${late}\nHoliday ${holiday}\nAttendance ${rate}`}
      fileName={pdfName}
    />
  );
}

function monthDays(key: string) {
  const [year, month] = key.split("-").map(Number);
  const count = new Date(Date.UTC(year, month || 1, 0)).getUTCDate();
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(year, (month || 1) - 1, index + 1));
    return { iso: date.toISOString().slice(0, 10), label: String(index + 1), off: date.getUTCDay() === 0 };
  });
}

function registerCode(status: ClassDayStatus | undefined, off: boolean): RegisterCode {
  if (status === "present") return "P";
  if (status === "absent") return "A";
  if (status === "leave") return "L";
  if (status === "late") return "LJ";
  if (status === "holiday") return "H";
  if (status === "cancelled") return "CC";
  if (status === "noclass") return "NC";
  return off ? "H" : "–";
}

function monthShort(key: string) {
  const [year, month] = key.split("-").map(Number);
  return new Date(Date.UTC(year || 1970, (month || 1) - 1, 1)).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
}

