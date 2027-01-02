import { useControlsDisabled } from "./context.js";
import type { ComponentPropsWithRef } from "react";

export interface ButtonProps extends ComponentPropsWithRef<"button"> {
  variant?: "default" | "primary" | "ghost";
  loading?: boolean;
}
export function Button({
  type = "button",
  variant = "default",
  disabled,
  loading = false,
  className = "",
  children,
  ...props
}: ButtonProps) {
  return (
    <ButtonElement
      {...props}
      className={`ny-button ${className}`}
      type={type}
      disabled={disabled}
      loading={loading}
      data-variant={variant}
    >
      {loading && <span aria-hidden="true" className="ny-spinner" />}
      {children}
    </ButtonElement>
  );
}

export function ButtonElement({
  disabled,
  loading,
  ...props
}: ComponentPropsWithRef<"button"> & { loading?: boolean }) {
  const inherited = useControlsDisabled();
  return (
    <button
      {...props}
      disabled={(disabled ?? inherited) || loading}
      aria-busy={loading || props["aria-busy"]}
    />
  );
}
