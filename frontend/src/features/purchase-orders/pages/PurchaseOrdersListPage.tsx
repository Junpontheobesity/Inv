import { PackagePlus, Plus } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { DataTable, type DataTableColumn } from '@/components/shared/DataTable'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { formatCurrency } from '@/lib/formatters'
import { cn, positivePage } from '@/lib/utils'
import { useAuth } from '@/features/auth/useAuth'
import { useAllSuppliers } from '@/features/suppliers/hooks'
import { usePurchaseOrders } from '../hooks'
import type { PurchaseOrder, PurchaseOrderStatus } from '../types'

const statuses: readonly PurchaseOrderStatus[] = [
  'DRAFT',
  'ORDERED',
  'PARTIALLY_RECEIVED',
  'RECEIVED',
  'CANCELLED',
]

const statusLabels: Record<PurchaseOrderStatus, string> = {
  DRAFT: 'Draft',
  ORDERED: 'Ordered',
  PARTIALLY_RECEIVED: 'Partial',
  RECEIVED: 'Received',
  CANCELLED: 'Cancelled',
}

function canReceivePurchaseOrder(purchaseOrder: PurchaseOrder): boolean {
  return (
    (purchaseOrder.status === 'ORDERED' ||
      purchaseOrder.status === 'PARTIALLY_RECEIVED') &&
    purchaseOrder.outstanding_quantity > 0
  )
}

export function PurchaseOrdersListPage() {
  const { role } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const page = positivePage(searchParams.get('page'))
  const pageSize = 20
  const statusParam = searchParams.get('status')
  const status = statuses.includes(statusParam as PurchaseOrderStatus)
    ? (statusParam as PurchaseOrderStatus)
    : undefined
  const supplierParam = searchParams.get('supplier')
  const supplier =
    supplierParam && /^\d+$/.test(supplierParam)
      ? Number(supplierParam)
      : undefined
  const purchaseOrders = usePurchaseOrders({
    page,
    page_size: pageSize,
    status,
    supplier,
  })
  const suppliers = useAllSuppliers()
  const supplierList = suppliers.data ?? []
  const hasSelectedSupplierOption =
    supplierParam !== null &&
    supplierParam !== '' &&
    supplierList.some((item) => String(item.id) === supplierParam)
  const fallbackSupplierName =
    supplier !== undefined
      ? purchaseOrders.data?.results.find((po) => po.supplier === supplier)
          ?.supplier_name ?? `Supplier #${supplier}`
      : null

  function updateParam(key: string, value: string) {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value)
    else next.delete(key)
    next.delete('page')
    setSearchParams(next)
  }

  const columns: readonly DataTableColumn<PurchaseOrder>[] = [
    {
      id: 'po_number',
      header: 'PO number',
      cell: (purchaseOrder) => (
        <Link
          to={`/purchase-orders/${purchaseOrder.id}`}
          className="font-mono text-xs font-semibold text-foreground underline-offset-4 transition-colors hover:text-primary hover:underline"
        >
          {purchaseOrder.po_number}
        </Link>
      ),
    },
    {
      id: 'supplier',
      header: 'Supplier',
      cell: (purchaseOrder) => (
        <span className="font-medium text-foreground">
          {purchaseOrder.supplier_name}
        </span>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      cell: (purchaseOrder) => (
        <StatusBadge status={purchaseOrder.status} showDot />
      ),
    },
    {
      id: 'order_date',
      header: 'Order date',
      cell: (purchaseOrder) => (
        <span className="font-mono text-xs tabular-nums text-secondary">
          {purchaseOrder.order_date || '—'}
        </span>
      ),
    },
    {
      id: 'expected_date',
      header: 'Expected',
      cell: (purchaseOrder) => (
        <span className="font-mono text-xs tabular-nums text-secondary">
          {purchaseOrder.expected_date || '—'}
        </span>
      ),
    },
    {
      id: 'lines',
      header: 'Lines',
      align: 'right',
      cell: (purchaseOrder) => (
        <span className="font-mono text-sm tabular-nums text-secondary">
          {purchaseOrder.line_count}
        </span>
      ),
    },
    {
      id: 'outstanding_quantity',
      header: 'Outstanding',
      align: 'right',
      cell: (purchaseOrder) => (
        <span
          className={cn(
            'font-mono text-sm font-semibold tabular-nums',
            canReceivePurchaseOrder(purchaseOrder)
              ? 'text-low-stock-inline'
              : 'text-foreground',
          )}
        >
          {purchaseOrder.outstanding_quantity}
        </span>
      ),
    },
    {
      id: 'total_cost',
      header: 'Total cost',
      align: 'right',
      cell: (purchaseOrder) => (
        <span className="font-mono text-sm font-medium tabular-nums text-foreground">
          {formatCurrency(purchaseOrder.total_cost)}
        </span>
      ),
    },
    {
      id: 'actions',
      header: 'Action',
      align: 'right',
      stickyRight: true,
      cellClassName: 'whitespace-nowrap',
      cell: (purchaseOrder) =>
        canReceivePurchaseOrder(purchaseOrder) ? (
          <Link
            to={`/purchase-orders/${purchaseOrder.id}/receive`}
            aria-label={`Receive ${purchaseOrder.po_number}`}
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md bg-primary px-2.5 text-xs font-semibold text-white transition-[background-color,transform] duration-120 ease-out hover:bg-primary-hover active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transform-none motion-reduce:transition-none"
          >
            <PackagePlus aria-hidden="true" className="size-3.5 shrink-0" />
            Receive
          </Link>
        ) : (
          <span className="text-xs text-muted">—</span>
        ),
    },
  ]

  return (
    <section className="space-y-4">
      <PageHeader
        title="Purchase orders"
        description="Supplier orders from draft through receipt and cancellation."
        actions={
          role === 'admin' ? (
            <Link
              to="/purchase-orders/new"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-primary px-3.5 text-sm font-medium text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <Plus aria-hidden="true" className="size-4" />
              New purchase order
            </Link>
          ) : undefined
        }
      />

      <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3.5 lg:flex-row lg:flex-wrap lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <span className="block text-xs font-semibold text-secondary">
            Status
          </span>
          <div
            role="group"
            aria-label="Filter by status"
            className="inline-flex flex-wrap gap-0.5 rounded-md border border-border bg-surface-muted p-0.5"
          >
            <button
              type="button"
              aria-pressed={!status}
              onClick={() => updateParam('status', '')}
              className={cn(
                'h-8 rounded-sm px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                !status
                  ? 'border border-border bg-surface font-semibold text-foreground shadow-xs'
                  : 'border border-transparent text-secondary hover:text-foreground',
              )}
            >
              All
            </button>
            {statuses.map((statusValue) => (
              <button
                key={statusValue}
                type="button"
                aria-pressed={status === statusValue}
                onClick={() => updateParam('status', statusValue)}
                className={cn(
                  'h-8 rounded-sm px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                  status === statusValue
                    ? 'border border-border bg-surface font-semibold text-foreground shadow-xs'
                    : 'border border-transparent text-secondary hover:text-foreground',
                )}
              >
                {statusLabels[statusValue]}
              </button>
            ))}
          </div>
        </div>

        <label className="grid gap-1.5 text-xs font-semibold text-secondary">
          Supplier
          <select
            aria-label="Supplier"
            value={supplierParam ?? ''}
            onChange={(event) =>
              updateParam('supplier', event.currentTarget.value)
            }
            className="h-9 min-w-52 rounded-md border border-border-strong bg-surface px-2.5 text-sm font-normal text-foreground outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/15"
          >
            <option value="">All suppliers</option>
            {supplierParam && !hasSelectedSupplierOption && fallbackSupplierName && (
              <option value={supplierParam}>{fallbackSupplierName}</option>
            )}
            {supplierList.map((item) => (
              <option key={item.id} value={String(item.id)}>
                {item.name}
                {item.is_active ? '' : ' (Inactive)'}
              </option>
            ))}
          </select>
        </label>
      </div>

      <DataTable
        columns={columns}
        rows={purchaseOrders.data?.results ?? []}
        getRowId={(purchaseOrder) => purchaseOrder.id}
        page={page}
        pageSize={pageSize}
        total={purchaseOrders.data?.count ?? 0}
        sort={null}
        onPageChange={(nextPage) =>
          setSearchParams(
            (current) => {
              const next = new URLSearchParams(current)
              next.set('page', String(nextPage))
              return next
            },
            { replace: true },
          )
        }
        onSortChange={() => undefined}
        isLoading={purchaseOrders.isLoading}
        onRetry={() => void purchaseOrders.refetch()}
        error={
          purchaseOrders.error
            ? 'Purchase orders could not be loaded.'
            : undefined
        }
        emptyMessage="No purchase orders found."
      />
    </section>
  )
}
