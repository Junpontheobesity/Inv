interface SharkLogoMarkProps {
  className?: string
}

export function SharkLogoMark({ className }: SharkLogoMarkProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
    >
      <path d="M5 2C12 5 17 10 19.5 16L4 16L7 12Z" />
      <path d="M2.5 18.5H20.4L22 22H2Z" />
    </svg>
  )
}
