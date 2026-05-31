export function Logo({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 22 22"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <rect width="22" height="22" rx="6" fill="#6366F1" />
      <path
        d="M4.5 15.5 L8.5 11.5 L12 13 L18 5.5"
        stroke="white"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="5.5" r="2" fill="white" />
    </svg>
  );
}
