import { ClassDetail } from "@/features/class";
import { getServerWebText } from "@/i18n/server";
import { webClass } from "@/i18n/messages/class";

export async function generateMetadata() {
  const t = await getServerWebText(webClass);
  return { title: t("webClass:detail") };
}
export default async function TeacherClassPage({
  params,
  searchParams
}: {
  searchParams: Promise<{ tab?: string; applications?: string }>;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  return (
    <ClassDetail
      id={id}
      initialTab={query.tab}
      applications={query.applications === "1"}
    />
  );
}
