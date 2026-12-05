import { WordFollowAlongStart } from "@/features/practice/components/WordFollowAlongStart";

export default async function Page({
  searchParams
}: {
  searchParams: Promise<{
    wordlist?: string | string[];
    source?: string | string[];
  }>;
}) {
  const { wordlist, source } = await searchParams;
  return (
    <WordFollowAlongStart
      wordlistId={typeof wordlist === "string" ? wordlist : ""}
      owned={source === "owned"}
    />
  );
}
