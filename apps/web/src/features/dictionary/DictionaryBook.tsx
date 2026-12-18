export function DictionaryBook() {
  return (
    <svg
      className="mx-auto h-20 w-26 max-md:group-has-[form:focus-within]:hidden"
      viewBox="0 0 104 80"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="cover" x2="0" y2="1">
          <stop stopColor="#48adff" />
          <stop offset="1" stopColor="#0067db" />
        </linearGradient>
      </defs>
      <ellipse
        cx="52"
        cy="72"
        rx="34"
        ry="4"
        fill="var(--color-primary)"
        opacity=".09"
      />
      <path
        d="M8 25Q29 19 52 30Q74 19 96 25V65Q75 61 52 71Q28 61 8 65Z"
        fill="#094aaa"
        stroke="#094aaa"
        strokeLinejoin="round"
        strokeWidth="4"
      />
      <path
        d="M12 20Q32 16 52 27Q71 16 92 20V60Q73 56 52 67Q31 56 12 60Z"
        fill="#e4f3ff"
        stroke="#bddfff"
        strokeWidth="2"
      />
      <path
        d="M15 14Q36 13 52 25Q69 13 89 14V54Q71 53 52 64Q35 53 15 54Z"
        fill="url(#cover)"
      />
      <path d="M52 25V64" stroke="#0856b8" strokeWidth="2" />
      <path
        d="M24 27q10 0 19 5m-19 4q10 0 16 4m20-8q11-6 20-6m-20 15q9-5 15-5"
        stroke="white"
        opacity=".85"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M72 15l9-1v19l-4-3-5 4Z" fill="#ffbc4a" />
      <path d="M53 1q1 9 9 10-8 1-9 10-2-9-10-10 8-2 10-10" fill="#ffb733" />
    </svg>
  );
}
