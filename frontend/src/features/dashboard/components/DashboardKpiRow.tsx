import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { SkeletonLines } from '@/components/shared/Skeleton'
import { Badge } from '@/components/ui/badge'
import { formatCurrency } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import type { DashboardSummary } from '../types'

interface DashboardKpiRowProps {
  data?: DashboardSummary
  isLoading: boolean
  isError: boolean
}

type KpiTone = 'neutral' | 'destructive' | 'warning' | 'success'

const toneValueClass: Record<KpiTone, string> = {
  neutral: 'text-foreground',
  destructive: 'text-out-of-stock-inline',
  warning: 'text-low-stock',
  success: 'text-in-stock',
}

interface KpiCellProps {
  title: string
  value?: string
  subValue?: string
  tone: KpiTone
  to?: string
  badge?: ReactNode
  footer?: ReactNode
  isLoading: boolean
  isError: boolean
}

function KpiCell({
  title,
  value,
  subValue,
  tone,
  to,
  badge,
  footer,
  isLoading,
  isError,
}: KpiCellProps) {
  const card = (
    <article className="flex h-full min-w-0 flex-col justify-between rounded-lg border border-border bg-surface px-3.5 py-2.5 shadow-xs transition-colors hover:bg-surface-subtle">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-[0.05em] text-muted">
            {title}
          </h2>
          {badge && !isLoading && !isError && (
            <div className="shrink-0">{badge}</div>
          )}
        </div>

        {isLoading ? (
          <div
            role="status"
            aria-busy="true"
            aria-label={`Loading ${title}`}
            className="mt-1.5 h-7"
          >
            <SkeletonLines
              label={`Loading ${title}`}
              className="w-full"
              decorative
            />
          </div>
        ) : (
          <p
            className={cn(
              'content-fade mt-1 text-[1.65rem] font-semibold leading-none tracking-tight tabular-nums',
              isError ? 'text-xl text-muted' : toneValueClass[tone],
            )}
          >
            {isError ? 'Unavailable' : value ?? '—'}
          </p>
        )}
      </div>

      {!isLoading && !isError && (subValue || footer) && (
        <div className="content-fade mt-1.5 space-y-0.5">
          {subValue && (
            <p className="text-sm tabular-nums text-secondary">{subValue}</p>
          )}
          {footer}
        </div>
      )}
    </article>
  )

  if (to && !isLoading && !isError) {
    return (
      <Link
        to={to}
        className="block h-full min-w-0 rounded-lg focus-visible:relative focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        {card}
      </Link>
    )
  }

  return card
}

export function DashboardKpiRow({
  data,
  isLoading,
  isError,
}: DashboardKpiRowProps) {
  const overdueCount = data?.alert_counts.overdue_purchase_orders ?? 0

  return (
    <div
      role="group"
      aria-label="Inventory key performance indicators"
      className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4"
    >
      <KpiCell
        title="Out of stock"
        value={data ? data.out_of_stock_count.toLocaleString() : undefined}
        subValue={
          data
            ? data.out_of_stock_count > 0
              ? 'needs reorder'
              : 'All stocked'
            : undefined
        }
        tone={data?.out_of_stock_count === 0 ? 'success' : 'destructive'}
        to={data ? '/products?out_of_stock=true' : undefined}
        isLoading={isLoading}
        isError={isError}
      />

      <KpiCell
        title="Low stock"
        value={data ? data.low_stock_count.toLocaleString() : undefined}
        subValue={
          data
            ? data.low_stock_count > 0
              ? 'at or below reorder level'
              : 'All stocked'
            : undefined
        }
        tone={data?.low_stock_count === 0 ? 'success' : 'warning'}
        to={data ? '/products?low_stock=true' : undefined}
        isLoading={isLoading}
        isError={isError}
      />

      <KpiCell
        title="Open purchase orders"
        value={
          data ? data.open_purchase_orders.count.toLocaleString() : undefined
        }
        subValue={
          data
            ? `${formatCurrency(data.open_purchase_orders.outstanding_value, 0)} outstanding`
            : undefined
        }
        tone="neutral"
        to={data ? '/purchase-orders' : undefined}
        badge={
          data && overdueCount > 0 ? (
            <Badge variant="out-of-stock">{overdueCount} overdue</Badge>
          ) : undefined
        }
        footer={
          data && data.open_purchase_orders.count > 0 ? (
            <p className="text-xs tabular-nums text-muted">
              {overdueCount} of {data.open_purchase_orders.count} overdue
            </p>
          ) : undefined
        }
        isLoading={isLoading}
        isError={isError}
      />

      <KpiCell
        title="Inventory value"
        value={data ? formatCurrency(data.stock_value.cost, 0) : undefined}
        subValue={
          data
            ? `retail ${formatCurrency(data.stock_value.retail, 0)}`
            : undefined
        }
        tone="neutral"
        to={data ? '/products' : undefined}
        isLoading={isLoading}
        isError={isError}
      />
    </div>
  )
}
