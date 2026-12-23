import { zodResolver } from '@hookform/resolvers/zod'
import { useRef, useState } from 'react'
import { useFieldArray, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { PageHeader } from '@/components/shared/PageHeader'
import { Spinner } from '@/components/shared/Spinner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useProductSearch } from '@/features/products/hooks'
import { ApiError } from '@/lib/apiClient'
import { formatReasonCode } from '@/lib/formatters'
import { IssueLineRow } from '../components/IssueLineRow'
import { mapStockApiError } from '../errorMapper'
import { useIssueStock } from '../hooks'
import {
  issueStockSchema,
  type IssueStockFormInput,
  type IssueStockFormValues,
} from '../schemas'
import type { IssueInput, IssueLineInput } from '../types'
import { useRequestKey } from '../useRequestKey'
import { formatIssueConfirmDescription } from '../utils'

interface PendingIssuePayload {
  reason_code: IssueInput['reason_code']
  lines: IssueLineInput[]
  productsById: Map<number, string>
}

function createInitialLine(): IssueStockFormInput['lines'][number] {
  return { product: null, quantity: 1, serials: [] }
}

export function IssueStockPage() {
  const [search, setSearch] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [pendingPayload, setPendingPayload] =
    useState<PendingIssuePayload | null>(null)
  const submitButtonRef = useRef<HTMLButtonElement>(null)
  const productSearch = useProductSearch(search)
  const issue = useIssueStock()
  const { requestKey, regenerateRequestKey } = useRequestKey()
  const form = useForm<IssueStockFormInput, unknown, IssueStockFormValues>({
    resolver: zodResolver(issueStockSchema),
    defaultValues: {
      reason_code: '',
      lines: [createInitialLine()],
    },
  })
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'lines',
  })
  const watchedReason = useWatch({ control: form.control, name: 'reason_code' })
  const watchedLines = useWatch({ control: form.control, name: 'lines' }) ?? []
  const products = productSearch.data?.results ?? []
  const pending = issue.isPending || submitting

  function prepareIssue(values: IssueStockFormValues) {
    if (pending) return

    const productsById = new Map<number, string>(
      values.lines.map((line) => [line.product.id, line.product.name]),
    )
    setPendingPayload({
      reason_code: values.reason_code,
      lines: values.lines.map((line) => ({
        product: line.product.id,
        quantity: line.quantity,
        ...(line.product.tracks_serial === 1
          ? {
              serials: (line.serials ?? [])
                .map((serial) => serial.trim().toUpperCase())
                .filter(Boolean),
            }
          : {}),
      })),
      productsById,
    })
  }

  async function confirmSubmit() {
    if (pending || !pendingPayload) return

    setSubmitting(true)
    try {
      await issue.mutateAsync({
        request_key: requestKey,
        reason_code: pendingPayload.reason_code,
        lines: pendingPayload.lines,
      })
      setPendingPayload(null)
      regenerateRequestKey()
      toast.success('Stock issued.')
      form.reset({
        reason_code: '',
        lines: [createInitialLine()],
      })
      setSearch('')
    } catch (error) {
      const submittedPayload = pendingPayload
      setPendingPayload(null)
      if (error instanceof ApiError) {
        const mapping = mapStockApiError(error, {
          getProductName: (productId) =>
            submittedPayload.productsById.get(productId) ??
            products.find((product) => product.id === productId)?.name,
          fieldNames: {
            reason_code: 'reason_code',
            lines: 'lines',
            serials: 'lines',
          },
          productField: 'lines',
        })

        if (error.code === 'insufficient_stock') {
          const productId = Number(error.details.product_id)
          const lineIndex = submittedPayload.lines.findIndex(
            (line) => line.product === productId,
          )
          form.setError(`lines.${lineIndex >= 0 ? lineIndex : 0}.quantity`, {
            type: 'server',
            message: mapping.fieldErrors.lines,
          })
        } else {
          for (const [field, message] of Object.entries(mapping.fieldErrors)) {
            if (field === 'reason_code') {
              form.setError('reason_code', { type: 'server', message })
            } else if (field === 'lines') {
              form.setError('lines', { type: 'server', message })
            }
          }
        }

        if (mapping.unmappedMessage) {
          toast.error(mapping.unmappedMessage)
        }
      } else {
        toast.error('The stock issue could not be submitted.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const linesRootError =
    form.formState.errors.lines?.root?.message ??
    form.formState.errors.lines?.message
  const selectedLinesCount = watchedLines.filter((line) => Boolean(line?.product)).length
  const totalUnitsToIssue = watchedLines.reduce((sum, line) => {
    const qty = Number(line?.quantity ?? 0)
    return sum + (line?.product && Number.isFinite(qty) && qty > 0 ? qty : 0)
  }, 0)
  const serializedLinesCount = watchedLines.filter(
    (line) => line?.product?.tracks_serial === 1,
  ).length

  return (
    <section className="space-y-4">
      <PageHeader
        title="Issue stock"
        description="Record outbound stock leaving the warehouse with a mandatory reason."
      />

      <form
        aria-label="Issue stock form"
        onSubmit={(event) => void form.handleSubmit(prepareIssue)(event)}
        noValidate
        aria-busy={pending}
        className="grid items-start gap-4 lg:grid-cols-12"
      >
        <div className="space-y-4 lg:col-span-8">
          <section className="overflow-hidden rounded-lg border border-border bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background px-4 py-3">
              <h2 className="flex items-center text-[0.9375rem] font-semibold text-foreground">
                <span className="mr-2 rounded border border-po-ordered-border bg-accent-subtle px-1.5 py-0.5 font-mono text-xs font-semibold text-primary">
                  01
                </span>
                Issue reason
              </h2>
              <span className="text-xs text-muted">Mandatory audit classification</span>
            </div>
            <div className="p-4">
              <div className="max-w-md space-y-1.5">
                <label
                  htmlFor="issue-reason"
                  className="text-[0.8125rem] font-semibold text-foreground"
                >
                  Reason <span className="text-destructive">*</span>
                </label>
                <select
                  id="issue-reason"
                  aria-label="Reason"
                  disabled={pending}
                  className="h-9 w-full rounded-md border border-border-strong bg-surface px-3 text-sm text-foreground outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/15"
                  {...form.register('reason_code')}
                >
                  <option value="">Select a reason</option>
                  <option value="SALE">Sale</option>
                  <option value="DAMAGED_LOST">Damaged or lost</option>
                  <option value="RETURN_TO_SUPPLIER">Return to supplier</option>
                  <option value="INTERNAL_USE">Internal use</option>
                </select>
                {form.formState.errors.reason_code && (
                  <p role="alert" className="text-xs font-medium text-destructive">
                    {form.formState.errors.reason_code.message}
                  </p>
                )}
              </div>
            </div>
          </section>

          <section className="overflow-hidden rounded-lg border border-border bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background px-4 py-3">
              <h2 className="flex items-center text-[0.9375rem] font-semibold text-foreground">
                <span className="mr-2 rounded border border-po-ordered-border bg-accent-subtle px-1.5 py-0.5 font-mono text-xs font-semibold text-primary">
                  02
                </span>
                Line items
              </h2>
              <span className="font-mono text-xs tabular-nums text-muted">
                {fields.length} {fields.length === 1 ? 'line' : 'lines'}
              </span>
            </div>
            <div className="space-y-3 p-4">
              {fields.map((field, index) => {
                const line = watchedLines[index]
                const lineError = form.formState.errors.lines?.[index]
                return (
                  <IssueLineRow
                    key={field.id}
                    index={index}
                    product={line?.product ?? null}
                    quantity={line?.quantity ?? 1}
                    serials={line?.serials ?? []}
                    products={products}
                    search={search}
                    isLoading={productSearch.isLoading}
                    error={productSearch.error}
                    disabled={pending}
                    productError={lineError?.product?.message}
                    quantityError={lineError?.quantity?.message}
                    serialsError={lineError?.serials?.message}
                    onSearchChange={setSearch}
                    onProductChange={(product) => {
                      form.setValue(`lines.${index}.product`, product, {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                      form.setValue(`lines.${index}.serials`, [], {
                        shouldDirty: true,
                      })
                      form.clearErrors('lines')
                    }}
                    onQuantityChange={(quantity) => {
                      form.setValue(`lines.${index}.quantity`, quantity, {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                      form.clearErrors('lines')
                    }}
                    onSerialsChange={(serials) => {
                      form.setValue(`lines.${index}.serials`, serials, {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                      form.clearErrors('lines')
                    }}
                    onRemove={() => {
                      remove(index)
                      form.clearErrors('lines')
                    }}
                  />
                )
              })}
              <div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pending}
                  onClick={() => append(createInitialLine())}
                >
                  Add item
                </Button>
              </div>
              {linesRootError && (
                <p role="alert" className="text-xs font-medium text-destructive">
                  {linesRootError}
                </p>
              )}
            </div>

            <div className="flex justify-end border-t border-border bg-surface-subtle px-4 py-3">
              <button
                ref={submitButtonRef}
                type="submit"
                disabled={pending}
                aria-busy={pending || undefined}
                aria-label={pending ? 'Issuing stock...' : 'Issue stock'}
                className="inline-flex h-9 min-w-36 items-center justify-center whitespace-nowrap rounded-md bg-primary px-4 text-sm font-medium text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
              >
                {pending ? (
                  <span
                    className="inline-flex items-center justify-center gap-2"
                    role="status"
                    aria-label="Issuing stock..."
                  >
                    <Spinner decorative className="size-4 text-white" />
                    <span>Issuing stock...</span>
                  </span>
                ) : (
                  'Issue stock'
                )}
              </button>
            </div>
          </section>
        </div>

        <aside className="lg:sticky lg:top-[68px] lg:col-span-4">
          <section
            aria-label="Issue summary"
            className="overflow-hidden rounded-lg border border-border bg-surface"
          >
            <div className="flex items-center justify-between gap-2 border-b border-border bg-background px-4 py-3">
              <h2 className="text-[0.9375rem] font-semibold text-foreground">
                Issue summary
              </h2>
              <Badge variant="default">Outbound</Badge>
            </div>
            <div className="p-4">
              <dl className="divide-y divide-border text-[0.8125rem]">
                <div className="flex items-center justify-between gap-3 py-2 first:pt-0">
                  <dt className="text-muted">Reason</dt>
                  <dd className="font-semibold text-foreground">
                    {formatReasonCode(watchedReason || null)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-muted">Selected lines</dt>
                  <dd className="font-mono font-semibold tabular-nums text-foreground">
                    {selectedLinesCount}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-muted">Units to issue</dt>
                  <dd
                    className={`font-mono font-semibold tabular-nums ${
                      totalUnitsToIssue > 0
                        ? 'text-out-of-stock-inline'
                        : 'text-muted'
                    }`}
                  >
                    {totalUnitsToIssue > 0 ? `-${totalUnitsToIssue}` : '0'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2 last:pb-0">
                  <dt className="text-muted">Serialized lines</dt>
                  <dd className="font-mono font-semibold tabular-nums text-foreground">
                    {serializedLinesCount}
                  </dd>
                </div>
              </dl>
              <p className="mt-3 text-xs text-muted">
                Issuing stock posts immutable negative entries to the stock ledger and requires exact serials for tracked items.
              </p>
            </div>
          </section>
        </aside>
      </form>

      <ConfirmDialog
        open={pendingPayload !== null}
        onOpenChange={(open) => {
          if (!open && !pending) setPendingPayload(null)
        }}
        onConfirm={() => void confirmSubmit()}
        title="Confirm stock issue?"
        description={
          pendingPayload
            ? formatIssueConfirmDescription(
                pendingPayload.reason_code,
                pendingPayload.lines,
              )
            : ''
        }
        confirmLabel="Confirm issue"
        confirmDisabled={pending}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          submitButtonRef.current?.focus()
        }}
      />
    </section>
  )
}
