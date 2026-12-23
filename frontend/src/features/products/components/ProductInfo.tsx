import { Badge } from '@/components/ui/badge'
import { CatalogImage } from '@/components/shared/CatalogImage'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { formatCurrency } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import type { ProductDetail } from '../types'

function getOnHandTone(status: ProductDetail['stock_status'] | undefined): string {
  if (status === 'OUT_OF_STOCK') return 'text-out-of-stock-inline'
  if (status === 'LOW_STOCK') return 'text-low-stock-inline'
  if (status === 'IN_STOCK') return 'text-in-stock-inline'
  return 'text-foreground'
}

export function ProductInfo({ product }: { product: ProductDetail }) {
  const onHandTone = getOnHandTone(product.stock_status)

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface">
      <div className="flex flex-col gap-4 border-b border-border p-4 sm:flex-row sm:items-center">
        <CatalogImage
          hasImage={Boolean(product.has_image)}
          imageUrl={product.has_image ? product.image_url : null}
          imageVersion={product.updated_at}
          alt={product.name}
        />
        <dl className="grid min-w-0 flex-1 grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 lg:grid-cols-5">
          <div className="min-w-0">
            <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.05em] text-muted">
              SKU
            </dt>
            <dd className="mt-1">
              <span className="inline-block rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-xs font-medium text-foreground">
                {product.sku}
              </span>
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.05em] text-muted">
              Category
            </dt>
            <dd className="mt-1 break-words text-sm font-medium text-foreground">
              {product.category_name || String(product.category)}
            </dd>
          </div>
          {product.stock_status && (
            <div>
              <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.05em] text-muted">
                Stock status
              </dt>
              <dd className="mt-1">
                <StatusBadge status={product.stock_status} />
              </dd>
            </div>
          )}
          <div>
            <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.05em] text-muted">
              Serial tracking
            </dt>
            <dd className="mt-1">
              {product.tracks_serial ? (
                <Badge variant="info">Enabled</Badge>
              ) : (
                <Badge variant="outline">Disabled</Badge>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.05em] text-muted">
              Status
            </dt>
            <dd className="mt-1">
              <StatusBadge status={product.is_active ? 'Active' : 'Inactive'} />
            </dd>
          </div>
        </dl>
      </div>

      <dl className="grid grid-cols-2 divide-y divide-border border-b border-border bg-background sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="px-4 py-3">
          <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.05em] text-muted">
            Quantity on hand
          </dt>
          <dd className={cn('mt-1 font-mono text-xl font-semibold tabular-nums', onHandTone)}>
            {product.quantity_on_hand}
          </dd>
        </div>
        <div className="px-4 py-3">
          <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.05em] text-muted">
            Reorder level
          </dt>
          <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-secondary">
            {product.reorder_level}
          </dd>
        </div>
        <div className="px-4 py-3">
          <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.05em] text-muted">
            Unit cost
          </dt>
          <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-foreground">
            {formatCurrency(product.unit_cost)}
          </dd>
        </div>
        <div className="px-4 py-3">
          <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.05em] text-muted">
            Selling price
          </dt>
          <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-foreground">
            {formatCurrency(product.selling_price)}
          </dd>
        </div>
      </dl>

      <dl className="px-4 py-3">
        <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.05em] text-muted">
          Description
        </dt>
        <dd className="mt-1 break-words text-sm leading-relaxed text-secondary">
          {product.description || 'No description'}
        </dd>
      </dl>
    </div>
  )
}
