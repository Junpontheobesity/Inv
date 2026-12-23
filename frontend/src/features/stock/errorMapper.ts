import type { ApiError } from '@/lib/apiClient'

export const IDEMPOTENCY_CONFLICT_GUIDANCE =
  'Check stock history to verify whether this operation was already recorded before retrying.'

export function isIdempotencyConflict(error: ApiError): boolean {
  return error.code === 'idempotency_conflict' || error.status === 409
}

export function formatIdempotencyConflictMessage(error: ApiError): string {
  const base = error.message.trim()
  if (!base) return IDEMPOTENCY_CONFLICT_GUIDANCE
  if (base.toLowerCase().includes('stock history')) return base
  const punctuated = base.endsWith('.') ? base : `${base}.`
  return `${punctuated} ${IDEMPOTENCY_CONFLICT_GUIDANCE}`
}

export interface StockErrorMapping {
  fieldErrors: Record<string, string>
  unmappedMessage: string | null
}

export interface StockErrorMappingContext {
  fieldNames?: Record<string, string>
  productField?: string
  getProductName?: (productId: number) => string | undefined
}

function firstMessage(value: unknown): string | null {
  if (typeof value === 'string') return value
  if (Array.isArray(value)) {
    const first = value.find((item) => typeof item === 'string')
    return typeof first === 'string' ? first : null
  }
  return null
}

function detailNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

export function mapStockApiError(
  error: ApiError,
  context: StockErrorMappingContext = {},
): StockErrorMapping {
  if (isIdempotencyConflict(error)) {
    return {
      fieldErrors: {},
      unmappedMessage: formatIdempotencyConflictMessage(error),
    }
  }

  if (error.code === 'insufficient_stock') {
    const productId = detailNumber(error.details.product_id)
    const available = detailNumber(error.details.available)
    const requested = detailNumber(error.details.requested)
    const productName =
      productId !== null
        ? context.getProductName?.(productId) ?? `Product #${productId}`
        : 'the product'
    const availableText = available?.toString() ?? 'unknown'
    const requestedText = requested?.toString() ?? 'unknown'

    return {
      fieldErrors: {
        [context.productField ?? 'lines']:
          `Insufficient stock for ${productName}: ${availableText} available, ${requestedText} requested.`,
      },
      unmappedMessage: null,
    }
  }

  const fieldNames = context.fieldNames ?? {}
  const fieldErrors: Record<string, string> = {}
  let hasMappedDetail = false
  let hasUnmappedDetail = false

  for (const [detailKey, detailValue] of Object.entries(error.details)) {
    const fieldName = fieldNames[detailKey]
    const message = firstMessage(detailValue)
    if (fieldName && message) {
      fieldErrors[fieldName] = message
      hasMappedDetail = true
    } else {
      hasUnmappedDetail = true
    }
  }

  if (!hasMappedDetail && !hasUnmappedDetail) {
    return { fieldErrors, unmappedMessage: error.message }
  }

  if (!hasMappedDetail) {
    return { fieldErrors, unmappedMessage: error.message }
  }

  return {
    fieldErrors,
    unmappedMessage: hasUnmappedDetail ? error.message : null,
  }
}
