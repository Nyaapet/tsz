import type { SVGProps } from "react";
function lineIcon(path: string) {
  return function LineIcon(props: SVGProps<SVGSVGElement>) {
    return (
      <svg
        viewBox="0 0 24 24"
        width="24"
        height="24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden={props["aria-label"] ? undefined : true}
        {...props}
      >
        <path d={path} />
      </svg>
    );
  };
}
export const ArrowLeft = lineIcon("M21 12H3m7-7-7 7 7 7");
export const ChevronRight = lineIcon("m9 6 6 6-6 6");
export const ChevronDown = lineIcon("m6 9 6 6 6-6");
export const RefreshCw = lineIcon(
  "M21 10A9 9 0 0 0 4 8M21 5v5h-5M3 14a9 9 0 0 0 17 2M3 19v-5h5"
);
export const CircleHelp = lineIcon(
  "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.3q-2 1-2 2.7m0 3h.1"
);
export const CircleCheck = lineIcon(
  "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0m-15 0 3.5 3.5 6-7"
);
export const X = lineIcon("m6 6 12 12M6 18 18 6");
