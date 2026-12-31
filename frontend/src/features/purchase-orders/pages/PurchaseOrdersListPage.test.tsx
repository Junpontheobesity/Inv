import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PurchaseOrder } from '../types'

function makePurchaseOrder(
  overrides: Partial<PurchaseOrder> = {},
): PurchaseOrder {
  return {
    id: 21,
    po_number: 'PO-000021',
    supplier: 8,
    supplier_name: 'SHARK Vendor',
    status: 'DRAFT',
    order_date: '2026-12-15',
    expected_date: '2026-12-22',
    notes: 'December restock',
    created_by: 3,
    line_count: 1,
    outstanding_quantity: 5,
    total_cost: '1499.95',
    lines: [
      {
        id: 41,
        product: 12,
        quantity_ordered: 5,
        quantity_received: 0,
        unit_cost: '299.99',
      },
    ],
    created_at: '2026-12-15T00:00:00Z',
    updated_at: '2026-12-15T00:00:00Z',
    ...overrides,
  }
}

const mocks = vi.hoisted(() => ({
  role: 'admin' as 'admin' | 'storekeeper',
  suppliers: [
    { id: 8, name: 'SHARK Vendor', is_active: true },
    { id: 142, name: 'Page Two Supply Co', is_active: true },
    { id: 205, name: 'Legacy Inactive Vendor', is_active: false },
  ],
  purchaseOrders: {
    isLoading: false,
    error: null,
    data: {
      count: 1,
      next: null,
      previous: null,
      results: [] as PurchaseOrder[],
    },
  },
  purchaseOrderParams: [] as Array<{
    page: number
    page_size: number
    status?: string
    supplier?: number
  }>,
}))

vi.mock('@/features/auth/useAuth', () => ({
  useAuth: () => ({ role: mocks.role }),
}))

vi.mock('@/features/suppliers/hooks', () => ({
  useAllSuppliers: () => ({
    isLoading: false,
    error: null,
    data: mocks.suppliers,
  }),
}))

vi.mock('@/features/purchase-orders/hooks', () => ({
  usePurchaseOrders: (params: {
    page: number
    page_size: number
    status?: string
    supplier?: number
  }) => {
    mocks.purchaseOrderParams.push(params)
    return mocks.purchaseOrders
  },
}))

import { PurchaseOrdersListPage } from './PurchaseOrdersListPage'

function LocationOutput() {
  const location = useLocation()
  return <output data-testid="location-search">{location.search}</output>
}

function renderPurchaseOrders(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <PurchaseOrdersListPage />
      <LocationOutput />
    </MemoryRouter>,
  )
}

function getLocationParams() {
  const search = screen.getByTestId('location-search').textContent ?? ''
  return Object.fromEntries(new URLSearchParams(search))
}

describe('PurchaseOrdersListPage', () => {
  beforeEach(() => {
    mocks.role = 'admin'
    mocks.purchaseOrders.data.results = [makePurchaseOrder()]
    mocks.purchaseOrders.data.count = 1
    mocks.purchaseOrderParams.length = 0
  })

  it('maps URL filters and paging to the purchase-order query', () => {
    renderPurchaseOrders(
      '/purchase-orders?status=ORDERED&supplier=8&page=3&tab=archive',
    )

    expect(
      mocks.purchaseOrderParams[mocks.purchaseOrderParams.length - 1],
    ).toEqual({
      page: 3,
      page_size: 20,
      status: 'ORDERED',
      supplier: 8,
    })
  })

  it('ignores non-numeric supplier query params instead of forwarding NaN', () => {
    renderPurchaseOrders('/purchase-orders?supplier=abc')

    expect(
      mocks.purchaseOrderParams[mocks.purchaseOrderParams.length - 1],
    ).toEqual({
      page: 1,
      page_size: 20,
      status: undefined,
      supplier: undefined,
    })
  })

  it('shows purchase orders and an admin-only create action', () => {
    renderPurchaseOrders('/purchase-orders')
    expect(
      screen.getByRole('heading', { name: 'Purchase orders' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'PO-000021' })).toHaveAttribute(
      'href',
      '/purchase-orders/21',
    )
    expect(
      screen.getByRole('link', { name: 'New purchase order' }),
    ).toBeInTheDocument()
    expect(screen.getAllByText('SHARK Vendor').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByRole('columnheader', { name: 'Outstanding' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Total cost' })).toBeInTheDocument()
    expect(screen.getByText('$1,499.95')).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Status' })).not.toBeInTheDocument()
  })

  it('preserves other URL parameters and resets paging when status changes', async () => {
    const user = userEvent.setup()
    renderPurchaseOrders(
      '/purchase-orders?status=DRAFT&supplier=8&page=3&tab=archive',
    )

    await user.click(screen.getByRole('button', { name: 'Ordered' }))

    expect(getLocationParams()).toEqual({
      status: 'ORDERED',
      supplier: '8',
      tab: 'archive',
    })
  })

  it('lets users filter by suppliers beyond the first page and resets paging', async () => {
    const user = userEvent.setup()
    renderPurchaseOrders(
      '/purchase-orders?status=ORDERED&supplier=8&page=3&tab=archive',
    )

    const supplierSelect = screen.getByLabelText('Supplier')
    expect(
      screen.getByRole('option', { name: 'Page Two Supply Co' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('option', { name: 'Legacy Inactive Vendor (Inactive)' }),
    ).toBeInTheDocument()

    await user.selectOptions(supplierSelect, '142')

    expect(getLocationParams()).toEqual({
      status: 'ORDERED',
      tab: 'archive',
      supplier: '142',
    })
  })

  it('preserves a URL supplier filter even if that supplier is not yet in loaded options', () => {
    renderPurchaseOrders('/purchase-orders?supplier=999')

    const supplierSelect = screen.getByLabelText('Supplier')
    expect(supplierSelect).toHaveValue('999')
    expect(
      screen.getByRole('option', { name: 'Supplier #999' }),
    ).toBeInTheDocument()
  })

  it('preserves filters and unrelated URL parameters when changing pages', async () => {
    const user = userEvent.setup()
    mocks.purchaseOrders.data.count = 41
    renderPurchaseOrders(
      '/purchase-orders?status=ORDERED&supplier=8&page=1&tab=archive',
    )

    await user.click(screen.getByRole('button', { name: 'Next page' }))

    expect(getLocationParams()).toEqual({
      status: 'ORDERED',
      supplier: '8',
      page: '2',
      tab: 'archive',
    })
  })

  it('hides the create action from storekeepers', () => {
    mocks.role = 'storekeeper'
    renderPurchaseOrders('/purchase-orders')

    expect(
      screen.queryByRole('link', { name: 'New purchase order' }),
    ).not.toBeInTheDocument()
  })

  it('shows a Receive link only for ORDERED and PARTIALLY_RECEIVED orders with outstanding units', () => {
    mocks.purchaseOrders.data.results = [
      makePurchaseOrder({ id: 21, po_number: 'PO-000021', status: 'DRAFT', outstanding_quantity: 5 }),
      makePurchaseOrder({ id: 22, po_number: 'PO-000022', status: 'ORDERED', outstanding_quantity: 4 }),
      makePurchaseOrder({ id: 23, po_number: 'PO-000023', status: 'PARTIALLY_RECEIVED', outstanding_quantity: 2 }),
      makePurchaseOrder({ id: 24, po_number: 'PO-000024', status: 'RECEIVED', outstanding_quantity: 0 }),
      makePurchaseOrder({ id: 25, po_number: 'PO-000025', status: 'CANCELLED', outstanding_quantity: 0 }),
      makePurchaseOrder({ id: 26, po_number: 'PO-000026', status: 'ORDERED', outstanding_quantity: 0 }),
    ]
    mocks.purchaseOrders.data.count = mocks.purchaseOrders.data.results.length

    renderPurchaseOrders('/purchase-orders')

    expect(screen.getByRole('columnheader', { name: 'Action' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Receive PO-000022' })).toHaveAttribute(
      'href',
      '/purchase-orders/22/receive',
    )
    expect(screen.getByRole('link', { name: 'Receive PO-000023' })).toHaveAttribute(
      'href',
      '/purchase-orders/23/receive',
    )
    expect(screen.queryByRole('link', { name: 'Receive PO-000021' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Receive PO-000024' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Receive PO-000025' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Receive PO-000026' })).not.toBeInTheDocument()
  })

  it('shows the Receive link for storekeepers on receivable orders', () => {
    mocks.role = 'storekeeper'
    mocks.purchaseOrders.data.results = [
      makePurchaseOrder({ id: 22, po_number: 'PO-000022', status: 'ORDERED', outstanding_quantity: 3 }),
    ]

    renderPurchaseOrders('/purchase-orders')

    expect(screen.getByRole('link', { name: 'Receive PO-000022' })).toHaveAttribute(
      'href',
      '/purchase-orders/22/receive',
    )
    expect(
      screen.queryByRole('link', { name: 'New purchase order' }),
    ).not.toBeInTheDocument()
  })
})
