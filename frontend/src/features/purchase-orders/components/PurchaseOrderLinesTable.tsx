import { formatCurrency } from '@/lib/formatters'
import type { PurchaseOrderLine, PurchaseOrderStatus } from '../types'

interface PurchaseOrderLinesTableProps {
  lines: PurchaseOrderLine[]
  status: PurchaseOrderStatus
}

export function PurchaseOrderLinesTable({
  lines,
  status,
}: PurchaseOrderLinesTableProps) {
  const remainingLabel =
    status === 'DRAFT'
      ? 'Not received'
      : status === 'CANCELLED'
        ? 'Cancelled remainder'
        : 'Outstanding'

  return (
    <div className="space-y-2">
      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        <div className="flex items-center justify-between gap-2 border-b border-border bg-surface-subtle px-4 py-3">
          <h2 className="text-[0.9375rem] font-semibold text-foreground">
            Order lines
          </h2>
          <span className="font-mono text-xs tabular-nums text-muted">
            {lines.length} {lines.length === 1 ? 'line' : 'lines'}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[38rem] text-left text-sm">
            <thead className="border-b border-border bg-surface-subtle text-xs font-semibold uppercase tracking-[0.05em] text-muted">
              <tr>
                <th className="px-4 py-2.5">Product</th>
                <th className="px-4 py-2.5 text-right">Ordered</th>
                <th className="px-4 py-2.5 text-right">Received</th>
                <th className="px-4 py-2.5 text-right">{remainingLabel}</th>
                <th className="px-4 py-2.5 text-right">Unit cost</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line) => {
                const remaining = line.quantity_ordered - line.quantity_received
                const pct =
                  line.quantity_ordered > 0
                    ? Math.min(100, (line.quantity_received / line.quantity_ordered) * 100)
                    : 0
                return (
                  <tr key={line.id} className="border-b border-border last:border-0 hover:bg-surface-subtle">
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground">
                        Product {line.product}
                      </div>
                      <div className="mt-1.5 h-1.5 w-36 overflow-hidden rounded-full border border-border bg-surface-muted">
                        <div
                          className={`h-full rounded-full ${
                            remaining === 0
                              ? 'bg-in-stock-inline'
                              : line.quantity_received > 0
                                ? 'bg-low-stock-inline'
                                : 'bg-border-strong'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-foreground">
                      {line.quantity_ordered}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-in-stock-inline">
                      {line.quantity_received}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-foreground">
                      {remaining}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-secondary">
                      {formatCurrency(line.unit_cost)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
      {status === 'CANCELLED' && (
        <p className="text-xs text-muted">
          Any unreceived quantities were cancelled and are not expected.
        </p>
      )}
    </div>
  )
}
