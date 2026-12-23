import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/lib/apiClient'
import type { PurchaseOrder } from '../types'
import { PurchaseOrderReceiveDrawer } from './PurchaseOrderReceiveDrawer'

const mocks = vi.hoisted(() => ({
  receiveMutate: vi.fn(),
  getProduct: vi.fn(),
  requestKey: 'key-1',
  regenerateRequestKey: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}))

vi.mock('@/features/products/api', () => ({
  getProduct: mocks.getProduct,
}))

vi.mock('@/features/stock/hooks', () => ({
  useReceiveStock: () => ({
    mutateAsync: mocks.receiveMutate,
    isPending: false,
  }),
}))

vi.mock('@/features/stock/useRequestKey', () => ({
  useRequestKey: () => ({
    requestKey: mocks.requestKey,
    regenerateRequestKey: mocks.regenerateRequestKey,
  }),
}))

vi.mock('sonner', () => ({
  toast: {
    error: mocks.toastError,
    success: mocks.toastSuccess,
  },
}))

const purchaseOrder: PurchaseOrder = {
  id: 21,
  po_number: 'PO-000021',
  supplier: 8,
  supplier_name: 'SHARK Vendor',
  status: 'ORDERED',
  order_date: '2026-12-15',
  expected_date: '2026-12-22',
  notes: null,
  created_by: 3,
  line_count: 1,
  outstanding_quantity: 4,
  total_cost: '34.00',
  lines: [
    {
      id: 42,
      product: 13,
      quantity_ordered: 4,
      quantity_received: 0,
      unit_cost: '8.50',
    },
  ],
  created_at: '2026-12-15T00:00:00Z',
  updated_at: '2026-12-15T00:00:00Z',
}

function DrawerHarness({ onRefetch }: { onRefetch: () => void }) {
  const [open, setOpen] = useState(true)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Reopen drawer
      </button>
      <PurchaseOrderReceiveDrawer
        open={open}
        onOpenChange={setOpen}
        purchaseOrder={purchaseOrder}
        outstandingLines={purchaseOrder.lines}
        onRefetchPurchaseOrder={onRefetch}
      />
    </>
  )
}

describe('PurchaseOrderReceiveDrawer', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.requestKey = 'key-1'
    mocks.getProduct.mockResolvedValue({
      id: 13,
      sku: 'CABLE-013',
      name: 'USB-C Cable',
      unit_cost: '8.50',
      quantity_on_hand: 16,
      is_active: true,
      tracks_serial: 0,
    })
  })

  it('regenerates request_key, clears the form, and refetches the PO when closed after a 409 idempotency_conflict', async () => {
    const onRefetch = vi.fn()
    mocks.receiveMutate.mockRejectedValueOnce(
      new ApiError({
        code: 'idempotency_conflict',
        status: 409,
        message:
          'The request key was already used with a different stock operation or payload.',
        details: {},
      }),
    )
    const user = userEvent.setup()
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    render(
      <QueryClientProvider client={queryClient}>
        <DrawerHarness onRefetch={onRefetch} />
      </QueryClientProvider>,
    )

    const qtyInput = await screen.findByRole('spinbutton', {
      name: /Received quantity for USB-C Cable, line 1/,
    })
    await user.type(qtyInput, '2')
    await user.click(screen.getByRole('button', { name: 'Receive stock' }))

    const dialogs = await screen.findAllByRole('dialog')
    const confirmDialog = dialogs[dialogs.length - 1]
    await user.click(
      within(confirmDialog).getByRole('button', { name: 'Confirm receipt' }),
    )

    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledTimes(1))
    expect(mocks.regenerateRequestKey).not.toHaveBeenCalled()
    expect(onRefetch).not.toHaveBeenCalled()
    expect(qtyInput).toHaveValue(2)

    await user.click(screen.getByRole('button', { name: 'Close receive drawer' }))

    expect(mocks.regenerateRequestKey).toHaveBeenCalledTimes(1)
    expect(onRefetch).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole('button', { name: 'Reopen drawer' }))
    const reopenedInput = await screen.findByRole('spinbutton', {
      name: /Received quantity for USB-C Cable, line 1/,
    })
    expect(reopenedInput).toHaveValue(null)
  })
})
