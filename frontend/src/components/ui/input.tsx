import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export function Input({ className, type = 'text', ...props }: ComponentProps<'input'>) {
  return (
    <input
      type={type}
      className={cn(
        'flex h-10 min-h-10 w-full rounded-md border border-border-strong bg-surface px-2.5 py-1.5 text-sm text-foreground outline-none transition-colors placeholder:text-muted hover:border-border-hover focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:border-border disabled:bg-surface-muted disabled:text-secondary aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/15',
        className,
      )}
      {...props}
    />
  )
}
