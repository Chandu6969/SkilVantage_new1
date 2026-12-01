import { notFound } from "next/navigation";
import { TeacherDetail } from "@/components/admin/teacher-detail";
import { NewTeacherScreen } from "@/components/admin/new-teacher-screen";
import { getStore } from "@/lib/store";
import { MongoStore } from "@/lib/store/mongo";

export const dynamic = "force-dynamic";

export default async function TeacherDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (id === "new") return <NewTeacherScreen />;
  const store = getStore();
  const load = async () => {
    const [teachers, days, pays] = await Promise.all([store.listFaculty(), store.listFacultyDays(), store.listFacultyPays()]);
    return { teachers, days, pays, teacher: teachers.find((item) => item.id === id) || null };
  };
  let data = await load();
  if (!data.teacher && store instanceof MongoStore) {
    store.reload();
    data = await load();
  }
  if (!data.teacher) notFound();
  const { days, pays, teacher } = data;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Calcutta" });
  return (
    <TeacherDetail
      teacher={teacher}
      days={days.filter((item) => item.teacherId === teacher.id)}
      pays={pays.filter((item) => item.teacherId === teacher.id)}
      today={today}
    />
  );
}
