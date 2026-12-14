import { TeacherTaskDetail } from "@/features/class/components/TeacherTasks";
export default async function TeacherTaskPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ class_id?: string }>;
}) {
  const { id } = await params;
  const { class_id } = await searchParams;
  return (
    <TeacherTaskDetail
      id={id}
      classId={typeof class_id === "string" ? class_id : undefined}
    />
  );
}
