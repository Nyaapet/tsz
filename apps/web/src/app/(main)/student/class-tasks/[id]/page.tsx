import { StudentExercise } from "@/features/class/components/StudentClasses";
export default async function StudentClassTaskPage({
  params,
  searchParams
}: {
  searchParams: Promise<{ class_id?: string; from?: string }>;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { class_id, from } = await searchParams;
  return (
    <StudentExercise id={id} classId={class_id} fromHome={from === "home"} />
  );
}
