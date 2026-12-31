interface BrandMarkProps {
  compact?: boolean;
  inverted?: boolean;
}

export function BrandMark({ compact = false, inverted = false }: BrandMarkProps) {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        width={compact ? 30 : 34}
        height={compact ? 30 : 34}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="36" height="36" rx="9" fill={inverted ? '#FFFFFF' : '#151C2C'} />
        <path
          d="M9 24.5L14.5 18.5L19.5 22L27 12.5"
          stroke="#E5B52D"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M22.5 12.5H27V17"
          stroke="#E5B52D"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className={`inline-flex items-baseline gap-1.5 font-extrabold tracking-tight leading-none ${
          compact ? 'text-base' : 'text-[19px]'
        } ${inverted ? 'text-white' : 'text-[#151C2C]'}`}
      >
        <span>SG</span>
        <span className="text-[#1765D1]">COMMERCE</span>
      </span>
    </span>
  );
}
