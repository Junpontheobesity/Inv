import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      className={cn(
        'flex min-h-24 w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-sm text-foreground outline-none transition-colors placeholder:text-muted hover:border-border-hover focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:border-border disabled:bg-surface-muted disabled:text-secondary aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/15',
        className,
      )}
      {...props}
    />
  )
}
