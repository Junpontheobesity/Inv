import { useState } from 'react'
import { formatCurrency } from '@/lib/formatters'
import type { DashboardCategoryValue } from '../types'
import {
  getDisplayCategoryRows,
  getInventoryValueTotal,
  TOP_CATEGORY_LIMIT,
} from './inventoryValueChartUtils'

interface InventoryValueByCategoryChartProps {
  categories: readonly DashboardCategoryValue[]
}

export function InventoryValueByCategoryChart({
  categories,
}: InventoryValueByCategoryChartProps) {
  const [showAll, setShowAll] = useState(false)
  const total = getInventoryValueTotal(categories)

  if (total <= 0) return null

  const hasMore = categories.length > TOP_CATEGORY_LIMIT
  const categoryShares = getDisplayCategoryRows(categories, showAll)

  return (
    <div
      role="img"
      aria-label="Inventory value by category"
      className="flex min-w-0 flex-1 flex-col justify-between gap-3"
    >
      <ul aria-label="Inventory value by category list" className="space-y-3">
        {categoryShares.map((category) => {
          const isOther = category.otherCount !== undefined
          const displayLabel = isOther
            ? `Other (${category.otherCount})`
            : category.category_name

          return (
            <li key={category.category_id} className="min-w-0 space-y-1.5">
              <div className="flex min-w-0 items-baseline justify-between gap-3 text-sm">
                <span
                  className={
                    isOther
                      ? 'truncate font-medium text-secondary'
                      : 'truncate font-semibold text-foreground'
                  }
                  title={displayLabel}
                >
                  {displayLabel}
                </span>
                <span className="flex shrink-0 items-baseline gap-2 tabular-nums text-secondary">
                  <span className="font-medium text-foreground">
                    {formatCurrency(category.value)}
                  </span>
                  <span className="w-11 text-right text-xs text-muted">
                    {category.percentage.toFixed(1)}%
                  </span>
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-xs bg-surface-subtle">
                <div
                  className="h-full rounded-xs bg-primary transition-[width] duration-200 motion-reduce:transition-none"
                  style={{
                    width: `${Math.max(category.percentage, 1)}%`,
                  }}
                />
              </div>
            </li>
          )
        })}
      </ul>

      {hasMore && (
        <div className="border-t border-border pt-2">
          <button
            type="button"
            aria-expanded={showAll}
            onClick={() => setShowAll((current) => !current)}
            className="text-xs font-semibold text-accent underline-offset-4 hover:underline focus-visible:rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {showAll
              ? `Show top ${TOP_CATEGORY_LIMIT}`
              : `Show all (${categories.length})`}
          </button>
        </div>
      )}
    </div>
  )
}
