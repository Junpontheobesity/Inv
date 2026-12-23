import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useId } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { ErrorState, LoadingState } from '@/components/shared/QueryState'
import {
  InputField,
  NumberField,
  SelectField,
  TextareaField,
} from '@/components/shared/FormField'
import { ApiError } from '@/lib/apiClient'
import { formatCurrency } from '@/lib/formatters'
import { useCategories } from '@/features/categories/hooks'
import {
  useCreateProduct,
  useProduct,
  useUpdateProduct,
} from '../hooks'
import { productSchema, type ProductFormValues } from '../schemas'
import { Spinner } from '@/components/shared/Spinner'
import { CatalogImageField } from '@/components/shared/CatalogImageField'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatusBadge } from '@/components/shared/StatusBadge'

function parseFinitePrice(value: string | undefined): number | null {
  if (!value || value.trim() === '') return null
  const amount = Number(value)
  return Number.isFinite(amount) ? amount : null
}

export function ProductFormPage() {
  const { id } = useParams()
  const productId = id ? Number(id) : null
  const isEdit = productId !== null
  const navigate = useNavigate()
  const tracksSerialId = useId()
  const isActiveId = useId()
  const categories = useCategories({ page_size: 100 })
  const product = useProduct(productId ?? 0)
  const createProduct = useCreateProduct()
  const updateProduct = useUpdateProduct(productId ?? 0)

  const categoryOptions =
    categories.data?.results.map((category) => ({
      value: String(category.id),
      label: category.name,
    })) ?? []
  const firstCategoryId = categories.data?.results[0]?.id

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      sku: '',
      name: '',
      category: firstCategoryId ? String(firstCategoryId) : '',
      description: '',
      unit_cost: '',
      selling_price: '',
      reorder_level: 0,
      tracks_serial: false,
      is_active: true,
      image: null,
      clear_image: false,
    },
  })

  const sku = useWatch({ control: form.control, name: 'sku' })
  const categoryValue = useWatch({ control: form.control, name: 'category' })
  const unitCostValue = useWatch({ control: form.control, name: 'unit_cost' })
  const sellingPriceValue = useWatch({ control: form.control, name: 'selling_price' })
  const reorderLevel = useWatch({ control: form.control, name: 'reorder_level' })
  const image = useWatch({ control: form.control, name: 'image' })
  const clearImage = useWatch({ control: form.control, name: 'clear_image' })
  const tracksSerial = useWatch({ control: form.control, name: 'tracks_serial' })
  const isActive = useWatch({ control: form.control, name: 'is_active' })

  const isPending = createProduct.isPending || updateProduct.isPending

  useEffect(() => {
    if (!isEdit || !product.data) return
    form.reset({
      sku: product.data.sku,
      name: product.data.name,
      category: String(product.data.category),
      description: product.data.description ?? '',
      unit_cost: product.data.unit_cost,
      selling_price: product.data.selling_price,
      reorder_level: product.data.reorder_level,
      tracks_serial: product.data.tracks_serial === 1,
      is_active: product.data.is_active,
      image: null,
      clear_image: false,
    })
  }, [form, isEdit, product.data])

  useEffect(() => {
    if (isEdit || form.getValues('category')) return
    if (firstCategoryId !== undefined) {
      form.setValue('category', String(firstCategoryId))
    }
  }, [firstCategoryId, form, isEdit])

  async function submit(values: ProductFormValues) {
    const input = {
      sku: values.sku.trim().toUpperCase(),
      name: values.name.trim(),
      category: Number(values.category),
      description: values.description?.trim() || null,
      unit_cost: values.unit_cost,
      selling_price: values.selling_price,
      reorder_level: values.reorder_level,
      tracks_serial: values.tracks_serial ? 1 : 0,
      is_active: values.is_active,
    } as {
      sku: string
      name: string
      category: number
      description: string | null
      unit_cost: string
      selling_price: string
      reorder_level: number
      tracks_serial: number
      is_active: boolean
      image?: File
      clear_image?: boolean
    }
    if (values.image) input.image = values.image
    if (values.clear_image) input.clear_image = true

    try {
      const saved = isEdit
        ? await updateProduct.mutateAsync(input)
        : await createProduct.mutateAsync(input)
      navigate(`/products/${saved.id}`)
    } catch (error) {
      if (error instanceof ApiError) {
        const detailEntries = Object.entries(error.details)
        let unmapped = detailEntries.length === 0
        for (const [field, messages] of detailEntries) {
          if (field in values) {
            form.setError(field as keyof ProductFormValues, {
              message: Array.isArray(messages) ? messages[0] : messages,
            })
          } else {
            unmapped = true
          }
        }
        if (unmapped) toast.error(error.message)
      } else {
        toast.error('The product could not be saved.')
      }
    }
  }

  if (isEdit && product.isLoading) {
    return (
      <section>
        <LoadingState label="Loading product..." />
      </section>
    )
  }

  if (isEdit && product.error) {
    return (
      <section>
        <ErrorState
          message="The product could not be loaded."
          onRetry={() => void product.refetch()}
        />
      </section>
    )
  }

  const parsedCost = parseFinitePrice(unitCostValue)
  const parsedPrice = parseFinitePrice(sellingPriceValue)
  const markup =
    parsedCost !== null && parsedPrice !== null
      ? parsedPrice - parsedCost
      : null
  const margin =
    markup !== null && parsedPrice !== null && parsedPrice > 0
      ? (markup / parsedPrice) * 100
      : null
  const formattedSku = sku?.trim() ? sku.trim().toUpperCase() : '—'
  const categoryName =
    categoryOptions.find((option) => option.value === categoryValue)?.label ??
    (isEdit && product.data?.category_name ? product.data.category_name : '—')
  const reorderDisplay =
    typeof reorderLevel === 'number' && Number.isFinite(reorderLevel)
      ? `${reorderLevel} ${reorderLevel === 1 ? 'unit' : 'units'}`
      : '—'

  const tracksSerialError = form.formState.errors.tracks_serial?.message
  const isActiveError = form.formState.errors.is_active?.message

  return (
    <section className="space-y-4">
      <PageHeader
        title={isEdit ? 'Edit product' : 'Add product'}
        description={
          isEdit
            ? 'Update product specification, pricing, and catalog settings.'
            : 'Complete the specification sheet below. Stock enters exclusively through purchase order receipts.'
        }
        backTo={isEdit && productId ? `/products/${productId}` : '/products'}
        backLabel={isEdit ? 'Back to product' : 'Back to products'}
      />

      <form
        noValidate
        className="grid items-start gap-4 lg:grid-cols-12"
        onSubmit={form.handleSubmit(submit)}
      >
        <div className="space-y-4 lg:col-span-8">
          <section className="overflow-hidden rounded-lg border border-border bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background px-4 py-3">
              <h2 className="flex items-center text-[0.9375rem] font-semibold text-foreground">
                <span className="mr-2 rounded border border-po-ordered-border bg-accent-subtle px-1.5 py-0.5 font-mono text-xs font-semibold text-primary">
                  01
                </span>
                Identity
              </h2>
              <span className="text-xs text-muted">Unique SKU &amp; classification</span>
            </div>
            <div className="space-y-4 p-4">
              <div className="grid gap-4 sm:grid-cols-[minmax(0,200px)_minmax(0,1fr)]">
                <InputField
                  control={form.control}
                  name="sku"
                  label="SKU"
                  description="Trimmed & uppercased."
                  className="font-mono"
                  disabled={isPending}
                />
                <InputField
                  control={form.control}
                  name="name"
                  label="Name"
                  disabled={isPending}
                />
              </div>
              <div className="max-w-xs">
                <SelectField
                  control={form.control}
                  name="category"
                  label="Category"
                  options={categoryOptions}
                  placeholder="Select a category"
                  disabled={isPending}
                />
              </div>
              <TextareaField
                control={form.control}
                name="description"
                label="Description"
                rows={3}
                disabled={isPending}
              />
            </div>
          </section>

          <section className="overflow-hidden rounded-lg border border-border bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background px-4 py-3">
              <h2 className="flex items-center text-[0.9375rem] font-semibold text-foreground">
                <span className="mr-2 rounded border border-po-ordered-border bg-accent-subtle px-1.5 py-0.5 font-mono text-xs font-semibold text-primary">
                  02
                </span>
                Pricing &amp; Reorder
              </h2>
              <span className="text-xs text-muted">USD · cost updates on PO receipt</span>
            </div>
            <div className="space-y-4 p-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <InputField
                  control={form.control}
                  name="unit_cost"
                  label="Unit cost"
                  prefix="$"
                  inputMode="decimal"
                  className="font-mono tabular-nums"
                  disabled={isPending}
                />
                <InputField
                  control={form.control}
                  name="selling_price"
                  label="Selling price"
                  prefix="$"
                  inputMode="decimal"
                  className="font-mono tabular-nums"
                  disabled={isPending}
                />
              </div>
              <div className="max-w-[240px]">
                <NumberField
                  control={form.control}
                  name="reorder_level"
                  label="Reorder level"
                  description="Triggers low-stock warning at or below this count."
                  min={0}
                  disabled={isPending}
                />
              </div>
            </div>
          </section>

          <section className="overflow-hidden rounded-lg border border-border bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background px-4 py-3">
              <h2 className="flex items-center text-[0.9375rem] font-semibold text-foreground">
                <span className="mr-2 rounded border border-po-ordered-border bg-accent-subtle px-1.5 py-0.5 font-mono text-xs font-semibold text-primary">
                  03
                </span>
                Inventory Controls
              </h2>
              <span className="text-xs text-muted">Ledger &amp; serialization behavior</span>
            </div>
            <div className="space-y-2.5 p-4">
              <div className="rounded-md border border-border bg-background px-3.5 py-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <label
                      htmlFor={tracksSerialId}
                      className="block cursor-pointer text-sm font-semibold text-foreground"
                    >
                      Track serial numbers
                    </label>
                    <p
                      id={`${tracksSerialId}-hint`}
                      className="mt-0.5 text-xs text-muted"
                    >
                      Require unique serial numbers on every receipt, issue, and adjustment.
                    </p>
                  </div>
                  <input
                    id={tracksSerialId}
                    type="checkbox"
                    checked={tracksSerial ?? false}
                    onChange={(event) => {
                      form.setValue('tracks_serial', event.currentTarget.checked)
                      if (tracksSerialError) form.clearErrors('tracks_serial')
                    }}
                    disabled={isPending}
                    aria-invalid={Boolean(tracksSerialError)}
                    aria-describedby={
                      tracksSerialError
                        ? `${tracksSerialId}-hint ${tracksSerialId}-error`
                        : `${tracksSerialId}-hint`
                    }
                    className="mt-0.5 size-4 shrink-0 cursor-pointer rounded border-border-strong accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  />
                </div>
                {tracksSerialError && (
                  <p
                    id={`${tracksSerialId}-error`}
                    role="alert"
                    className="mt-2 text-xs font-medium text-destructive"
                  >
                    {tracksSerialError}
                  </p>
                )}
              </div>

              <div className="rounded-md border border-border bg-background px-3.5 py-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <label
                      htmlFor={isActiveId}
                      className="block cursor-pointer text-sm font-semibold text-foreground"
                    >
                      Active
                    </label>
                    <p
                      id={`${isActiveId}-hint`}
                      className="mt-0.5 text-xs text-muted"
                    >
                      Inactive products stay in the ledger but cannot be added to new purchase orders.
                    </p>
                  </div>
                  <input
                    id={isActiveId}
                    type="checkbox"
                    checked={isActive ?? true}
                    onChange={(event) => {
                      form.setValue('is_active', event.currentTarget.checked)
                      if (isActiveError) form.clearErrors('is_active')
                    }}
                    disabled={isPending}
                    aria-invalid={Boolean(isActiveError)}
                    aria-describedby={
                      isActiveError
                        ? `${isActiveId}-hint ${isActiveId}-error`
                        : `${isActiveId}-hint`
                    }
                    className="mt-0.5 size-4 shrink-0 cursor-pointer rounded border-border-strong accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  />
                </div>
                {isActiveError && (
                  <p
                    id={`${isActiveId}-error`}
                    role="alert"
                    className="mt-2 text-xs font-medium text-destructive"
                  >
                    {isActiveError}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5 border-t border-border bg-surface-subtle px-4 py-3">
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="h-9 rounded-md border border-border-strong bg-surface px-4 text-sm font-medium text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending}
                aria-busy={isPending || undefined}
                aria-label={
                  isPending
                    ? isEdit
                      ? 'Saving changes...'
                      : 'Creating product...'
                    : isEdit
                      ? 'Save changes'
                      : 'Create product'
                }
                className="inline-flex h-9 min-w-36 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
              >
                {isPending ? (
                  <span
                    className="inline-flex items-center gap-2"
                    role="status"
                    aria-label={
                      isEdit ? 'Saving changes...' : 'Creating product...'
                    }
                  >
                    <Spinner decorative className="size-4 text-white" />
                    <span>
                      {isEdit ? 'Saving changes...' : 'Creating product...'}
                    </span>
                  </span>
                ) : isEdit ? (
                  'Save changes'
                ) : (
                  'Create product'
                )}
              </button>
            </div>
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-[68px] lg:col-span-4">
          <section className="overflow-hidden rounded-lg border border-border bg-surface">
            <div className="border-b border-border bg-background px-4 py-3">
              <h2 className="text-[0.9375rem] font-semibold text-foreground">
                Product image
              </h2>
            </div>
            <div className="p-4">
              <CatalogImageField
                existingUrl={product.data?.has_image ? product.data.image_url : null}
                existingName={product.data?.image_name}
                value={image ?? null}
                clearImage={clearImage ?? false}
                onChange={(nextImage) => form.setValue('image', nextImage)}
                onClear={(clear) => form.setValue('clear_image', clear)}
                disabled={isPending}
              />
            </div>
          </section>

          <section
            aria-label="Spec sheet summary"
            className="overflow-hidden rounded-lg border border-border bg-surface"
          >
            <div className="flex items-center justify-between gap-2 border-b border-border bg-background px-4 py-3">
              <h2 className="text-[0.9375rem] font-semibold text-foreground">
                Spec sheet summary
              </h2>
              {isEdit ? (
                <StatusBadge status={isActive ? 'Active' : 'Inactive'} />
              ) : (
                <Badge variant="po-draft">Draft</Badge>
              )}
            </div>
            <div className="p-4">
              <dl className="divide-y divide-border text-[0.8125rem]">
                <div className="flex items-center justify-between gap-3 py-2 first:pt-0">
                  <dt className="text-muted">SKU</dt>
                  <dd className="font-mono font-semibold text-foreground">
                    {formattedSku}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-muted">Category</dt>
                  <dd className="font-semibold text-foreground">{categoryName}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-muted">Unit cost</dt>
                  <dd className="font-mono font-semibold tabular-nums text-foreground">
                    {parsedCost !== null ? formatCurrency(String(parsedCost)) : '—'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-muted">Selling price</dt>
                  <dd className="font-mono font-semibold tabular-nums text-foreground">
                    {parsedPrice !== null ? formatCurrency(String(parsedPrice)) : '—'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-muted">Markup</dt>
                  <dd
                    className={`font-mono font-semibold tabular-nums ${
                      markup === null
                        ? 'text-muted'
                        : markup >= 0
                          ? 'text-in-stock-inline'
                          : 'text-out-of-stock-inline'
                    }`}
                  >
                    {markup !== null ? formatCurrency(String(markup)) : '—'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-muted">Margin</dt>
                  <dd
                    className={`font-mono font-semibold tabular-nums ${
                      margin === null
                        ? 'text-muted'
                        : margin >= 0
                          ? 'text-po-ordered'
                          : 'text-out-of-stock-inline'
                    }`}
                  >
                    {margin !== null ? `${margin.toFixed(1)}%` : '—'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-muted">Reorder threshold</dt>
                  <dd className="font-mono font-semibold tabular-nums text-foreground">
                    {reorderDisplay}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-muted">
                    {isEdit ? 'Current stock' : 'Opening stock'}
                  </dt>
                  <dd className="font-mono font-semibold tabular-nums text-foreground">
                    {isEdit && product.data
                      ? `${product.data.quantity_on_hand} ${
                          product.data.quantity_on_hand === 1 ? 'unit' : 'units'
                        }`
                      : '0 units'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2 last:pb-0">
                  <dt className="text-muted">Serial tracking</dt>
                  <dd>
                    {tracksSerial ? (
                      <Badge variant="info">Enabled</Badge>
                    ) : (
                      <Badge variant="outline">Disabled</Badge>
                    )}
                  </dd>
                </div>
              </dl>
              <p className="mt-3 text-xs text-muted">
                Margin is for pricing reference only — SHARK does not record sales or profit.
              </p>
            </div>
          </section>
        </aside>
      </form>
    </section>
  )
}
