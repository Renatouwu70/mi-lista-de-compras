interface LogoMarkProps {
  className?: string;
}

export function LogoMark({ className = 'w-9 h-9' }: LogoMarkProps) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="11" fill="#1B6B42" />
      <path
        d="M11 16.5H29L27.2 27.5C26.95 28.95 25.7 30 24.22 30H15.78C14.3 30 13.05 28.95 12.8 27.5L11 16.5Z"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M15.5 16.5L18 10.5M24.5 16.5L22 10.5"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M16.5 23L19 25.5L24 20.5"
        stroke="#A7F3D0"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
