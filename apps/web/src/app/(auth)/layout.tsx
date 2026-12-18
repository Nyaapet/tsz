import { AuthFlow } from "@/features/auth/components/AuthFlow";
import { GuestGuard } from "@/features/auth/components/GuestGuard";
import { PublicPreferences } from "@/i18n/PublicPreferences";

// 登录 / 注册布局：已登录用户访问时由 GuestGuard 自动跳走。
// 这些页面不走 HomeNav,单独放一个浮动主题切换,保证全站可切。
export default function AuthLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <GuestGuard>
      <div className="relative min-h-screen">
        <PublicPreferences className="glass absolute right-5 top-4 z-50 sm:right-8" />
        <AuthFlow>{children}</AuthFlow>
      </div>
    </GuestGuard>
  );
}
