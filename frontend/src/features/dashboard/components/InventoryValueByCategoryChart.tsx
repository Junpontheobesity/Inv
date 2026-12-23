import { formatMoney } from '@/lib/formatters'
import type { DashboardCategoryValue } from '../types'
import {
  buildCategoryColorMap,
  calculateCategoryShares,
  getCategoryChartRows,
  getInventoryValueTotal,
} from './inventoryValueChartUtils'

interface InventoryValueByCategoryChartProps {
  categories: readonly DashboardCategoryValue[]
}

export function InventoryValueByCategoryChart({
  categories,
}: InventoryValueByCategoryChartProps) {
  const chartRows = getCategoryChartRows(categories)
  const categoryShares = calculateCategoryShares(chartRows)
  const categoryColors = buildCategoryColorMap(categories)
  const total = getInventoryValueTotal(categories)

  if (total <= 0) return null

  return (
    <div
      role="img"
      aria-label="Inventory value by category"
      className="min-w-0 space-y-4"
    >
      <div className="flex items-baseline justify-between gap-3 border-b border-border pb-3">
        <div>
          <p className="text-xs font-medium text-muted">Total at unit cost</p>
          <p className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-foreground">
            {formatMoney(total.toFixed(2))}
          </p>
        </div>
        <span className="text-xs text-muted">Highest to lowest</span>
      </div>

      <ul
        aria-label="Inventory value by category list"
        className="space-y-3.5"
      >
        {categoryShares.map((category) => {
          const barColor =
            categoryColors.get(category.category_name) ?? 'var(--color-primary)'
          return (
            <li key={category.category_id} className="min-w-0 space-y-1.5">
              <div className="flex min-w-0 items-baseline justify-between gap-3 text-[0.8125rem]">
                <span
                  className="truncate font-semibold text-foreground"
                  title={category.category_name}
                >
                  {category.category_name}
                </span>
                <span className="flex shrink-0 items-baseline gap-2 font-mono tabular-nums text-secondary">
                  <span className="font-medium text-foreground">
                    {formatMoney(category.value)}
                  </span>
                  <span className="text-xs text-muted">
                    {category.percentage.toFixed(1)}%
                  </span>
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-xs bg-surface-subtle">
                <div
                  className="h-full rounded-xs transition-[width] duration-200 motion-reduce:transition-none"
                  style={{
                    width: `${Math.max(category.percentage, 1)}%`,
                    backgroundColor: barColor,
                  }}
                />
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
