import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  invalidateQueries: vi.fn(),
  useQuery: vi.fn((options) => options),
  useQueries: vi.fn((options) => options),
  useMutation: vi.fn((options) => options),
  useQueryClient: vi.fn(),
}))

vi.mock('@tanstack/react-query', () => ({
  useQuery: mocks.useQuery,
  useQueries: mocks.useQueries,
  useMutation: mocks.useMutation,
  useQueryClient: () => ({ invalidateQueries: mocks.invalidateQueries }),
}))

import { dashboardKeys, productKeys, reportKeys } from '@/lib/queryKeys'
import {
  useCreateProduct,
  useProduct,
  useProductsByIds,
  useProductSearch,
  useProductSerials,
  useUpdateProduct,
} from './hooks'

describe('useProduct', () => {
  it('does not query the detail endpoint for an invalid create-form id', () => {
    const query = useProduct(0)

    expect(
      (query as unknown as { enabled?: boolean }).enabled,
    ).toBe(false)
  })
})

describe('useProductSerials', () => {
  it('disables the query for invalid product ids or when explicitly disabled', () => {
    const invalidIdQuery = useProductSerials(0, { page: 1, page_size: 20 })
    const disabledQuery = useProductSerials(
      12,
      { status: 'IN_STOCK', page: 1, page_size: 20 },
      { enabled: false },
    )

    expect(
      (invalidIdQuery as unknown as { enabled?: boolean }).enabled,
    ).toBe(false)
    expect(
      (disabledQuery as unknown as { enabled?: boolean }).enabled,
    ).toBe(false)
  })

  it('uses productKeys.serialList for the query key', () => {
    const params = { status: 'OUT' as const, page: 2, page_size: 20 }
    const query = useProductSerials(12, params)

    expect(
      (query as unknown as { queryKey?: unknown }).queryKey,
    ).toEqual(productKeys.serialList(12, params))
    expect(
      (query as unknown as { enabled?: boolean }).enabled,
    ).toBe(true)
  })
})

describe('product mutation invalidation', () => {
  beforeEach(() => {
    mocks.invalidateQueries.mockClear()
  })

  it('invalidates products list, dashboard, and reports on create', () => {
    const mutation = useCreateProduct() as unknown as { onSuccess: () => void }
    mutation.onSuccess()

    expect(mocks.invalidateQueries).toHaveBeenCalledWith({
      queryKey: productKeys.lists(),
    })
    expect(mocks.invalidateQueries).toHaveBeenCalledWith({
      queryKey: dashboardKeys.all,
    })
    expect(mocks.invalidateQueries).toHaveBeenCalledWith({
      queryKey: reportKeys.all,
    })
  })

  it('invalidates products list, detail, dashboard, and reports on update', () => {
    const mutation = useUpdateProduct(12) as unknown as { onSuccess: () => void }
    mutation.onSuccess()

    expect(mocks.invalidateQueries).toHaveBeenCalledWith({
      queryKey: productKeys.lists(),
    })
    expect(mocks.invalidateQueries).toHaveBeenCalledWith({
      queryKey: productKeys.detail(12),
    })
    expect(mocks.invalidateQueries).toHaveBeenCalledWith({
      queryKey: dashboardKeys.all,
    })
    expect(mocks.invalidateQueries).toHaveBeenCalledWith({
      queryKey: reportKeys.all,
    })
  })
})

describe('useProductsByIds', () => {
  it('builds detail queries using productKeys.detail and disables invalid ids', () => {
    const result = useProductsByIds([12, 0, -1]) as unknown as {
      queries: Array<{ queryKey: unknown; enabled: boolean }>
    }

    expect(result.queries).toHaveLength(3)
    expect(result.queries[0].queryKey).toEqual(productKeys.detail(12))
    expect(result.queries[0].enabled).toBe(true)
    expect(result.queries[1].enabled).toBe(false)
    expect(result.queries[2].enabled).toBe(false)
  })
})

describe('useProductSearch', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('debounces non-empty search terms and clears immediately when emptied', async () => {
    vi.useFakeTimers()
    const { result, rerender } = renderHook(
      ({ search }: { search: string }) => useProductSearch(search, 250),
      { initialProps: { search: '' } },
    )

    expect(
      (result.current as unknown as { queryKey: unknown }).queryKey,
    ).toEqual(productKeys.search(''))

    rerender({ search: 'lap' })
    expect(
      (result.current as unknown as { queryKey: unknown }).queryKey,
    ).toEqual(productKeys.search(''))

    rerender({ search: '  laptop  ' })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(249)
    })
    expect(
      (result.current as unknown as { queryKey: unknown }).queryKey,
    ).toEqual(productKeys.search(''))

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1)
    })
    expect(
      (result.current as unknown as { queryKey: unknown }).queryKey,
    ).toEqual(productKeys.search('laptop'))

    rerender({ search: '' })
    expect(
      (result.current as unknown as { queryKey: unknown }).queryKey,
    ).toEqual(productKeys.search(''))
  })
})
