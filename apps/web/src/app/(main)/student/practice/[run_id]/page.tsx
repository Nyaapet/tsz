import { LearningPractice } from "@/features/task/components/LearningTasks";
export default async function Page({
  params,
  searchParams
}: {
  searchParams: Promise<{ space?: string | string[] }>;
  params: Promise<{ run_id: string }>;
}) {
  const { run_id } = await params;
  const { space } = await searchParams;
  return (
    <LearningPractice
      space={space === "owned" || space === "favorites" ? space : undefined}
      id={run_id}
    />
  );
}
