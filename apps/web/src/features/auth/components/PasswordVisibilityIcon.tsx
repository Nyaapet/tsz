import { Eye, EyeOff } from "@/icons";
export function PasswordVisibilityIcon({ visible }: { visible: boolean }) {
  const Icon = visible ? Eye : EyeOff;
  return <Icon size={20} strokeWidth={1.75} />;
}
