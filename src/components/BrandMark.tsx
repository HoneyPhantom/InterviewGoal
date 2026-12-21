export function BrandMark({
  compact = false,
}: {
  compact?: boolean;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <svg
        viewBox="0 0 64 64"
        fill="none"
        className={compact ? "h-8 w-8 shrink-0" : "h-9 w-9 shrink-0"}
        aria-hidden="true"
      >
        <path
          d="M32 8C18.745 8 8 18.745 8 32c0 4.86 1.444 9.383 3.928 13.164L9.2 54.4l9.65-2.64A23.88 23.88 0 0 0 32 56c13.255 0 24-10.745 24-24S45.255 8 32 8Z"
          stroke="#1557C0"
          strokeWidth="6"
          strokeLinejoin="round"
        />
        <circle cx="32" cy="32" r="12.5" stroke="#F2541B" strokeWidth="5.5" />
        <path
          d="M25 32.5 30.2 37.7 45.5 20.5"
          stroke="#0CA84B"
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="leading-tight">
        <div className="text-base font-extrabold tracking-tight">
          <span className="text-[#0A224E] dark:text-white">Interview</span>
          <span className="text-[#F2541B]">GOAL</span>
        </div>
        {!compact && (
          <div className="text-[10px] font-bold tracking-wider text-[#0CA84B]">
            INTERVIEW PREP APP
          </div>
        )}
      </div>
    </div>
  );
}
