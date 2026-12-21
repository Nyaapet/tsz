import { LearningPractice } from "@/features/task/components/LearningTasks";
export default async function Page({
  params,
  searchParams
}: {
  searchParams: Promise<{
    from?: string | string[];
    space?: string | string[];
  }>;
  params: Promise<{ run_id: string }>;
}) {
  const { run_id } = await params;
  const { from, space } = await searchParams;
  return (
    <LearningPractice
      id={run_id}
      space={space === "owned" || space === "favorites" ? space : undefined}
      origin={
        from === "home" || from === "tasks" || from === "starter"
          ? from
          : undefined
      }
    />
  );
}
