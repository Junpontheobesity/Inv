import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { PackageX, TriangleAlert } from 'lucide-react'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  formatDashboardDate,
  formatDashboardDateTime,
  formatMoney,
  formatReasonCode,
  getDaysOverdue,
} from '@/lib/formatters'
import type { AuthRole } from '@/features/auth/types'
import type {
  DashboardLowStockProduct,
  DashboardOpenPurchaseOrder,
  DashboardRecentActivity,
} from '../types'

interface DashboardTableProps {
  label: string
  children: ReactNode
}

function TableFrame({ label, children }: DashboardTableProps) {
  return (
    <div className="min-w-0 overflow-x-auto">
      <Table aria-label={label}>{children}</Table>
    </div>
  )
}

function getCoveragePercent(onHand: number, reorderLevel: number): number {
  if (onHand <= 0) return 0
  if (reorderLevel <= 0) return 100
  return Math.min(100, Math.round((onHand / reorderLevel) * 100))
}

export function NeedsReorderTable({
  rows,
}: {
  rows: readonly DashboardLowStockProduct[]
  role: AuthRole | null
}) {
  const sortedRows = [...rows].sort((left, right) => {
    const leftOutOfStock = left.quantity_on_hand === 0
    const rightOutOfStock = right.quantity_on_hand === 0
    if (leftOutOfStock !== rightOutOfStock) {
      return leftOutOfStock ? -1 : 1
    }
    return (
      right.shortfall - left.shortfall ||
      left.sku.localeCompare(right.sku)
    )
  })
  const [showAll, setShowAll] = useState(false)
  const visibleRows = showAll ? sortedRows : sortedRows.slice(0, 8)

  return (
    <div>
      <TableFrame label="Needs reorder">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Product</TableHead>
            <TableHead className="text-right">Coverage (on hand / reorder)</TableHead>
            <TableHead className="text-right">Shortfall</TableHead>
            <TableHead className="text-right">On order</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {visibleRows.map((product) => {
            const isOut = product.quantity_on_hand === 0
            const coveragePercent = getCoveragePercent(
              product.quantity_on_hand,
              product.reorder_level,
            )

            return (
              <TableRow key={product.product_id}>
                <TableCell>
                  <Link
                    to={`/products/${product.product_id}`}
                    className="font-semibold text-foreground underline-offset-4 hover:text-accent hover:underline focus-visible:rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {product.name}
                  </Link>
                  <div className="mt-1">
                    <span className="inline-block rounded-sm border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-xs tabular-nums text-secondary">
                      {product.sku}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="text-right">
                  <div className="inline-flex items-center justify-end gap-2.5">
                    <span
                      aria-hidden="true"
                      className="hidden h-1.5 w-16 overflow-hidden rounded-full border border-border bg-surface-subtle sm:block"
                    >
                      <span
                        className={`block h-full rounded-full ${
                          isOut ? 'bg-out-of-stock-inline' : 'bg-low-stock-inline'
                        }`}
                        style={{ width: `${coveragePercent}%` }}
                      />
                    </span>
                    <span
                      className={`font-mono text-sm font-semibold tabular-nums ${
                        isOut ? 'text-out-of-stock-inline' : 'text-low-stock-inline'
                      }`}
                    >
                      {product.quantity_on_hand}
                      <span className="font-normal text-muted">
                        {' '}/ {product.reorder_level}
                      </span>
                    </span>
                  </div>
                </TableCell>
                <TableCell className="text-right font-mono font-semibold tabular-nums text-out-of-stock-inline">
                  {product.shortfall}
                </TableCell>
                <TableCell
                  className={`text-right font-mono tabular-nums ${
                    product.on_order === 0
                      ? 'font-semibold text-out-of-stock-inline'
                      : 'text-foreground'
                  }`}
                >
                  {product.on_order === 0 ? (
                    <span className="inline-flex flex-col items-end gap-0.5">
                      <span>0</span>
                      <span className="font-sans text-xs font-medium text-out-of-stock">
                        not ordered
                      </span>
                    </span>
                  ) : (
                    product.on_order
                  )}
                </TableCell>
                <TableCell>
                  {isOut ? (
                    <Badge variant="out-of-stock" className="whitespace-nowrap">
                      <PackageX className="mr-1 size-3 shrink-0" aria-hidden="true" />
                      Out
                    </Badge>
                  ) : (
                    <Badge variant="low-stock" className="whitespace-nowrap">
                      <TriangleAlert
                        className="mr-1 size-3 shrink-0"
                        aria-hidden="true"
                      />
                      Low
                    </Badge>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <Link
                    to={`/products/${product.product_id}`}
                    className="text-xs font-semibold text-accent underline-offset-4 hover:underline focus-visible:rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    View
                  </Link>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </TableFrame>
      {!showAll && rows.length > 8 && (
        <div className="border-t border-border px-4 py-2.5">
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className="text-xs font-semibold text-accent underline-offset-4 hover:underline focus-visible:rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Show all {rows.length}
          </button>
        </div>
      )}
    </div>
  )
}

export function OpenPurchaseOrdersTable({
  rows,
}: {
  rows: readonly DashboardOpenPurchaseOrder[]
}) {
  return (
    <TableFrame label="Open purchase orders">
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead>PO / Supplier</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Expected</TableHead>
          <TableHead className="text-right">Value</TableHead>
          <TableHead className="text-right">Action</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((purchaseOrder) => {
          const daysOverdue = getDaysOverdue(purchaseOrder.expected_date)
          const receivable =
            purchaseOrder.status === 'ORDERED' ||
            purchaseOrder.status === 'PARTIALLY_RECEIVED'

          return (
            <TableRow key={purchaseOrder.id}>
              <TableCell>
                <Link
                  to={`/purchase-orders/${purchaseOrder.id}`}
                  className="font-mono text-[0.8125rem] font-semibold text-foreground underline-offset-4 hover:text-accent hover:underline focus-visible:rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {purchaseOrder.po_number}
                </Link>
                <span className="mt-0.5 block text-xs text-muted">
                  {purchaseOrder.supplier_name} ·{' '}
                  <span className="tabular-nums">
                    {purchaseOrder.outstanding_quantity}{' '}
                    {purchaseOrder.outstanding_quantity === 1 ? 'unit' : 'units'}
                  </span>
                </span>
              </TableCell>
              <TableCell>
                <StatusBadge status={purchaseOrder.status} showDot />
              </TableCell>
              <TableCell>
                <span className="flex flex-wrap items-center gap-1.5 whitespace-nowrap text-sm tabular-nums text-foreground">
                  {formatDashboardDate(purchaseOrder.expected_date)}
                  {purchaseOrder.is_overdue && daysOverdue !== null && (
                    <span className="rounded-sm border border-out-of-stock-border bg-out-of-stock-bg px-1.5 py-0.5 text-xs font-semibold text-out-of-stock">
                      {daysOverdue} {daysOverdue === 1 ? 'day' : 'days'} overdue
                    </span>
                  )}
                </span>
              </TableCell>
              <TableCell className="text-right font-mono font-medium tabular-nums">
                {formatMoney(purchaseOrder.outstanding_value)}
              </TableCell>
              <TableCell className="text-right">
                <Link
                  to={
                    receivable
                      ? `/purchase-orders/${purchaseOrder.id}/receive`
                      : `/purchase-orders/${purchaseOrder.id}`
                  }
                  className="inline-flex h-8 items-center rounded-md border border-border-strong bg-surface px-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {receivable ? 'Receive' : 'View'}
                </Link>
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </TableFrame>
  )
}

export function RecentActivityTimeline({
  rows,
}: {
  rows: readonly DashboardRecentActivity[]
}) {
  return (
    <ol
      aria-label="Recent inventory activity"
      className="divide-y divide-border"
    >
      {rows.slice(0, 6).map((activity) => {
        const isReceipt = activity.doc_type === 'RECEIPT'
        const isIssue = activity.doc_type === 'ISSUE'
        const isAdjustment = activity.doc_type === 'ADJUSTMENT'
        const directionClass = isReceipt
          ? 'text-in-stock'
          : isIssue
            ? 'text-foreground'
            : isAdjustment
              ? 'text-accent'
              : 'text-secondary'
        const units = isReceipt
          ? `+${activity.units}`
          : isIssue
            ? `-${activity.units}`
            : String(activity.units)

        return (
          <li
            key={activity.id}
            className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-background"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={`/stock/documents/${activity.id}`}
                  className="truncate text-sm font-semibold text-foreground underline-offset-4 hover:text-accent hover:underline focus-visible:rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {activity.product_name ?? activity.doc_number}
                </Link>
                <StatusBadge status={activity.doc_type} />
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted">
                <Link
                  to={`/stock/documents/${activity.id}`}
                  className="font-mono underline-offset-4 hover:text-foreground hover:underline"
                >
                  {activity.doc_number}
                </Link>
                {activity.reason_code && (
                  <span>{formatReasonCode(activity.reason_code)}</span>
                )}
                <span>{activity.created_by}</span>
                <time dateTime={activity.created_at} className="tabular-nums">
                  {formatDashboardDateTime(activity.created_at)}
                </time>
              </div>
            </div>
            <span
              className={`shrink-0 font-mono text-sm font-semibold tabular-nums ${directionClass}`}
            >
              {units}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
