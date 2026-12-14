import { ClassManager } from "@/features/class";
import { getServerWebText } from "@/i18n/server";
import { webClass } from "@/i18n/messages/class";

export async function generateMetadata() {
  const t = await getServerWebText(webClass);
  return { title: t("webClass:title") };
}
export default function TeacherClassesPage() {
  return <ClassManager />;
}
