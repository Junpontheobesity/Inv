import { Link } from 'react-router-dom'
import { getDaysOverdue } from '@/lib/formatters'
import type { DashboardOpenPurchaseOrder, DashboardSummary } from '../types'

interface DashboardAttentionBannerProps {
  summary: DashboardSummary
  openPurchaseOrders?: readonly DashboardOpenPurchaseOrder[]
}

export function DashboardAttentionBanner({
  summary,
  openPurchaseOrders = [],
}: DashboardAttentionBannerProps) {
  const overduePurchaseOrders = openPurchaseOrders.filter(
    (purchaseOrder) => purchaseOrder.is_overdue,
  )
  const overdueCount = summary.alert_counts.overdue_purchase_orders
  const singleOverduePurchaseOrder =
    overdueCount === 1 ? overduePurchaseOrders[0] : undefined
  const singleOverdueDays = getDaysOverdue(
    singleOverduePurchaseOrder?.expected_date ?? null,
  )

  const hasCritical = summary.out_of_stock_count > 0 || overdueCount > 0
  const hasLowOnly = !hasCritical && summary.low_stock_count > 0

  return (
    <div
      aria-label="Inventory attention summary"
      className={`flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 rounded-lg border border-l-4 px-3.5 py-2.5 text-sm ${
        hasCritical
          ? 'border-out-of-stock-border border-l-out-of-stock-inline bg-out-of-stock-bg text-out-of-stock'
          : hasLowOnly
            ? 'border-low-stock-border border-l-low-stock-inline bg-low-stock-bg text-low-stock'
            : 'border-in-stock-border border-l-in-stock-inline bg-in-stock-bg text-in-stock'
      }`}
    >
      {summary.out_of_stock_count === 0 &&
      summary.low_stock_count === 0 &&
      overdueCount === 0 ? (
        <span className="font-semibold">All stocked, no overdue POs</span>
      ) : (
        <>
          <span className="font-semibold">Action required:</span>
          {summary.out_of_stock_count > 0 && (
            <Link
              to="/products?out_of_stock=true"
              className="font-semibold tabular-nums underline underline-offset-2 focus-visible:rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {summary.out_of_stock_count} out of stock
            </Link>
          )}
          {summary.low_stock_count > 0 && (
            <>
              {summary.out_of_stock_count > 0 && <span aria-hidden="true">·</span>}
              <Link
                to="/products?low_stock=true"
                className="font-semibold tabular-nums underline underline-offset-2 focus-visible:rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {summary.low_stock_count} low stock
              </Link>
            </>
          )}
          {overdueCount > 0 && (
            <>
              {(summary.out_of_stock_count > 0 || summary.low_stock_count > 0) && (
                <span aria-hidden="true">·</span>
              )}
              {overdueCount === 1 &&
              singleOverduePurchaseOrder &&
              singleOverdueDays ? (
                <Link
                  to={`/purchase-orders/${singleOverduePurchaseOrder.id}`}
                  className="font-mono text-[0.8125rem] font-semibold underline underline-offset-2 focus-visible:rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {singleOverduePurchaseOrder.po_number} {singleOverdueDays} days
                  overdue
                </Link>
              ) : (
                <Link
                  to="/purchase-orders"
                  className="font-semibold tabular-nums underline underline-offset-2 focus-visible:rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {overdueCount === 1
                    ? '1 overdue purchase order'
                    : `${overdueCount} POs overdue`}
                </Link>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}
