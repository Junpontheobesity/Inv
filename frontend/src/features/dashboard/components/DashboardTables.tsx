import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { PackageX, TriangleAlert } from 'lucide-react'
import { StatusBadge } from '@/components/shared/StatusBadge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatReasonCode,
  getDaysOverdue,
} from '@/lib/formatters'
import type { AuthRole } from '@/features/auth/types'
import type {
  DashboardLowStockProduct,
  DashboardOpenPurchaseOrder,
  DashboardRecentActivity,
} from '../types'

const DASHBOARD_ROW_LIMIT = 5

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
  const visibleRows = sortedRows.slice(0, DASHBOARD_ROW_LIMIT)

  return (
    <TableFrame label="Needs reorder">
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead>Product</TableHead>
          <TableHead className="whitespace-nowrap text-right">
            On hand / Reorder
          </TableHead>
          <TableHead className="whitespace-nowrap text-right">
            Shortfall
          </TableHead>
          <TableHead className="whitespace-nowrap text-right">
            On order
          </TableHead>
          <TableHead className="text-right">Action</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {visibleRows.map((product) => {
          const isOut = product.quantity_on_hand === 0

          return (
            <TableRow key={product.product_id}>
              <TableCell className="min-w-[11rem] max-w-[16rem]">
                <Link
                  to={`/products/${product.product_id}`}
                  className="block truncate font-semibold text-foreground underline-offset-4 hover:text-accent hover:underline focus-visible:rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  title={product.name}
                >
                  {product.name}
                </Link>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="inline-block rounded-sm border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-xs tabular-nums text-secondary">
                    {product.sku}
                  </span>
                  {isOut ? (
                    <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-out-of-stock">
                      <PackageX
                        className="size-3 shrink-0"
                        aria-hidden="true"
                      />
                      Out of stock
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-low-stock">
                      <TriangleAlert
                        className="size-3 shrink-0"
                        aria-hidden="true"
                      />
                      Low stock
                    </span>
                  )}
                </div>
              </TableCell>
              <TableCell className="whitespace-nowrap text-right tabular-nums">
                <span className="font-semibold text-foreground">
                  {product.quantity_on_hand.toLocaleString()}
                </span>
                <span className="text-muted">
                  {' '}/ {product.reorder_level.toLocaleString()}
                </span>
              </TableCell>
              <TableCell className="whitespace-nowrap text-right font-medium tabular-nums text-foreground">
                {product.shortfall.toLocaleString()}
              </TableCell>
              <TableCell className="whitespace-nowrap text-right tabular-nums">
                {product.on_order === 0 ? (
                  <span className="text-xs text-muted">0 · not ordered</span>
                ) : (
                  <span className="font-medium text-foreground">
                    {product.on_order.toLocaleString()}
                  </span>
                )}
              </TableCell>
              <TableCell className="whitespace-nowrap text-right">
                <Link
                  to={`/products/${product.product_id}`}
                  className="inline-flex h-10 items-center text-xs font-semibold text-accent underline-offset-4 hover:underline focus-visible:rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  View
                </Link>
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </TableFrame>
  )
}

export function OpenPurchaseOrdersTable({
  rows,
}: {
  rows: readonly DashboardOpenPurchaseOrder[]
}) {
  const visibleRows = rows.slice(0, DASHBOARD_ROW_LIMIT)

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
        {visibleRows.map((purchaseOrder) => {
          const daysOverdue = getDaysOverdue(purchaseOrder.expected_date)
          const receivable =
            purchaseOrder.status === 'ORDERED' ||
            purchaseOrder.status === 'PARTIALLY_RECEIVED'

          return (
            <TableRow key={purchaseOrder.id}>
              <TableCell>
                <Link
                  to={`/purchase-orders/${purchaseOrder.id}`}
                  className="font-mono text-sm font-semibold text-foreground underline-offset-4 hover:text-accent hover:underline focus-visible:rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {purchaseOrder.po_number}
                </Link>
                <span className="mt-0.5 block text-xs text-muted">
                  {purchaseOrder.supplier_name} ·{' '}
                  <span className="tabular-nums">
                    {purchaseOrder.outstanding_quantity.toLocaleString()}{' '}
                    {purchaseOrder.outstanding_quantity === 1 ? 'unit' : 'units'}
                  </span>
                </span>
              </TableCell>
              <TableCell>
                <StatusBadge status={purchaseOrder.status} />
              </TableCell>
              <TableCell>
                <span className="flex flex-wrap items-center gap-1.5 whitespace-nowrap text-sm tabular-nums text-foreground">
                  {formatDate(purchaseOrder.expected_date)}
                  {purchaseOrder.is_overdue && daysOverdue !== null && (
                    <span className="rounded-sm border border-out-of-stock-border bg-out-of-stock-bg px-1.5 py-0.5 text-xs font-semibold text-out-of-stock">
                      {daysOverdue} {daysOverdue === 1 ? 'day' : 'days'} overdue
                    </span>
                  )}
                </span>
              </TableCell>
              <TableCell className="whitespace-nowrap text-right font-medium tabular-nums text-foreground">
                {formatCurrency(purchaseOrder.outstanding_value)}
              </TableCell>
              <TableCell className="whitespace-nowrap text-right">
                <Link
                  to={
                    receivable
                      ? `/purchase-orders/${purchaseOrder.id}/receive`
                      : `/purchase-orders/${purchaseOrder.id}`
                  }
                  className="inline-flex h-10 items-center rounded-md border border-border-strong bg-surface px-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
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
      {rows.slice(0, DASHBOARD_ROW_LIMIT).map((activity) => {
        const isReceipt = activity.doc_type === 'RECEIPT'
        const isIssue = activity.doc_type === 'ISSUE'
        const isAdjustment = activity.doc_type === 'ADJUSTMENT'
        const directionClass = isReceipt
          ? 'text-in-stock'
          : isIssue
            ? 'text-secondary'
            : isAdjustment
              ? 'text-accent'
              : 'text-secondary'
        const formattedUnits = activity.units.toLocaleString()
        const units = isReceipt
          ? `+${formattedUnits}`
          : isIssue
            ? `-${formattedUnits}`
            : formattedUnits

        return (
          <li
            key={activity.id}
            className="flex items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-surface-subtle"
          >
            <div className="min-w-0 flex-1">
              <Link
                to={`/stock/documents/${activity.id}`}
                title={activity.product_name ?? activity.doc_number}
                className="block truncate text-sm font-semibold text-foreground underline-offset-4 hover:text-accent hover:underline focus-visible:rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {activity.product_name ?? activity.doc_number}
              </Link>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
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
                  {formatDateTime(activity.created_at)}
                </time>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
              <div className="flex w-[7.5rem] justify-end">
                <StatusBadge status={activity.doc_type} />
              </div>
              <span
                className={`w-11 text-right text-sm font-semibold tabular-nums ${directionClass}`}
              >
                {units}
              </span>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
