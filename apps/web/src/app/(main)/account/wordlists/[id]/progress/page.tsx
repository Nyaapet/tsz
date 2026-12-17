import { RouteGuard } from "@/features/auth/components/RouteGuard";
import { WordProgressPage } from "@/features/wordlist/components/WordProgressPage";
import { getServerWebText } from "@/i18n/server";
import { webWordProgress } from "@/i18n/messages/wordlist/progress";

export async function generateMetadata() {
  const t = await getServerWebText(webWordProgress);
  return {
    title: t("webWordProgress:data"),
    robots: { index: false, follow: false }
  };
}

export default async function Page({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    space?: string | string[];
    folder?: string | string[];
  }>;
}) {
  const { id } = await params;
  const { space, folder } = await searchParams;
  return (
    <RouteGuard preserveSearch>
      <WordProgressPage
        id={id}
        space={space === "owned" || space === "favorites" ? space : undefined}
        folder={typeof folder === "string" ? folder : undefined}
      />
    </RouteGuard>
  );
}
