interface TennisBallIconProps {
  className?: string;
}

export function TennisBallIcon({ className = "h-4 w-4" }: TennisBallIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle
        cx="12"
        cy="12"
        r="10"
        fill="#D8DF36"
        stroke="#163D2B"
        strokeWidth="1.75"
      />
      <path
        d="M5.4 5.4C8.4 8.2 8.4 15.8 5.4 18.6"
        stroke="#163D2B"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M18.6 5.4C15.6 8.2 15.6 15.8 18.6 18.6"
        stroke="#163D2B"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
