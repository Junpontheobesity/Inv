import { Download, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { DataTable, type DataTableColumn } from '@/components/shared/DataTable'
import { PageHeader } from '@/components/shared/PageHeader'
import { Spinner } from '@/components/shared/Spinner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useCategories } from '@/features/categories/hooks'
import { ApiError } from '@/lib/apiClient'
import { formatCurrency } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { exportLowStockCsv, exportStockOnHandCsv } from '../api'
import {
  useLowStockReport,
  useStockOnHandReport,
} from '../hooks'
import type { LowStockRow, StockOnHandRow } from '../types'

type ReportTab = 'stock-on-hand' | 'low-stock'

function positivePage(value: string | null): number {
  const page = Number(value ?? '1')
  return Number.isInteger(page) && page > 0 ? page : 1
}

export function ReportsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [exportingStock, setExportingStock] = useState(false)
  const [exportingLowStock, setExportingLowStock] = useState(false)
  const pageSize = 20
  const activeTab: ReportTab =
    searchParams.get('tab') === 'low-stock' ? 'low-stock' : 'stock-on-hand'
  const stockPage = positivePage(searchParams.get('stock_page'))
  const lowStockPage = positivePage(searchParams.get('low_stock_page'))
  const categoryValue = searchParams.get('category')
  const categoryId =
    categoryValue && /^\d+$/.test(categoryValue)
      ? Number(categoryValue)
      : undefined

  const categories = useCategories({ page_size: 100 })
  const stockOnHand = useStockOnHandReport({
    page: stockPage,
    pageSize,
    categoryId,
  })
  const lowStock = useLowStockReport({
    page: lowStockPage,
    pageSize,
    categoryId,
  })

  function changeTab(tab: ReportTab) {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (tab === 'low-stock') next.set('tab', 'low-stock')
        else next.delete('tab')
        return next
      },
      { replace: true },
    )
  }

  function changeCategory(value: string) {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (value) next.set('category', value)
        else next.delete('category')
        next.set('stock_page', '1')
        next.set('low_stock_page', '1')
        return next
      },
      { replace: true },
    )
  }

  function changeStockPage(page: number) {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.set('stock_page', String(page))
        return next
      },
      { replace: true },
    )
  }

  function changeLowStockPage(page: number) {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.set('low_stock_page', String(page))
        return next
      },
      { replace: true },
    )
  }

  const stockColumns: readonly DataTableColumn<StockOnHandRow>[] = [
    {
      id: 'product',
      header: 'Product / SKU',
      cell: (row) => (
        <div className="min-w-44">
          <div className="font-semibold text-foreground">{row.name}</div>
          <span className="mt-0.5 inline-block rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-xs tabular-nums text-secondary">
            {row.sku}
          </span>
        </div>
      ),
    },
    {
      id: 'on_hand',
      header: 'On hand',
      align: 'right',
      cell: (row) => (
        <span className="font-mono font-semibold tabular-nums text-foreground">
          {row.quantity_on_hand}
        </span>
      ),
    },
    {
      id: 'category',
      header: 'Category',
      cell: (row) => (
        <span className="text-secondary">{row.category_name}</span>
      ),
    },
    {
      id: 'unit_cost',
      header: 'Unit cost',
      align: 'right',
      cell: (row) => (
        <span className="font-mono tabular-nums text-secondary">
          {formatCurrency(row.unit_cost)}
        </span>
      ),
    },
    {
      id: 'stock_value',
      header: 'Stock value',
      align: 'right',
      cell: (row) => (
        <span className="font-mono font-semibold tabular-nums text-foreground">
          {formatCurrency(row.stock_value)}
        </span>
      ),
    },
    {
      id: 'reorder_level',
      header: 'Reorder level',
      align: 'right',
      cell: (row) => (
        <span className="font-mono tabular-nums text-secondary">
          {row.reorder_level}
        </span>
      ),
    },
  ]

  const lowStockColumns: readonly DataTableColumn<LowStockRow>[] = [
    {
      id: 'product',
      header: 'Product / SKU',
      cell: (row) => (
        <div className="min-w-44">
          <div className="font-semibold text-foreground">{row.name}</div>
          <span className="mt-0.5 inline-block rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-xs tabular-nums text-secondary">
            {row.sku}
          </span>
        </div>
      ),
    },
    {
      id: 'on_hand',
      header: 'On hand',
      align: 'right',
      cell: (row) => (
        <span className="font-mono font-semibold tabular-nums text-foreground">
          {row.quantity_on_hand}
        </span>
      ),
    },
    {
      id: 'reorder_level',
      header: 'Reorder level',
      align: 'right',
      cell: (row) => (
        <span className="font-mono tabular-nums text-secondary">
          {row.reorder_level}
        </span>
      ),
    },
    {
      id: 'shortfall',
      header: 'Shortfall',
      align: 'right',
      cell: (row) => (
        <span className="font-mono font-semibold tabular-nums text-out-of-stock-inline">
          {row.shortfall}
        </span>
      ),
    },
    {
      id: 'on_order',
      header: 'On order',
      align: 'right',
      cell: (row) => (
        <span
          className={cn(
            'font-mono tabular-nums',
            row.on_order > 0 ? 'font-medium text-po-ordered' : 'text-secondary',
          )}
        >
          {row.on_order}
        </span>
      ),
    },
    {
      id: 'category',
      header: 'Category',
      cell: (row) => (
        <span className="text-secondary">{row.category_name}</span>
      ),
    },
  ]

  async function handleExportStock() {
    if (exportingStock) return
    setExportingStock(true)
    try {
      await exportStockOnHandCsv(categoryId)
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : 'Report CSV could not be exported.',
      )
    } finally {
      setExportingStock(false)
    }
  }

  async function handleExportLowStock() {
    if (exportingLowStock) return
    setExportingLowStock(true)
    try {
      await exportLowStockCsv(categoryId)
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : 'Report CSV could not be exported.',
      )
    } finally {
      setExportingLowStock(false)
    }
  }

  const lowStockCount = lowStock.data?.count ?? 0
  const selectedCategoryName =
    categories.data?.results.find((cat) => cat.id === categoryId)?.name ??
    'All categories'

  return (
    <section className="min-w-0 space-y-4">
      <PageHeader
        title="Reports"
        description="Inventory snapshots, stock valuation at cost, and reorder alerts."
      />

      {!lowStock.isLoading && !lowStock.error && lowStockCount > 0 && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-low-stock-border border-l-4 border-l-low-stock-inline bg-low-stock-bg px-3.5 py-2.5 text-sm text-low-stock"
        >
          <div className="flex items-center gap-2">
            <TriangleAlert aria-hidden="true" className="size-4 shrink-0" />
            <span className="font-medium tabular-nums">
              {lowStockCount} {lowStockCount === 1 ? 'product is' : 'products are'} currently at or below reorder level
              {categoryId ? ' in the selected category' : ''}.
            </span>
          </div>
          {activeTab !== 'low-stock' && (
            <button
              type="button"
              onClick={() => changeTab('low-stock')}
              className="text-xs font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              View low stock
            </button>
          )}
        </div>
      )}

      <dl className="grid grid-cols-1 divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="border-t-[3px] border-t-primary px-4 py-3">
          <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.05em] text-muted">
            Stock-on-hand rows
          </dt>
          <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-foreground">
            {stockOnHand.data ? stockOnHand.data.count : '—'}
          </dd>
        </div>
        <div
          className={cn(
            'border-t-[3px] px-4 py-3',
            lowStockCount > 0 ? 'border-t-low-stock-inline' : 'border-t-in-stock-inline',
          )}
        >
          <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.05em] text-muted">
            Low-stock alerts
          </dt>
          <dd
            className={cn(
              'mt-1 font-mono text-xl font-semibold tabular-nums',
              lowStockCount > 0 ? 'text-low-stock-inline' : 'text-in-stock-inline',
            )}
          >
            {lowStock.data ? lowStock.data.count : '—'}
          </dd>
        </div>
        <div className="border-t-[3px] border-t-border-strong px-4 py-3">
          <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.05em] text-muted">
            Category scope
          </dt>
          <dd className="mt-1 truncate text-sm font-semibold text-foreground">
            {selectedCategoryName}
          </dd>
        </div>
      </dl>

      <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3.5 sm:flex-row sm:items-end sm:justify-between print:border-0 print:p-0">
        <div className="w-full min-w-0 max-w-72 space-y-1.5">
          <label
            className="text-xs font-semibold text-secondary"
            htmlFor="report-category"
          >
            Category
          </label>
          <select
            id="report-category"
            aria-label="Category"
            className="h-9 w-full rounded-md border border-border-strong bg-surface px-3 text-sm text-foreground outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/15"
            value={categoryId ? String(categoryId) : ''}
            disabled={categories.isLoading}
            onChange={(event) => changeCategory(event.currentTarget.value)}
          >
            <option value="">All categories</option>
            {categories.data?.results.map((category) => (
              <option key={category.id} value={String(category.id)}>
                {category.name}
              </option>
            ))}
          </select>
          {categories.isError && (
            <p role="alert" className="text-xs font-medium text-destructive">
              Categories could not be loaded.
            </p>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Inventory reports"
          className="inline-flex flex-wrap gap-0.5 rounded-md border border-border bg-surface-subtle p-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'stock-on-hand'}
            onClick={() => changeTab('stock-on-hand')}
            className={cn(
              'inline-flex h-8 items-center gap-1.5 rounded-sm px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
              activeTab === 'stock-on-hand'
                ? 'border border-border bg-surface font-semibold text-foreground shadow-xs'
                : 'border border-transparent text-secondary hover:text-foreground',
            )}
          >
            <span>Stock on hand</span>
            {stockOnHand.data && (
              <span className="font-mono text-[0.6875rem] tabular-nums text-muted">
                {stockOnHand.data.count}
              </span>
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'low-stock'}
            onClick={() => changeTab('low-stock')}
            className={cn(
              'inline-flex h-8 items-center gap-1.5 rounded-sm px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
              activeTab === 'low-stock'
                ? 'border border-border bg-surface font-semibold text-foreground shadow-xs'
                : 'border border-transparent text-secondary hover:text-foreground',
            )}
          >
            <span>Low stock</span>
            {lowStock.data && (
              <span
                className={cn(
                  'font-mono text-[0.6875rem] tabular-nums',
                  lowStock.data.count > 0 ? 'text-low-stock-inline' : 'text-muted',
                )}
              >
                {lowStock.data.count}
              </span>
            )}
          </button>
        </div>
      </div>

      {activeTab === 'stock-on-hand' ? (
        <div role="tabpanel" aria-label="Stock on hand" className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                Stock on hand
              </h2>
              {stockOnHand.data && (
                <Badge variant="outline" className="font-mono tabular-nums">
                  {stockOnHand.data.count} rows
                </Badge>
              )}
            </div>
            <Button
              variant="outline"
              size="sm"
              aria-label="Export stock on hand CSV"
              aria-busy={exportingStock || undefined}
              disabled={exportingStock}
              onClick={() => void handleExportStock()}
            >
              {exportingStock ? (
                <>
                  <Spinner decorative className="size-3.5" />
                  <span>Exporting...</span>
                </>
              ) : (
                <>
                  <Download aria-hidden="true" className="size-3.5" />
                  <span>Export CSV</span>
                </>
              )}
            </Button>
          </div>
          <DataTable
            columns={stockColumns}
            rows={stockOnHand.data?.results ?? []}
            getRowId={(row) => row.product_id}
            page={stockPage}
            pageSize={pageSize}
            total={stockOnHand.data?.count ?? 0}
            sort={null}
            onPageChange={changeStockPage}
            onSortChange={() => undefined}
            isLoading={stockOnHand.isLoading}
            onRetry={() => void stockOnHand.refetch()}
            error={
              stockOnHand.error
                ? 'Stock-on-hand report could not be loaded.'
                : undefined
            }
            emptyMessage="No stock-on-hand rows found."
          />
        </div>
      ) : (
        <div role="tabpanel" aria-label="Low stock" className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                Low stock
              </h2>
              {lowStock.data && (
                <Badge
                  variant={lowStock.data.count > 0 ? 'low-stock' : 'in-stock'}
                  className="font-mono tabular-nums"
                >
                  {lowStock.data.count} rows
                </Badge>
              )}
            </div>
            <Button
              variant="outline"
              size="sm"
              aria-label="Export low stock CSV"
              aria-busy={exportingLowStock || undefined}
              disabled={exportingLowStock}
              onClick={() => void handleExportLowStock()}
            >
              {exportingLowStock ? (
                <>
                  <Spinner decorative className="size-3.5" />
                  <span>Exporting...</span>
                </>
              ) : (
                <>
                  <Download aria-hidden="true" className="size-3.5" />
                  <span>Export CSV</span>
                </>
              )}
            </Button>
          </div>
          <DataTable
            columns={lowStockColumns}
            rows={lowStock.data?.results ?? []}
            getRowId={(row) => row.product_id}
            page={lowStockPage}
            pageSize={pageSize}
            total={lowStock.data?.count ?? 0}
            sort={null}
            onPageChange={changeLowStockPage}
            onSortChange={() => undefined}
            isLoading={lowStock.isLoading}
            onRetry={() => void lowStock.refetch()}
            error={
              lowStock.error
                ? 'Low-stock report could not be loaded.'
                : undefined
            }
            emptyMessage="No low-stock rows found."
          />
        </div>
      )}
    </section>
  )
}
