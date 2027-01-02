import type { InputHTMLAttributes } from "react";
import { forwardRef } from "react";
import { cn } from "../../lib/cn";

// shadcn/ui Input。
const Input = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement> & { unstyled?: boolean }
>(({ className, type, unstyled, ...props }, ref) => (
  <input
    type={type}
    className={cn(
      !unstyled &&
        "min-h-10 w-full rounded-full border border-border bg-surface px-4 py-2 text-sm text-foreground transition-colors placeholder:text-foreground-subtle focus:outline-none focus-visible:border-2 focus-visible:border-primary disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger aria-invalid:focus-visible:border-danger",
      className
    )}
    ref={ref}
    {...props}
  />
));
Input.displayName = "Input";

export { Input };
