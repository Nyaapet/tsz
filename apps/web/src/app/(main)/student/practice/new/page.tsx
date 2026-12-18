import { redirect } from "next/navigation";
import { LearningTaskCreator } from "@/features/task/components/LearningTasks";

export default async function Page({
  searchParams
}: {
  searchParams: Promise<{
    wordlist?: string | string[];
    source?: string | string[];
    weakFrom?: string | string[];
    space?: string | string[];
  }>;
}) {
  const params = await searchParams;
  if (typeof params.wordlist !== "string" || !params.wordlist)
    redirect("/wordlists");
  return (
    <LearningTaskCreator
      space={
        params.space === "owned" || params.space === "favorites"
          ? params.space
          : undefined
      }
      wordlistId={params.wordlist}
      owned={params.source === "owned"}
      weakFrom={
        typeof params.weakFrom === "string" ? params.weakFrom : undefined
      }
      directPractice
    />
  );
}
