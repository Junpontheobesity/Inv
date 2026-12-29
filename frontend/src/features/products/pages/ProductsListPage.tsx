import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Pencil, Plus, PowerOff, RotateCcw, X } from 'lucide-react'
import { toast } from 'sonner'
import { DataTable, type DataTableColumn } from '@/components/shared/DataTable'
import { PageHeader } from '@/components/shared/PageHeader'
import { FilterBar } from '@/components/shared/FilterBar'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { CatalogImage } from '@/components/shared/CatalogImage'
import { Badge } from '@/components/ui/badge'
import { formatCurrency } from '@/lib/formatters'
import { cn, positivePage } from '@/lib/utils'
import { useUpdateProduct } from '@/features/products/hooks'
import { useAuth } from '@/features/auth/useAuth'
import { useCategories } from '@/features/categories/hooks'
import type { ProductDetail, ProductStockStatus } from '../types'
import { useProducts } from '../hooks'

function parseBoolean(value: string | null): boolean | undefined {
  if (value === 'true') return true
  if (value === 'false') return false
  return undefined
}

function getStockGauge(
  quantityOnHand: number,
  reorderLevel: number,
  stockStatus: ProductStockStatus,
): { percent: number; barClass: string; textClass: string } {
  if (stockStatus === 'OUT_OF_STOCK') {
    return {
      percent: 0,
      barClass: 'bg-out-of-stock-inline',
      textClass: 'text-out-of-stock-inline',
    }
  }
  if (stockStatus === 'LOW_STOCK') {
    const percent =
      quantityOnHand <= 0
        ? 0
        : reorderLevel > 0
          ? Math.min(100, Math.max(8, Math.round((quantityOnHand / reorderLevel) * 100)))
          : 50
    return {
      percent,
      barClass: 'bg-low-stock-inline',
      textClass: 'text-low-stock-inline',
    }
  }
  return {
    percent: 100,
    barClass: 'bg-in-stock-inline',
    textClass: 'text-in-stock-inline',
  }
}

function ProductRowActions({ product }: { product: ProductDetail }) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const updateProduct = useUpdateProduct(product.id)
  const nextActiveState = !product.is_active
  const action = nextActiveState ? 'Reactivate' : 'Deactivate'

  async function confirmStatusChange() {
    try {
      await updateProduct.mutateAsync({ is_active: nextActiveState })
      setDialogOpen(false)
      toast.success(
        `${product.name} ${nextActiveState ? 'reactivated' : 'deactivated'}.`,
      )
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : `Could not ${action.toLowerCase()} ${product.name}.`,
      )
    }
  }

  return (
    <div className="flex items-center justify-end gap-1">
      <Link
        to={`/products/${product.id}/edit`}
        aria-label={`Edit ${product.name}`}
        title={`Edit ${product.name}`}
        className="inline-flex size-8 items-center justify-center rounded-md border border-border-strong bg-surface text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <Pencil aria-hidden="true" className="size-3.5" />
      </Link>
      <button
        type="button"
        aria-label={`${action} ${product.name}`}
        title={`${action} ${product.name}`}
        onClick={() => setDialogOpen(true)}
        className={cn(
          'inline-flex size-8 items-center justify-center rounded-md border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
          nextActiveState
            ? 'border-in-stock-border bg-in-stock-bg text-in-stock hover:bg-in-stock-hover'
            : 'border-out-of-stock-border bg-out-of-stock-bg text-out-of-stock hover:bg-out-of-stock-hover',
        )}
      >
        {nextActiveState ? (
          <RotateCcw aria-hidden="true" className="size-3.5" />
        ) : (
          <PowerOff aria-hidden="true" className="size-3.5" />
        )}
      </button>
      <ConfirmDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onConfirm={() => void confirmStatusChange()}
        title={`${action} ${product.name}?`}
        description={`This will ${action.toLowerCase()} this product in the catalog.`}
        confirmLabel={action}
        destructive={!nextActiveState}
        confirmDisabled={updateProduct.isPending}
      />
    </div>
  )
}

export function ProductsListPage() {
  const { role } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const search = searchParams.get('search') ?? ''
  const categoryValue = searchParams.get('category')
  const category =
    categoryValue && /^\d+$/.test(categoryValue)
      ? Number(categoryValue)
      : undefined
  const lowStock = parseBoolean(searchParams.get('low_stock'))
  const outOfStock = parseBoolean(searchParams.get('out_of_stock'))
  const isActive = parseBoolean(searchParams.get('is_active'))
  const page = positivePage(searchParams.get('page'))
  const pageSize = 20

  const products = useProducts({
    search,
    category,
    low_stock: lowStock,
    out_of_stock: outOfStock,
    is_active: isActive,
    page,
    page_size: pageSize,
  })
  const categories = useCategories({ page_size: 100 })
  const categoryOptions =
    categories.data?.results.map((item) => ({
      value: String(item.id),
      label: item.name,
    })) ?? []

  const columns: readonly DataTableColumn<ProductDetail>[] = [
    {
      id: 'name',
      header: 'Product / SKU',
      cell: (product) => (
        <div className="flex min-w-44 items-center gap-2.5">
          <CatalogImage
            size="sm"
            hasImage={Boolean(product.has_image)}
            imageUrl={product.has_image ? product.image_url : null}
            imageVersion={product.updated_at}
            alt={product.name}
          />
          <div className="min-w-0">
            <Link
              className="block break-words leading-snug font-semibold text-foreground underline-offset-4 transition-colors hover:text-primary hover:underline"
              to={`/products/${product.id}`}
            >
              {product.name}
            </Link>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
              <span className="rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-xs font-medium tabular-nums text-secondary">
                {product.sku}
              </span>
              {product.tracks_serial === 1 && (
                <Badge variant="info">Serial</Badge>
              )}
              <span className="truncate text-xs text-secondary xl:hidden">
                {product.category_name}
              </span>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: 'category',
      header: 'Category',
      headerClassName: 'hidden xl:table-cell',
      cellClassName: 'hidden xl:table-cell whitespace-nowrap',
      cell: (product) => (
        <span className="text-secondary">{product.category_name}</span>
      ),
    },
    {
      id: 'stock',
      header: 'Stock / Reorder',
      align: 'right',
      cellClassName: 'whitespace-nowrap',
      cell: (product) => {
        const gauge = getStockGauge(
          product.quantity_on_hand,
          product.reorder_level,
          product.stock_status,
        )
        return (
          <div className="inline-flex items-center justify-end gap-2 whitespace-nowrap">
            <span
              aria-hidden="true"
              className="h-1.5 w-12 shrink-0 overflow-hidden rounded-full border border-border bg-surface-muted"
            >
              <span
                className={cn('block h-full rounded-full', gauge.barClass)}
                style={{ width: `${gauge.percent}%` }}
              />
            </span>
            <span className="font-mono text-sm tabular-nums">
              <span className={cn('font-semibold', gauge.textClass)}>
                {product.quantity_on_hand}
              </span>
              <span className="text-muted"> / {product.reorder_level}</span>
            </span>
            <StatusBadge status={product.stock_status} />
          </div>
        )
      },
    },
    {
      id: 'price',
      header: 'Price',
      align: 'right',
      cellClassName: 'whitespace-nowrap',
      cell: (product) => (
        <div className="flex flex-col items-end leading-tight">
          <div className="inline-flex items-baseline gap-1.5">
            <span className="text-xs uppercase tracking-[0.04em] text-muted">
              Sell
            </span>
            <span className="font-mono text-sm font-medium tabular-nums text-foreground">
              {formatCurrency(product.selling_price)}
            </span>
          </div>
          <div className="mt-0.5 inline-flex items-baseline gap-1.5">
            <span className="text-xs uppercase tracking-[0.04em] text-muted">
              Cost
            </span>
            <span className="font-mono text-xs tabular-nums text-secondary">
              {formatCurrency(product.unit_cost)}
            </span>
          </div>
        </div>
      ),
    },
    {
      id: 'is_active',
      header: 'Catalog',
      cellClassName: 'whitespace-nowrap',
      cell: (product) => (
        <StatusBadge status={product.is_active ? 'Active' : 'Inactive'} />
      ),
    },
    ...(role === 'admin'
      ? [
          {
            id: 'actions',
            header: 'Actions',
            align: 'right' as const,
            stickyRight: true,
            cellClassName: 'whitespace-nowrap',
            cell: (product: ProductDetail) => (
              <ProductRowActions product={product} />
            ),
          },
        ]
      : []),
  ]

  function changePage(nextPage: number) {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.set('page', String(nextPage))
        return next
      },
      { replace: true },
    )
  }

  function removeOutOfStockFilter() {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete('out_of_stock')
        next.delete('page')
        return next
      },
      { replace: true },
    )
  }

  const pageTitle =
    outOfStock === true
      ? products.data
        ? `${products.data.count} ${
            products.data.count === 1 ? 'product' : 'products'
          } out of stock`
        : 'Products out of stock'
      : 'Products'

  return (
    <section className="space-y-4">
      <PageHeader
        title={pageTitle}
        description="Catalog items, reorder thresholds, and current stock levels."
        actions={
          role === 'admin' ? (
            <Link
              to="/products/new"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-primary px-3.5 text-sm font-medium text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <Plus aria-hidden="true" className="size-4" />
              Add product
            </Link>
          ) : undefined
        }
      />

      {outOfStock === true && (
        <button
          type="button"
          aria-label="Remove out of stock filter"
          onClick={removeOutOfStockFilter}
          className="inline-flex w-fit rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <Badge variant="out-of-stock" className="gap-1">
            Out of stock
            <X aria-hidden="true" className="size-3" />
          </Badge>
        </button>
      )}

      <FilterBar
        filters={[
          {
            key: 'category',
            label: 'Category',
            options: categoryOptions,
          },
          {
            key: 'low_stock',
            label: 'Stock',
            options: [
              { value: 'true', label: 'Low stock' },
              { value: 'false', label: 'Not low stock' },
            ],
          },
          {
            key: 'is_active',
            label: 'Status',
            options: [
              { value: 'true', label: 'Active' },
              { value: 'false', label: 'Inactive' },
            ],
          },
        ]}
      />

      <DataTable
        compact
        columns={columns}
        rows={products.data?.results ?? []}
        getRowId={(product) => product.id}
        page={page}
        pageSize={pageSize}
        total={products.data?.count ?? 0}
        sort={null}
        onPageChange={changePage}
        onSortChange={() => undefined}
        isLoading={products.isLoading}
        onRetry={() => void products.refetch()}
        error={
          products.error
            ? 'Products could not be loaded.'
            : undefined
        }
        emptyMessage={
          outOfStock === true
            ? 'Nothing is out of stock.'
            : 'No products found.'
        }
      />
    </section>
  )
}
