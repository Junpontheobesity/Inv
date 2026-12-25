import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart'
import type { DashboardMovement } from '../types'
import {
  formatCompactNumber,
  getMovementChartPoints,
  getMovementTotals,
  getXAxisInterval,
  getYAxisMax,
  getYAxisWidth,
  stockMovementChartConfig,
} from './stockMovementChartUtils'

interface StockMovementChartProps {
  movement: DashboardMovement
}

export function StockMovementChart({ movement }: StockMovementChartProps) {
  const chartData = getMovementChartPoints(movement)
  const maximum = chartData.reduce(
    (currentMaximum, point) =>
      Math.max(currentMaximum, point.units_in, point.units_out),
    0,
  )
  const yAxisMax = getYAxisMax(maximum)
  const yAxisWidth = getYAxisWidth(maximum)
  const totals = getMovementTotals(movement)

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <dl
          aria-label="Stock movement period totals"
          className="grid grid-cols-3 gap-x-5 text-xs text-muted"
        >
          <div>
            <dt>Received</dt>
            <dd className="mt-0.5 text-sm font-semibold tabular-nums text-in-stock">
              {totals.received.toLocaleString()}
            </dd>
          </div>
          <div>
            <dt>Issued</dt>
            <dd className="mt-0.5 text-sm font-semibold tabular-nums text-secondary">
              {totals.issued.toLocaleString()}
            </dd>
          </div>
          <div>
            <dt>Net</dt>
            <dd className="mt-0.5 text-sm font-semibold tabular-nums text-foreground">
              {totals.net > 0
                ? `+${totals.net.toLocaleString()}`
                : totals.net.toLocaleString()}
            </dd>
          </div>
        </dl>
        <ul
          aria-label="Stock movement chart legend"
          className="ml-auto flex flex-wrap justify-end gap-x-5 gap-y-1 text-xs text-muted"
        >
          {Object.entries(stockMovementChartConfig).map(([key, config]) => (
            <li key={key} className="inline-flex items-center gap-2">
              <span
                aria-hidden="true"
                className="size-2 rounded-xs"
                style={{ backgroundColor: config.color }}
              />
              {config.label}
            </li>
          ))}
        </ul>
      </div>
      <ChartContainer
        config={stockMovementChartConfig}
        role="img"
        aria-label={`Stock movement for the last ${movement.period_days} days, showing units received and issued`}
        className="min-h-56 w-full min-w-0 flex-1"
      >
        <BarChart
          accessibilityLayer
          data={chartData}
          barGap={2}
          barCategoryGap={movement.period_days === 30 ? '18%' : '26%'}
          margin={{ top: 8, right: 8, left: 4, bottom: 0 }}
        >
          <CartesianGrid
            vertical={false}
            stroke="var(--color-border)"
            strokeDasharray="3 5"
          />
          <XAxis
            dataKey="bucket"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            interval={getXAxisInterval(movement.period_days)}
            tick={{ fontSize: 11, fill: 'var(--color-muted)' }}
          />
          <YAxis
            allowDecimals={false}
            domain={[0, yAxisMax]}
            tickLine={false}
            axisLine={false}
            tickMargin={4}
            width={yAxisWidth}
            tickFormatter={formatCompactNumber}
            tick={{ fontSize: 11, fill: 'var(--color-muted)' }}
            label={{
              value: 'Units',
              angle: -90,
              position: 'insideLeft',
              fill: 'var(--color-muted)',
            }}
          />
          <ChartTooltip
            cursor={{ fill: 'var(--color-surface-muted)', opacity: 0.45 }}
            content={
              <ChartTooltipContent className="border border-border bg-surface shadow-md" />
            }
          />
          <Bar
            dataKey="units_in"
            fill="var(--color-units_in)"
            radius={[3, 3, 0, 0]}
            maxBarSize={22}
          />
          <Bar
            dataKey="units_out"
            fill="var(--color-units_out)"
            radius={[3, 3, 0, 0]}
            maxBarSize={22}
          />
        </BarChart>
      </ChartContainer>
    </div>
  )
}
