import { StudentWorkDetails } from "@/features/class/components/StudentClasses";
export default async function WorkPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  return <StudentWorkDetails id={(await params).id} />;
}
