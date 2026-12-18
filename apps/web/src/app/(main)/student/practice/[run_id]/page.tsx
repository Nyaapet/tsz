import { LearningPractice } from "@/features/task/components/LearningTasks";
export default async function Page({
  params,
  searchParams
}: {
  searchParams: Promise<{ from?: string }>;
  params: Promise<{ run_id: string }>;
}) {
  const { run_id } = await params;
  const { from } = await searchParams;
  return (
    <LearningPractice
      id={run_id}
      origin={from === "home" || from === "tasks" ? from : undefined}
    />
  );
}
