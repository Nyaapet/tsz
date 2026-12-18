export function InvitationArt() {
  return (
    <svg
      viewBox="0 0 260 195"
      className="pointer-events-none absolute top-1 right-2 -z-10 w-24 min-[370px]:w-28 sm:top-2 sm:right-6 sm:w-48 md:w-56"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="invite-envelope" x2="0" y2="1">
          <stop stopColor="#72bbff" />
          <stop offset="1" stopColor="#1473e2" />
        </linearGradient>
        <linearGradient id="invite-note" x2=".5" y2="1">
          <stop stopColor="#fff" />
          <stop offset="1" stopColor="#d2e9ff" />
        </linearGradient>
      </defs>
      <ellipse cx="137" cy="165" rx="79" ry="9" fill="#177ced" opacity=".09" />
      <path
        d="M14 113C53 131 59 88 26 90S63 147 120 89"
        fill="none"
        stroke="#56a5fb"
        strokeWidth="1.6"
        strokeDasharray="4 5"
      />
      <g transform="rotate(-9 138 98)">
        <path
          d="M64 78 122 34Q132 26 142 34L201 78V145Q201 156 190 156H75Q64 156 64 145Z"
          fill="#2674d5"
        />
        <rect
          x="80"
          y="45"
          width="104"
          height="91"
          rx="10"
          fill="url(#invite-note)"
          stroke="#a3cfff"
          strokeWidth="2"
        />
        <path
          d="M119 70a13 13 0 0 1 23 0c11-12 27 4 16 16l-17 16-19-16q-8-8-3-16"
          fill="#4599f8"
          transform="translate(-6 0)"
        />
        <path
          d="M64 78 131 121 201 78V146Q201 156 190 156H75Q64 156 64 146Z"
          fill="url(#invite-envelope)"
        />
        <path
          d="M66 152 120 112Q132 103 145 112L199 152Q195 157 187 157H76Q69 157 66 152"
          fill="#469af4"
        />
        <path
          d="M66 152 120 112Q132 103 145 112L199 152"
          stroke="#97ceff"
          strokeWidth="1.5"
          fill="none"
        />
      </g>
      <path
        d="m49 32 3 10 10 3-10 3-3 10-3-10-10-3 10-3Zm165 77 4 12 12 4-12 4-4 12-4-12-12-4 12-4Z"
        fill="#ffb936"
      />
      <g transform="translate(184 30) rotate(-14)">
        <path d="M0 9 48 0 28 34 19 21" fill="#82c6ff" />
        <path d="M14 16 48 0 19 21 13 28" fill="#126ecb" />
        <path d="M19 21 48 0 28 34" fill="#348bff" />
      </g>
    </svg>
  );
}
