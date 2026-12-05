import { WordFollowAlong } from "@/features/practice/components/WordFollowAlong";

export default async function Page({
  params,
  searchParams
}: {
  params: Promise<{ run_id: string }>;
  searchParams: Promise<{ source?: string | string[] }>;
}) {
  const [{ run_id }, { source }] = await Promise.all([params, searchParams]);
  return <WordFollowAlong id={run_id} owned={source === "owned"} />;
}
