import { StudentExercise } from "@/features/class/components/StudentClasses";
export default async function StudentClassTaskPage({
  params,
  searchParams
}: {
  searchParams: Promise<{ class_id?: string }>;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <StudentExercise id={id} classId={(await searchParams).class_id} />;
}
