export function RollCallLogo({ className = 'h-7 w-7 shrink-0' }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect width="512" height="512" rx="112" fill="#090b0f" />
      <rect
        x="16"
        y="16"
        width="480"
        height="480"
        rx="96"
        stroke="#27272a"
        strokeWidth="12"
      />
      <circle
        cx="256"
        cy="256"
        r="152"
        stroke="#10b981"
        strokeWidth="24"
        strokeOpacity="0.2"
      />
      <path
        d="M256 104 A152 152 0 1 1 104 256"
        stroke="#10b981"
        strokeWidth="24"
        strokeLinecap="round"
      />
      <path
        d="M172 262 L228 318 L344 196"
        stroke="#ffffff"
        strokeWidth="44"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}