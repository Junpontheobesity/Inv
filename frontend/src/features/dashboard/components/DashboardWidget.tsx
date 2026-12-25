import { useId, type ReactNode } from 'react'
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/QueryState'
import { cn } from '@/lib/utils'

interface DashboardWidgetProps {
  title: string
  description?: string
  isLoading: boolean
  isError: boolean
  onRetry: () => void
  errorMessage: string
  isEmpty?: boolean
  emptyMessage?: string
  emptyIcon?: ReactNode
  footer?: ReactNode
  action?: ReactNode
  noPadding?: boolean
  className?: string
  children: ReactNode
}

export function DashboardWidget({
  title,
  description,
  isLoading,
  isError,
  onRetry,
  errorMessage,
  isEmpty = false,
  emptyMessage = 'No data available.',
  emptyIcon,
  footer,
  action,
  noPadding = false,
  className,
  children,
}: DashboardWidgetProps) {
  const headingId = `dashboard-widget-${useId().replaceAll(':', '')}`
  const showStateShell = isLoading || isError || isEmpty

  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        'flex h-full min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-xs',
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-subtle px-3.5 py-2.5">
        <div className="min-w-0">
          <h2
            id={headingId}
            className="text-[0.9375rem] font-semibold tracking-tight text-foreground"
          >
            {title}
          </h2>
          {description && (
            <p className="mt-0.5 text-xs text-muted">{description}</p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>

      <div
        className={cn(
          'flex min-w-0 flex-1 flex-col',
          showStateShell || !noPadding ? 'p-3.5' : '',
        )}
      >
        {isLoading ? (
          <LoadingState label={`Loading ${title.toLowerCase()}`} />
        ) : isError ? (
          <ErrorState
            message={errorMessage}
            onRetry={onRetry}
            retryLabel="Retry"
          />
        ) : isEmpty ? (
          <EmptyState message={emptyMessage} icon={emptyIcon} />
        ) : (
          children
        )}
      </div>

      {!showStateShell && footer && (
        <div className="border-t border-border bg-surface-subtle px-3.5 py-2">
          {footer}
        </div>
      )}
    </section>
  )
}
