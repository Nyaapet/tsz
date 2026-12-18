import type { ReactNode, SVGProps } from "react";

export type IconProps = SVGProps<SVGSVGElement> & { size?: string | number };

export function createIcon(name: string, artwork: ReactNode, grid = 24) {
  function Icon({
    size = 24,
    strokeWidth = 1.7,
    children,
    ...props
  }: IconProps) {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox={`0 0 ${grid} ${grid}`}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        data-icon={name}
        aria-hidden={
          props["aria-label"] ||
          props["aria-labelledby"] ||
          props.role === "img"
            ? undefined
            : true
        }
        {...props}
      >
        {children}
        {artwork}
      </svg>
    );
  }
  Icon.displayName = name;
  return Icon;
}

export type WebIcon = ReturnType<typeof createIcon>;

export const Check = createIcon("Check", <path d="M4 12.2 9.55 18 20 5.7" />);
export const Minus = createIcon("Minus", <path d="M3.6 12h16.8" />);
export const ChevronDown = createIcon(
  "ChevronDown",
  <path d="M4.6 8.4 12 15.8l7.4-7.4" />
);
export const CircleIcon = createIcon(
  "CircleIcon",
  <circle cx="12" cy="12" r="9.8" />
);
