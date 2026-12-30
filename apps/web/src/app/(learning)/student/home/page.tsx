import { getServerWebText } from "@/i18n/server";
import { webApp } from "@/i18n/messages/app";
import type { Metadata } from "next";
import { RouteGuard } from "@/features/auth/components/RouteGuard";
import { StudentHome } from "@/features/student-home/StudentHome";

export async function generateMetadata(): Promise<Metadata> {
  const uiText = await getServerWebText(webApp);
  return {
    title: uiText("webApp:learning_home"),
    robots: { index: false, follow: false }
  };
}

export default async function StudentHomePage({
  searchParams
}: {
  searchParams: Promise<{ panel?: string | string[] }>;
}) {
  const initialTasks = (await searchParams).panel === "tasks";
  return (
    <RouteGuard requireOnboarding>
      <StudentHome
        initialTasks={initialTasks}
        key={initialTasks ? "tasks" : "practice"}
      />
    </RouteGuard>
  );
}
