import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

type ButtonVariant = 'default' | 'outline' | 'ghost' | 'destructive'
type ButtonSize = 'default' | 'sm' | 'icon'

interface ButtonProps extends ComponentProps<'button'> {
  variant?: ButtonVariant
  size?: ButtonSize
}

const variants: Record<ButtonVariant, string> = {
  default: 'border border-transparent bg-primary text-white hover:bg-primary-hover active:bg-primary-hover',
  outline: 'border border-border-strong bg-surface text-foreground hover:bg-surface-hover active:bg-surface-hover',
  ghost: 'border border-transparent text-secondary hover:bg-surface-hover hover:text-foreground active:bg-surface-hover',
  destructive: 'border border-transparent bg-destructive text-white hover:bg-destructive-hover active:bg-destructive-hover',
}

const sizes: Record<ButtonSize, string> = {
  default: 'h-10 min-h-10 px-3 py-1.5',
  sm: 'h-10 min-h-10 px-2.5 text-xs',
  icon: 'size-10 min-h-10 min-w-10',
}

export function Button({
  className,
  variant = 'default',
  size = 'default',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium transition-[color,background-color,border-color,transform] duration-120 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 motion-reduce:transform-none motion-reduce:transition-none',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  )
}
