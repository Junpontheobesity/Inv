interface SharkLogoMarkProps {
  className?: string
}

export function SharkLogoMark({ className }: SharkLogoMarkProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className={className}
    >
      <path
        d="M16.5 7.5H10.5C8.84 7.5 7.5 8.62 7.5 10C7.5 11.38 8.84 12.2 10.5 12.2H13.5C15.16 12.2 16.5 13.02 16.5 14.4C16.5 15.78 15.16 16.9 13.5 16.9H7.5"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="17.5" cy="7.5" r="1.35" fill="currentColor" opacity="0.85" />
    </svg>
  )
}
