import { StudentClassList } from "@/features/class/components/StudentRoom";
import { getServerWebText } from "@/i18n/server";
import { webClass } from "@/i18n/messages/class";
export async function generateMetadata() {
  const t = await getServerWebText(webClass);
  return { title: t("webClass:title") };
}
export default function ClassesPage() {
  return <StudentClassList />;
}
