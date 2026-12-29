import { useEffect, useRef } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { ErrorState, LoadingState } from '@/components/shared/QueryState'
import { isIdempotencyConflict } from '@/features/stock/errorMapper'
import { useReceiveStock } from '@/features/stock/hooks'
import { useRequestKey } from '@/features/stock/useRequestKey'
import { ApiError } from '@/lib/apiClient'
import { formatCurrency } from '@/lib/formatters'
import { PurchaseOrderReceiveForm } from '../components/PurchaseOrderReceiveForm'
import { usePurchaseOrder } from '../hooks'
import { outstandingQuantity } from '../utils'

export function PurchaseOrderReceivePage() {
  const { id } = useParams()
  const poId = id ? Number(id) : 0
  const navigate = useNavigate()
  const purchaseOrder = usePurchaseOrder(poId)
  const receive = useReceiveStock()
  const { requestKey, regenerateRequestKey } = useRequestKey()
  const hadIdempotencyConflictRef = useRef(false)
  const refetchPurchaseOrder = purchaseOrder.refetch

  useEffect(() => {
    return () => {
      // Do not regenerate requestKey while the user stays on the error screen;
      // navigating away naturally resets useRequestKey() on next visit, and
      // refetching ensures stale PO quantities are refreshed after a 409.
      if (hadIdempotencyConflictRef.current) {
        void refetchPurchaseOrder()
      }
    }
  }, [refetchPurchaseOrder])

  if (purchaseOrder.isLoading) {
    return (
      <section>
        <LoadingState label="Loading purchase order..." />
      </section>
    )
  }

  if (purchaseOrder.error || !purchaseOrder.data) {
    return (
      <section>
        <ErrorState
          message="The purchase order could not be loaded."
          onRetry={() => void purchaseOrder.refetch()}
        />
      </section>
    )
  }

  const po = purchaseOrder.data
  const openStatuses = po.status === 'ORDERED' || po.status === 'PARTIALLY_RECEIVED'
  const outstandingLines = po.lines.filter(
    (line) => outstandingQuantity(line) > 0,
  )
  if (!openStatuses || outstandingLines.length === 0) {
    return (
      <section className="space-y-4">
        <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
          Receive purchase order
        </h1>
        <p role="status" className="text-sm text-secondary">
          {openStatuses
            ? 'No outstanding quantities remain on this purchase order.'
            : 'This purchase order cannot receive stock.'}
        </p>
        <Link
          to={`/purchase-orders/${po.id}`}
          className="inline-flex h-10 items-center rounded-md border border-border-strong bg-surface px-4 text-sm font-medium text-foreground hover:bg-surface-hover"
        >
          Back to purchase order
        </Link>
      </section>
    )
  }

  return (
    <section className="space-y-4">
      <PageHeader
        title="Receive purchase order"
        description={po.supplier_name}
        backTo={`/purchase-orders/${po.id}`}
        backLabel={`Back to ${po.po_number}`}
        actions={<StatusBadge status={po.status} showDot />}
      />

      <dl className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="px-4 py-3">
          <dt className="text-xs font-semibold uppercase tracking-[0.05em] text-muted">
            Purchase order
          </dt>
          <dd className="mt-1 font-mono text-sm font-semibold text-foreground">
            {po.po_number}
          </dd>
        </div>
        <div className="px-4 py-3">
          <dt className="text-xs font-semibold uppercase tracking-[0.05em] text-muted">
            Supplier
          </dt>
          <dd className="mt-1 text-sm font-medium text-foreground">
            {po.supplier_name}
          </dd>
        </div>
        <div className="px-4 py-3">
          <dt className="text-xs font-semibold uppercase tracking-[0.05em] text-muted">
            Outstanding units
          </dt>
          <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-low-stock-inline">
            {po.outstanding_quantity}
          </dd>
        </div>
        <div className="px-4 py-3">
          <dt className="text-xs font-semibold uppercase tracking-[0.05em] text-muted">
            Order total
          </dt>
          <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-foreground">
            {formatCurrency(po.total_cost)}
          </dd>
        </div>
      </dl>

      <PurchaseOrderReceiveForm
        layout="page"
        outstandingLines={outstandingLines}
        receivePending={receive.isPending}
        onSubmit={async (lines) => {
          try {
            await receive.mutateAsync({
              po: po.id,
              request_key: requestKey,
              lines,
            })
          } catch (error) {
            hadIdempotencyConflictRef.current =
              error instanceof ApiError && isIdempotencyConflict(error)
            throw error
          }
          hadIdempotencyConflictRef.current = false
          regenerateRequestKey()
          toast.success('Stock received.')
          navigate(`/purchase-orders/${po.id}`)
        }}
      />
    </section>
  )
}
