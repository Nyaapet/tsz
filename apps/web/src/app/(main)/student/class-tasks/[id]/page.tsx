import { StudentExercise } from "@/features/class/components/StudentClasses";
export default async function StudentClassTaskPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <StudentExercise id={id} />;
}
