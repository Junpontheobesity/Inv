import { Lock } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { DataTable, type DataTableColumn } from '@/components/shared/DataTable'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { useStockDocument } from '../hooks'
import type { StockTransaction } from '../types'
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/QueryState'
import { formatCurrency, formatDateTime, formatDelta } from '@/lib/formatters'

export function StockDocumentDetailPage() {
  const { id } = useParams()
  const documentId = Number(id)
  const validId = Number.isInteger(documentId) && documentId > 0
  const document = useStockDocument(validId ? documentId : 0)

  if (!validId) {
    return (
      <section><ErrorState message="Document not found." /></section>
    )
  }

  if (document.isLoading) {
    return (
      <section><LoadingState label="Loading document..." /></section>
    )
  }

  if (document.error) {
    return (
      <section>
        <ErrorState
          message="Document could not be loaded."
          onRetry={() => void document.refetch()}
        />
      </section>
    )
  }

  if (!document.data) {
    return (
      <section><EmptyState message="Document not found." /></section>
    )
  }

  const columns: readonly DataTableColumn<StockTransaction>[] = [
    {
      id: 'product',
      header: 'Product',
      cell: (row) => (
        <div className="min-w-0">
          <p className="font-medium text-foreground">{row.product_name}</p>
          <span className="mt-0.5 inline-block rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-xs text-secondary">
            {row.product_sku}
          </span>
        </div>
      ),
    },
    {
      id: 'quantity',
      header: 'Quantity change',
      align: 'right',
      cell: (row) => (
        <span
          className={`font-mono font-semibold tabular-nums ${
            row.quantity_change > 0
              ? 'text-in-stock-inline'
              : row.quantity_change < 0
                ? 'text-out-of-stock-inline'
                : 'text-foreground'
          }`}
        >
          {formatDelta(row.quantity_change)}
        </span>
      ),
    },
    {
      id: 'balance',
      header: 'Balance after',
      align: 'right',
      cell: (row) => (
        <span className="font-mono tabular-nums text-foreground">
          {row.balance_after}
        </span>
      ),
    },
    {
      id: 'cost',
      header: 'Unit cost',
      align: 'right',
      cell: (row) => (
        <span className="font-mono tabular-nums text-secondary">
          {formatCurrency(row.unit_cost)}
        </span>
      ),
    },
    {
      id: 'po_item',
      header: 'PO item',
      cell: (row) => (
        <span className="font-mono text-xs text-secondary">
          {row.po_item ? `#${row.po_item}` : '—'}
        </span>
      ),
    },
  ]

  return (
    <section className="space-y-4">
      <PageHeader
        title={document.data.doc_number}
        backTo="/stock/history"
        backLabel="Back to stock history"
        actions={
          <>
            <StatusBadge status={document.data.doc_type} />
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-subtle px-2.5 py-1 text-xs font-medium text-muted">
              <Lock aria-hidden="true" className="size-3.5" />
              Immutable record
            </span>
          </>
        }
      />

      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        <dl className="grid grid-cols-2 divide-y divide-border bg-background sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="px-4 py-3">
            <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.05em] text-muted">
              Type
            </dt>
            <dd className="mt-1 font-mono text-sm font-semibold text-foreground">
              {document.data.doc_type}
            </dd>
          </div>
          <div className="px-4 py-3">
            <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.05em] text-muted">
              PO
            </dt>
            <dd className="mt-1 font-mono text-sm font-medium text-foreground">
              {document.data.po ? (
                <Link
                  to={`/purchase-orders/${document.data.po}`}
                  className="underline-offset-4 transition-colors hover:text-primary hover:underline"
                >
                  #{document.data.po}
                </Link>
              ) : (
                '—'
              )}
            </dd>
          </div>
          <div className="px-4 py-3">
            <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.05em] text-muted">
              Created by
            </dt>
            <dd className="mt-1 text-sm font-medium text-foreground">
              {document.data.created_by_name}
            </dd>
          </div>
          <div className="px-4 py-3">
            <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.05em] text-muted">
              Created
            </dt>
            <dd className="mt-1 font-mono text-xs font-medium tabular-nums text-secondary">
              {formatDateTime(document.data.created_at)}
            </dd>
          </div>
        </dl>

        <dl className="grid gap-4 border-t border-border p-4 sm:grid-cols-2">
          <div>
            <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.05em] text-muted">
              Reason
            </dt>
            <dd className="mt-1 break-words text-sm text-foreground">
              {document.data.reason_code || '—'}
            </dd>
          </div>
          <div>
            <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.05em] text-muted">
              Note
            </dt>
            <dd className="mt-1 break-words whitespace-pre-wrap text-sm text-secondary">
              {document.data.note || '—'}
            </dd>
          </div>
        </dl>
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold tracking-tight text-foreground">
            Ledger lines
          </h2>
          <span className="font-mono text-xs tabular-nums text-muted">
            {document.data.transactions.length}{' '}
            {document.data.transactions.length === 1 ? 'line' : 'lines'}
          </span>
        </div>
        <DataTable
          columns={columns}
          rows={document.data.transactions}
          getRowId={(row) => row.id}
          page={1}
          pageSize={document.data.transactions.length || 1}
          total={document.data.transactions.length}
          sort={null}
          onPageChange={() => undefined}
          onSortChange={() => undefined}
          emptyMessage="No ledger lines found."
        />
      </div>
    </section>
  )
}
