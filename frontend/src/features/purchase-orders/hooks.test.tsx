import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import { type PropsWithChildren } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { dashboardKeys, purchaseOrderKeys, reportKeys } from '@/lib/queryKeys'
import {
  cancelPurchaseOrder,
  createPurchaseOrder,
  getPurchaseOrder,
  getPurchaseOrders,
  markPurchaseOrderOrdered,
  updatePurchaseOrder,
} from './api'
import {
  useCreatePurchaseOrder,
  useUpdatePurchaseOrder,
} from './hooks'
import type { PurchaseOrder } from './types'

vi.mock('./api', () => ({
  cancelPurchaseOrder: vi.fn(),
  createPurchaseOrder: vi.fn(),
  getPurchaseOrder: vi.fn(),
  getPurchaseOrders: vi.fn(),
  markPurchaseOrderOrdered: vi.fn(),
  updatePurchaseOrder: vi.fn(),
}))

const purchaseOrder: PurchaseOrder = {
  id: 17,
  po_number: 'PO-0017',
  supplier: 4,
  supplier_name: 'Supplier',
  status: 'DRAFT',
  order_date: null,
  expected_date: null,
  notes: null,
  created_by: 1,
  line_count: 1,
  outstanding_quantity: 3,
  total_cost: '30.00',
  lines: [
    {
      id: 1,
      product: 8,
      quantity_ordered: 3,
      quantity_received: 0,
      unit_cost: '10.00',
    },
  ],
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

describe('purchase order mutation cache invalidation', () => {
  let queryClient: QueryClient

  beforeEach(() => {
    vi.resetAllMocks()
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    vi.mocked(createPurchaseOrder).mockResolvedValue(purchaseOrder)
    vi.mocked(updatePurchaseOrder).mockResolvedValue(purchaseOrder)
    vi.mocked(markPurchaseOrderOrdered).mockResolvedValue(purchaseOrder)
    vi.mocked(cancelPurchaseOrder).mockResolvedValue(purchaseOrder)
    vi.mocked(getPurchaseOrder).mockResolvedValue(purchaseOrder)
    vi.mocked(getPurchaseOrders).mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [purchaseOrder],
    })
  })

  function createWrapper() {
    return function Wrapper({ children }: PropsWithChildren) {
      return (
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      )
    }
  }

  it('invalidates list, dashboard, and report data after creating a PO', async () => {
    const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')
    const { result } = renderHook(() => useCreatePurchaseOrder(), {
      wrapper: createWrapper(),
    })

    await act(async () => {
      await result.current.mutateAsync({
        supplier: 4,
        lines: [{ product: 8, quantity_ordered: 3, unit_cost: '10.00' }],
      })
    })

    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: purchaseOrderKeys.lists(),
    })
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: dashboardKeys.all,
    })
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: reportKeys.all,
    })
    expect(invalidateQueries).toHaveBeenCalledTimes(3)
  })

  it('also invalidates the affected detail after editing a PO', async () => {
    const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')
    const { result } = renderHook(() => useUpdatePurchaseOrder(purchaseOrder.id), {
      wrapper: createWrapper(),
    })

    await act(async () => {
      await result.current.mutateAsync({ notes: 'Updated' })
    })

    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: purchaseOrderKeys.lists(),
    })
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: purchaseOrderKeys.detail(purchaseOrder.id),
    })
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: dashboardKeys.all,
    })
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: reportKeys.all,
    })
    expect(invalidateQueries).toHaveBeenCalledTimes(4)
  })
})
