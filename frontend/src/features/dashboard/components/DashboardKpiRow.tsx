import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { SkeletonLines } from '@/components/shared/Skeleton'
import { Badge } from '@/components/ui/badge'
import { formatMoney, formatWholeDollar } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import type { DashboardSummary } from '../types'

interface DashboardKpiRowProps {
  data?: DashboardSummary
  isLoading: boolean
  isError: boolean
}

type KpiTone = 'neutral' | 'destructive' | 'warning' | 'success'

const toneAccent: Record<KpiTone, { border: string; value: string }> = {
  neutral: {
    border: 'border-t-primary',
    value: 'text-foreground',
  },
  destructive: {
    border: 'border-t-out-of-stock',
    value: 'text-out-of-stock-inline',
  },
  warning: {
    border: 'border-t-low-stock',
    value: 'text-low-stock-inline',
  },
  success: {
    border: 'border-t-in-stock',
    value: 'text-in-stock-inline',
  },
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
  const styles = toneAccent[tone]
  const card = (
    <article
      className={cn(
        'flex h-full min-w-0 flex-col justify-between border-t-[3px] bg-surface px-5 py-4 transition-colors hover:bg-background',
        styles.border,
      )}
    >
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
            className="mt-2.5 h-9"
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
              'mt-2 font-mono text-[1.75rem] font-semibold leading-none tracking-tight tabular-nums',
              isError ? 'text-muted text-xl' : styles.value,
            )}
          >
            {isError ? 'Unavailable' : value ?? '—'}
          </p>
        )}
      </div>

      {!isLoading && !isError && (subValue || footer) && (
        <div className="mt-2.5 space-y-1.5">
          {subValue && (
            <p className="text-[0.8125rem] tabular-nums text-secondary">
              {subValue}
            </p>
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
        className="block h-full focus-visible:relative focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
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
      className="grid min-w-0 grid-cols-1 divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x"
    >
      <div className="sm:border-b sm:border-r sm:border-border xl:border-b-0 xl:border-r-0">
        <KpiCell
          title="Out of stock"
          value={data ? String(data.out_of_stock_count) : undefined}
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
      </div>

      <div className="sm:border-b sm:border-border xl:border-b-0">
        <KpiCell
          title="Low stock"
          value={data ? String(data.low_stock_count) : undefined}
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
      </div>

      <div className="sm:border-r sm:border-border xl:border-r-0">
        <KpiCell
          title="Open purchase orders"
          value={data ? String(data.open_purchase_orders.count) : undefined}
          subValue={
            data
              ? `${formatMoney(data.open_purchase_orders.outstanding_value)} outstanding`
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
              <div className="flex items-center gap-2 text-xs">
                <div
                  role="progressbar"
                  aria-label={`${overdueCount} of ${data.open_purchase_orders.count} overdue purchase orders`}
                  aria-valuemin={0}
                  aria-valuemax={data.open_purchase_orders.count}
                  aria-valuenow={Math.min(
                    overdueCount,
                    data.open_purchase_orders.count,
                  )}
                  aria-valuetext={`${overdueCount} of ${data.open_purchase_orders.count} overdue`}
                  className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-subtle"
                >
                  <div
                    className="h-full rounded-full bg-out-of-stock-inline"
                    style={{
                      width: `${Math.min(
                        (overdueCount / data.open_purchase_orders.count) * 100,
                        100,
                      )}%`,
                    }}
                  />
                </div>
                <span className="shrink-0 tabular-nums text-muted">
                  {overdueCount} of {data.open_purchase_orders.count} overdue
                </span>
              </div>
            ) : undefined
          }
          isLoading={isLoading}
          isError={isError}
        />
      </div>

      <div>
        <KpiCell
          title="Inventory value"
          value={data ? formatWholeDollar(data.stock_value.cost) : undefined}
          subValue={
            data
              ? `retail ${formatWholeDollar(data.stock_value.retail)}`
              : undefined
          }
          tone="neutral"
          to={data ? '/products' : undefined}
          isLoading={isLoading}
          isError={isError}
        />
      </div>
    </div>
  )
}
