import { Assignment } from "@/features/class/components/Assignment";
export default async function NewTaskPage({
  searchParams
}: {
  searchParams: Promise<{ class_id?: string }>;
}) {
  const { class_id } = await searchParams;
  return (
    <Assignment classId={typeof class_id === "string" ? class_id : undefined} />
  );
}
