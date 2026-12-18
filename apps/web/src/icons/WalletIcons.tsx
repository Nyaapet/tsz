import { useId, type SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;
function Glyph(props: IconProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      width="24"
      height="24"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={props["aria-label"] ? undefined : true}
      {...props}
    />
  );
}
function Gold({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={id} x1=".2" y1="0" x2=".65" y2="1">
        <stop stopColor="#FFF5A1" />
        <stop offset=".56" stopColor="#FFAD0D" />
        <stop offset="1" stopColor="#D57900" />
      </linearGradient>
    </defs>
  );
}
export function InviteFriendsIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <circle
        cx="12"
        cy="10"
        r="6"
        fill="#438FFF"
        stroke="#1259BA"
        strokeWidth="1.65"
      />
      <path
        d="M2 26C2 15 22 15 22 26Q22 28 19 28H5Q2 28 2 26Z"
        fill="#D4E9FF"
        stroke="#1259BA"
        strokeWidth="1.65"
      />
      <path
        d="M25 9v8m-4-4h8"
        fill="none"
        stroke="#1259BA"
        strokeWidth="1.65"
      />
    </Glyph>
  );
}
export function TipCoinIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <g transform="translate(16 10) scale(0.61538) translate(-16 -16)">
        <circle
          cx="16"
          cy="16"
          r="13"
          fill="#FFBC28"
          stroke="#B86500"
          strokeWidth="1.65"
        />
        <path
          d="M14 12a3.6 3.6 0 1 0 .2 5M18 12a3.6 3.6 0 1 1-.2 5M9 21h14"
          fill="none"
          stroke="#B86500"
          strokeWidth="1.65"
        />
      </g>
      <path
        d="M3 21h5m16 0h5M16 21v8m-4-4 4 4 4-4"
        fill="none"
        stroke="#B86500"
        strokeWidth="1.65"
      />
    </Glyph>
  );
}
export function LoginCalendarIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <rect
        x="4"
        y="6"
        width="24"
        height="22"
        rx="5"
        fill="#C1F4DC"
        stroke="#067453"
        strokeWidth="1.65"
      />
      <path
        d="M4 12h24M10 3v5m12-5v5"
        fill="none"
        stroke="#067453"
        strokeWidth="1.65"
      />
      <path
        d="m11 19 3.5 3.5 7-7"
        fill="none"
        stroke="#067453"
        strokeWidth="1.65"
      />
    </Glyph>
  );
}
export function StudyCapIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <path
        d="M7 16v7q9 7 18 0v-7"
        fill="#D4E9FF"
        stroke="#1259BA"
        strokeWidth="1.65"
      />
      <path
        d="M2 12Q1 11 3 10L15 4Q16 3.5 17 4L29 10Q31 11 29 12L17 18Q16 19 15 18Z"
        fill="#438FFF"
        stroke="#1259BA"
        strokeWidth="1.65"
      />
      <path d="M29 12v9" fill="none" stroke="#1259BA" strokeWidth="1.65" />
    </Glyph>
  );
}
export function AudioWaveIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <rect
        x="2"
        y="12"
        width="4"
        height="8"
        rx="2"
        fill="#9476FF"
        stroke="#6343C4"
        strokeWidth="1.65"
      />
      <rect
        x="8"
        y="7.5"
        width="4"
        height="17"
        rx="2"
        fill="#E4DDFE"
        stroke="#6343C4"
        strokeWidth="1.65"
      />
      <rect
        x="14"
        y="3.5"
        width="4"
        height="25"
        rx="2"
        fill="#9476FF"
        stroke="#6343C4"
        strokeWidth="1.65"
      />
      <rect
        x="20"
        y="9"
        width="4"
        height="14"
        rx="2"
        fill="#E4DDFE"
        stroke="#6343C4"
        strokeWidth="1.65"
      />
      <rect
        x="26"
        y="12.5"
        width="4"
        height="7"
        rx="2"
        fill="#9476FF"
        stroke="#6343C4"
        strokeWidth="1.65"
      />
    </Glyph>
  );
}
export function CoinRefundIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <path
        d="M10 5A12 12 0 1 1 4 16"
        fill="none"
        stroke="#1259BA"
        strokeWidth="1.65"
      />
      <path d="M10 2v6H4" fill="none" stroke="#1259BA" strokeWidth="1.65" />
      <circle
        cx="16"
        cy="16"
        r="7"
        fill="#438FFF"
        stroke="#1259BA"
        strokeWidth="1.65"
      />
      <path d="M13 16h6" fill="none" stroke="#1259BA" strokeWidth="1.65" />
    </Glyph>
  );
}
export function CoinIncomeIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <rect
        x="3"
        y="4"
        width="26"
        height="24"
        rx="8"
        fill="#C1F4DC"
        stroke="#067453"
        strokeWidth="1.65"
      />
      <path
        d="M22 10 10 22m0-9v9h9"
        fill="none"
        stroke="#067453"
        strokeWidth="1.65"
      />
    </Glyph>
  );
}
export function CoinExpenseIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <rect
        x="3"
        y="4"
        width="26"
        height="24"
        rx="8"
        fill="#FFE1D0"
        stroke="#C94828"
        strokeWidth="1.65"
      />
      <path
        d="M10 22 22 10m-9 0h9v9"
        fill="none"
        stroke="#C94828"
        strokeWidth="1.65"
      />
    </Glyph>
  );
}
export function TipReceivedIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <g transform="translate(10 10) scale(0.53846) translate(-16 -16)">
        <circle
          cx="16"
          cy="16"
          r="13"
          fill="#FFBC28"
          stroke="#B86500"
          strokeWidth="1.65"
        />
        <path
          d="M14 12a3.6 3.6 0 1 0 .2 5M18 12a3.6 3.6 0 1 1-.2 5M9 21h14"
          fill="none"
          stroke="#B86500"
          strokeWidth="1.65"
        />
      </g>
      <path
        d="M26 4v11m-4-4 4 4 4-4"
        fill="none"
        stroke="#067453"
        strokeWidth="1.65"
      />
      <path
        d="M3 21h12q4 0 4 3l7-4q4-1 3 3l-10 6H8l-5-2Z"
        fill="#C1F4DC"
        stroke="#067453"
        strokeWidth="1.65"
      />
      <path d="M12 24h6" fill="none" stroke="#067453" strokeWidth="1.65" />
    </Glyph>
  );
}
export function TipSentIcon(props: IconProps) {
  return (
    <Glyph {...props}>
      <g transform="translate(10 10) scale(0.53846) translate(-16 -16)">
        <circle
          cx="16"
          cy="16"
          r="13"
          fill="#FFBC28"
          stroke="#B86500"
          strokeWidth="1.65"
        />
        <path
          d="M14 12a3.6 3.6 0 1 0 .2 5M18 12a3.6 3.6 0 1 1-.2 5M9 21h14"
          fill="none"
          stroke="#B86500"
          strokeWidth="1.65"
        />
      </g>
      <path
        d="M26 15V4m-4 4 4-4 4 4"
        fill="none"
        stroke="#C94828"
        strokeWidth="1.65"
      />
      <path
        d="M3 21h12q4 0 4 3l7-4q4-1 3 3l-10 6H8l-5-2Z"
        fill="#FFE1D0"
        stroke="#C94828"
        strokeWidth="1.65"
      />
      <path d="M12 24h6" fill="none" stroke="#C94828" strokeWidth="1.65" />
    </Glyph>
  );
}
export function BrandCoinIcon(props: IconProps) {
  const id = useId();
  return (
    <Glyph {...props}>
      <Gold id={id} />
      <g transform="translate(16 16) scale(1) translate(-16 -16)">
        <circle
          cx="16"
          cy="16"
          r="13"
          fill="#D57900"
          stroke="#D57900"
          strokeWidth="0.6"
          transform="translate(0 1.25)"
        />
        <circle
          cx="16"
          cy="16"
          r="13"
          fill={`url(#${id})`}
          stroke="#FFAD0D"
          strokeWidth="0.55"
        />
        <circle
          cx="16"
          cy="16"
          r="10.5"
          fill="#FFF0BA"
          stroke="#FFAD0D"
          strokeWidth="0.55"
        />
        <path
          d="M14 12a3.6 3.6 0 1 0 .2 5M18 12a3.6 3.6 0 1 1-.2 5M9 21h14"
          fill="none"
          stroke="#D57900"
          strokeWidth="1.65"
        />
        <path
          d="M6 11Q9 5 15 5"
          stroke="#fff"
          opacity=".82"
          strokeWidth="1.6"
        />
      </g>
    </Glyph>
  );
}
export function CoinStackIcon(props: IconProps) {
  const id = useId();
  return (
    <Glyph {...props}>
      <Gold id={id} />
      {[21, 14, 7].map((y) => (
        <g key={y} transform={`translate(0 ${y})`}>
          <path
            d="M4 0v4c0 6 24 6 24 0V0"
            fill="#D57900"
            stroke="#D57900"
            strokeWidth="0.6"
            transform="translate(0 1.25)"
          />
          <path
            d="M4 0v4c0 6 24 6 24 0V0"
            fill={`url(#${id})`}
            stroke="#FFAD0D"
            strokeWidth="0.55"
          />
          <ellipse
            cx="16"
            cy="0"
            rx="12"
            ry="4.4"
            fill="#FFF0BA"
            stroke="#FFAD0D"
            strokeWidth="0.55"
          />
          <path
            d="M7 0q2-2 8-2"
            stroke="#fff"
            opacity=".82"
            strokeWidth="1.6"
          />
        </g>
      ))}
    </Glyph>
  );
}
export function AwardMedalIcon(props: IconProps) {
  const id = useId();
  return (
    <Glyph {...props}>
      <Gold id={id} />
      <path
        d="m9 19-3 10 7-2 3-4 4 5 6 1-3-11"
        fill="#FFE1D0"
        stroke="#FF7952"
        strokeWidth="0.55"
      />
      <circle
        cx="16"
        cy="13"
        r="10"
        fill="#D57900"
        stroke="#D57900"
        strokeWidth="0.6"
        transform="translate(0 1.25)"
      />
      <circle
        cx="16"
        cy="13"
        r="10"
        fill={`url(#${id})`}
        stroke="#FFAD0D"
        strokeWidth="0.55"
      />
      <path stroke="white" strokeWidth="2.6" d="m11 13 3.5 3.5 6-7" />
      <path d="M9 10q2-5 8-5" stroke="#fff" opacity=".82" strokeWidth="1.6" />
    </Glyph>
  );
}
export function WalletCoins({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute aspect-[1.55] text-amber-500 ${className ?? ""}`}
    >
      <CoinStackIcon className="absolute bottom-[4%] right-[9%] h-auto w-[46%]" />
      <BrandCoinIcon className="absolute bottom-[1%] left-[9%] h-auto w-[54%] -rotate-[17deg] drop-shadow-[0_5px_4px_#b7671126]" />
      <svg
        viewBox="0 0 155 100"
        className="absolute inset-0 w-full fill-current"
      >
        <path d="M119 4Q120 12 126 13Q120 14 119 22Q118 14 112 13Q118 12 119 4M14 31Q15 36 19 37Q15 38 14 43Q13 38 9 37Q13 36 14 31" />
      </svg>
    </div>
  );
}
