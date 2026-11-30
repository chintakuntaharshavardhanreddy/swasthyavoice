interface BrandMarkProps {
  size?: number;
}

export function BrandMark({ size = 32 }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="36" height="36" rx="10" fill="#0369A1" />
      <path
        d="M18 8V28M8 18H28"
        stroke="#0EA5E9"
        strokeWidth="3.2"
        strokeLinecap="round"
        opacity="0.32"
      />
      <path
        d="M9.5 18H12.5L15 12L18 24L21 14L23.5 18H26.5"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="26.5" cy="18" r="1.6" fill="#2DD4BF" />
    </svg>
  );
}
