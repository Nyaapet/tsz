import { StudentRoom } from "@/features/class/components/StudentRoom";
import { getServerWebText } from "@/i18n/server";
import { webClass } from "@/i18n/messages/class";
export async function generateMetadata() {
  const t = await getServerWebText(webClass);
  return { title: t("webClass:detail") };
}
export default async function RoomPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; task?: string; source?: string }>;
}) {
  const { id } = await params;
  const { tab, task, source } = await searchParams;
  return (
    <StudentRoom
      id={id}
      tab={tab}
      task={typeof task === "string" ? task : undefined}
      source={typeof source === "string" ? source : undefined}
    />
  );
}
