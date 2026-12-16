import { DeskHeader, DeskTitle } from "@/components/admin/desk-header";
import { DeskOverview, type OverviewData } from "@/components/admin/desk-overview";
import { programChoices, programLook, programName } from "@/lib/palette";
import { getStore } from "@/lib/store";
import { isOffDay } from "@/lib/class-days";
import { batchFeePayments, promisesToChase } from "@/lib/fee-dues";

export const dynamic = "force-dynamic";

export default async function AdminHome() {
  const store = getStore();
  const [batches, registrations, fees, assignments, teachers, pays, cash, promises] = await Promise.all([
    store.listBatches(),
    store.listRegistrations(),
    store.listFees(),
    store.listAssignments(),
    store.listFaculty(),
    store.listFacultyPays(),
    store.listCashEntries(),
    store.listFeePromises(),
  ]);
  const members = (await Promise.all(batches.map((batch) => store.listMembers(batch.id)))).flat();
  const marks = (await Promise.all(batches.map((batch) => store.listAttendance(batch.id)))).flat();
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Calcutta" });
  const real = registrations.filter((item) => !item.sample);
  const batchOf = (id: string) => batches.find((batch) => batch.id === id);
  const [thisYear, thisMonth] = today.split("-").map(Number);
  const months = Array.from({ length: 6 }, (_, index) => {
    const value = new Date(Date.UTC(thisYear!, thisMonth! - 6 + index, 1));
    const key = value.toISOString().slice(0, 7);
    const taken = pays.filter((pay) => pay.classDate.startsWith(key) && pay.kind !== "deducted").reduce((sum, pay) => sum + pay.amount, 0);
    const cut = pays.filter((pay) => pay.classDate.startsWith(key) && pay.kind === "deducted").reduce((sum, pay) => sum + pay.amount, 0);
    const counted = marks.filter((mark) => mark.date.startsWith(key) && !isOffDay(mark.status));
    return {
      key,
      label: value.toLocaleDateString("en-GB", { month: "short", year: "2-digit", timeZone: "UTC" }),
      fees: fees.filter((fee) => fee.paidOn.startsWith(key)).reduce((sum, fee) => sum + fee.amount, 0),
      teacher: Math.max(0, taken - cut),
      present: counted.filter((mark) => mark.status === "present" || mark.status === "late").length,
      marked: counted.length,
    };
  });

  const data: OverviewData = {
    students: members.filter((member) => batchOf(member.batchId)?.learnerType === "student").length,
    professionals: members.filter((member) => batchOf(member.batchId)?.learnerType === "professional").length,
    siteStudents: real.filter((item) => item.learnerType === "student").length,
    siteProfessionals: real.filter((item) => item.learnerType === "professional").length,
    presentToday: marks.filter((mark) => mark.date === today && mark.status === "present").length,
    absentToday: marks.filter((mark) => mark.date === today && mark.status === "absent").length,
    openAssignments: assignments.filter((item) => item.status === "pending").length,
    contacted: real.filter((item) => item.status === "Contacted").length,
    pending: real.filter((item) => item.status === "Pending").length,
    programs: programChoices.map((choice) => ({
      slug: choice.slug,
      name: choice.name,
      count: real.filter((item) => item.program === choice.slug).length,
      from: programLook(choice.slug).from,
      to: programLook(choice.slug).to,
    })),
    leads: real.map((item) => ({
      at: item.createdAt,
      name: item.fullName,
      learnerType: item.learnerType,
      program: programName(item.program),
      status: item.status,
    })),
    fees: fees.map((fee) => {
      const batch = batchOf(fee.batchId);
      return {
        at: fee.paidOn,
        name: members.find((member) => member.id === fee.memberId)?.fullName || "Learner",
        amount: fee.amount,
        kind: fee.kind,
        who: batch?.learnerType || "student",
        batch: batch?.name || "Batch",
      };
    }),
    teacherPays: pays.map((pay) => {
      const teacher = teachers.find((item) => item.id === pay.teacherId);
      return {
        at: pay.classDate,
        name: teacher?.fullName || "Teacher",
        amount: pay.amount,
        status: pay.status,
        course: teacher ? programName(teacher.course) : "Course",
      };
    }),
    months,
    feeReminders: (() => {
      // "Will pay on" promises that are due today or were missed, across every batch.
      const payments = batches.flatMap((batch) => batchFeePayments(batch.id, members.filter((m) => m.batchId === batch.id), fees, cash));
      return promisesToChase(promises, payments, today).flatMap(({ promise, state }) => {
        const member = members.find((m) => m.id === promise.memberId);
        if (!member) return [];
        return [{ id: promise.id, memberId: member.id, name: member.fullName, batchId: member.batchId, batchName: batchOf(member.batchId)?.name || "", payOn: promise.payOn, amount: promise.amount, note: promise.note, state }];
      });
    })(),
  };

  return (
    <div>
      <DeskHeader
        eyebrow="New batch"
        title={<DeskTitle />}
        subtitle="Payments, registrations, students, and professionals in one view."
      />
      <div className="mt-4">
        <DeskOverview data={data} />
      </div>
    </div>
  );
}
