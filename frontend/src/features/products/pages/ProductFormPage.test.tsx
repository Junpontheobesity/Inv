import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/lib/apiClient'

const defaultProduct = () => ({
  id: 12,
  sku: 'SPK-001',
  name: 'Bluetooth Speaker',
  category: 3,
  category_name: 'Audio',
  description: 'Portable',
  unit_cost: '25.00',
  selling_price: '39.99',
  reorder_level: 5,
  quantity_on_hand: 3,
  tracks_serial: 0,
  is_active: true,
  has_image: false,
  image_url: null as string | null,
  image_name: null as string | null,
  created_at: '2026-12-15T00:00:00Z',
  updated_at: '2026-12-15T00:00:00Z',
})

const mocks = vi.hoisted(() => ({
  createMutate: vi.fn(),
  updateMutate: vi.fn(),
  categoriesData: {
    count: 1,
    next: null,
    previous: null,
    results: [{ id: 3, name: 'Audio' }],
  } as {
    count: number
    next: null
    previous: null
    results: Array<{ id: number; name: string }>
  } | undefined,
  productData: {
    id: 12,
    sku: 'SPK-001',
    name: 'Bluetooth Speaker',
    category: 3,
    category_name: 'Audio',
    description: 'Portable',
    unit_cost: '25.00',
    selling_price: '39.99',
    reorder_level: 5,
    quantity_on_hand: 3,
    tracks_serial: 0,
    is_active: true,
    has_image: false,
    image_url: null as string | null,
    image_name: null as string | null,
    created_at: '2026-12-15T00:00:00Z',
    updated_at: '2026-12-15T00:00:00Z',
  },
}))

vi.mock('@/features/products/hooks', () => ({
  useCreateProduct: () => ({
    mutateAsync: mocks.createMutate,
    isPending: false,
  }),
  useUpdateProduct: () => ({
    mutateAsync: mocks.updateMutate,
    isPending: false,
  }),
  useProduct: () => ({
    isLoading: false,
    error: null,
    data: mocks.productData,
  }),
}))

vi.mock('@/features/categories/hooks', () => ({
  useCategories: () => ({
    data: mocks.categoriesData,
  }),
}))

import { ProductFormPage } from './ProductFormPage'

describe('ProductFormPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.productData = defaultProduct()
    mocks.categoriesData = {
      count: 1,
      next: null,
      previous: null,
      results: [{ id: 3, name: 'Audio' }],
    }
    mocks.createMutate.mockResolvedValue({ id: 12 })
    mocks.updateMutate.mockResolvedValue({ id: 12 })
  })

  it('creates a product without stock or timestamp fields', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/products/new']}>
        <Routes>
          <Route path="/products/new" element={<ProductFormPage />} />
          <Route path="/products/:id" element={<div>Product saved</div>} />
        </Routes>
      </MemoryRouter>,
    )

    await user.type(screen.getByLabelText('SKU'), 'SPK-002')
    await user.type(screen.getByLabelText('Name'), 'USB Speaker')
    await user.type(screen.getByLabelText('Description'), 'Desktop speaker')
    await user.type(screen.getByLabelText('Unit cost'), '30')
    await user.type(screen.getByLabelText('Selling price'), '45')
    await user.type(screen.getByLabelText('Reorder level'), '6')

    await user.click(screen.getByRole('button', { name: 'Create product' }))

    await waitFor(() => expect(mocks.createMutate).toHaveBeenCalled())
    const payload = mocks.createMutate.mock.calls[0][0]
    expect(payload).not.toHaveProperty('quantity_on_hand')
    expect(payload).not.toHaveProperty('created_at')
    expect(payload).not.toHaveProperty('updated_at')
  })

  it('updates the live spec sheet summary using formatCurrency and serial toggle state', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/products/new']}>
        <Routes>
          <Route path="/products/new" element={<ProductFormPage />} />
        </Routes>
      </MemoryRouter>,
    )

    await user.type(screen.getByLabelText('SKU'), 'aud-mic-014')
    await user.type(screen.getByLabelText('Unit cost'), '820.00')
    await user.type(screen.getByLabelText('Selling price'), '1099.00')
    await user.clear(screen.getByLabelText('Reorder level'))
    await user.type(screen.getByLabelText('Reorder level'), '5')
    await user.click(screen.getByLabelText('Track serial numbers'))

    const summary = screen.getByRole('region', { name: 'Spec sheet summary' })
    expect(within(summary).getByText('AUD-MIC-014')).toBeInTheDocument()
    expect(within(summary).getByText('Audio')).toBeInTheDocument()
    expect(within(summary).getByText('$820.00')).toBeInTheDocument()
    expect(within(summary).getByText('$1,099.00')).toBeInTheDocument()
    expect(within(summary).getByText('$279.00')).toBeInTheDocument()
    expect(within(summary).getByText('25.4%')).toBeInTheDocument()
    expect(within(summary).getByText('5 units')).toBeInTheDocument()
    expect(within(summary).getByText('0 units')).toBeInTheDocument()
    expect(within(summary).getByText('Enabled')).toBeInTheDocument()
  })

  it('auto-selects the first category when categories load asynchronously in create mode', async () => {
    mocks.categoriesData = undefined
    const user = userEvent.setup()

    const { rerender } = render(
      <MemoryRouter initialEntries={['/products/new']}>
        <Routes>
          <Route path="/products/new" element={<ProductFormPage />} />
          <Route path="/products/:id" element={<div>Product saved</div>} />
        </Routes>
      </MemoryRouter>,
    )

    mocks.categoriesData = {
      count: 1,
      next: null,
      previous: null,
      results: [{ id: 3, name: 'Audio' }],
    }
    rerender(
      <MemoryRouter initialEntries={['/products/new']}>
        <Routes>
          <Route path="/products/new" element={<ProductFormPage />} />
          <Route path="/products/:id" element={<div>Product saved</div>} />
        </Routes>
      </MemoryRouter>,
    )

    await user.type(screen.getByLabelText('SKU'), 'ASYNC-001')
    await user.type(screen.getByLabelText('Name'), 'Async Item')
    await user.type(screen.getByLabelText('Unit cost'), '10')
    await user.type(screen.getByLabelText('Selling price'), '20')
    await user.click(screen.getByRole('button', { name: 'Create product' }))

    await waitFor(() => expect(mocks.createMutate).toHaveBeenCalled())
    expect(mocks.createMutate.mock.calls[0][0].category).toBe(3)
  })

  it('submits serial tracking as 1 or 0 and preserves image uploads', async () => {
    const user = userEvent.setup()
    const file = new File(['png-bytes'], 'device.png', { type: 'image/png' })
    render(
      <MemoryRouter initialEntries={['/products/new']}>
        <Routes>
          <Route path="/products/new" element={<ProductFormPage />} />
          <Route path="/products/:id" element={<div>Product saved</div>} />
        </Routes>
      </MemoryRouter>,
    )

    await user.type(screen.getByLabelText('SKU'), 'SER-001')
    await user.type(screen.getByLabelText('Name'), 'Serial Device')
    await user.type(screen.getByLabelText('Unit cost'), '20')
    await user.type(screen.getByLabelText('Selling price'), '30')
    await user.click(screen.getByLabelText('Track serial numbers'))
    await user.upload(screen.getByLabelText('Catalog image'), file)
    await user.click(screen.getByRole('button', { name: 'Create product' }))

    await waitFor(() => expect(mocks.createMutate).toHaveBeenCalled())
    expect(mocks.createMutate.mock.calls[0][0].tracks_serial).toBe(1)
    expect(mocks.createMutate.mock.calls[0][0].image).toBe(file)
  })

  it('renders edit mode for a serialized product without editable stock fields and submits updates', async () => {
    mocks.productData = {
      ...defaultProduct(),
      sku: 'CMP-LTP-015',
      name: '14-inch Business Laptop',
      unit_cost: '820.00',
      selling_price: '1099.00',
      reorder_level: 2,
      quantity_on_hand: 7,
      tracks_serial: 1,
      is_active: false,
    }
    const user = userEvent.setup()

    render(
      <MemoryRouter initialEntries={['/products/12/edit']}>
        <Routes>
          <Route path="/products/:id/edit" element={<ProductFormPage />} />
          <Route path="/products/:id" element={<div>Product saved</div>} />
        </Routes>
      </MemoryRouter>,
    )

    expect(
      screen.getByRole('heading', { name: 'Edit product' }),
    ).toBeInTheDocument()
    expect(screen.queryByLabelText('Quantity on hand')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Created at')).not.toBeInTheDocument()

    expect(screen.getByLabelText('SKU')).toHaveValue('CMP-LTP-015')
    expect(screen.getByLabelText('Name')).toHaveValue('14-inch Business Laptop')
    expect(screen.getByLabelText('Unit cost')).toHaveValue('820.00')
    expect(screen.getByLabelText('Selling price')).toHaveValue('1099.00')
    expect(screen.getByLabelText('Track serial numbers')).toBeChecked()
    expect(screen.getByLabelText('Active')).not.toBeChecked()

    const summary = screen.getByRole('region', { name: 'Spec sheet summary' })
    expect(within(summary).getByText('Current stock')).toBeInTheDocument()
    expect(within(summary).getByText('7 units')).toBeInTheDocument()
    expect(within(summary).getByText('$1,099.00')).toBeInTheDocument()
    expect(within(summary).getByText('Enabled')).toBeInTheDocument()
    expect(within(summary).getByText('Inactive')).toBeInTheDocument()

    await user.click(screen.getByLabelText('Active'))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() => expect(mocks.updateMutate).toHaveBeenCalled())
    expect(mocks.updateMutate.mock.calls[0][0]).toMatchObject({
      sku: 'CMP-LTP-015',
      name: '14-inch Business Laptop',
      category: 3,
      unit_cost: '820.00',
      selling_price: '1099.00',
      reorder_level: 2,
      tracks_serial: 1,
      is_active: true,
    })
  })

  it('shows backend validation errors on tracks_serial in edit mode', async () => {
    mocks.productData = {
      ...defaultProduct(),
      tracks_serial: 1,
    }
    mocks.updateMutate.mockRejectedValue(
      new ApiError({
        code: 'validation_error',
        message: 'The submitted data is invalid.',
        details: {
          tracks_serial: [
            'Cannot change serial tracking after stock transactions exist.',
          ],
        },
      }),
    )
    const user = userEvent.setup()

    render(
      <MemoryRouter initialEntries={['/products/12/edit']}>
        <Routes>
          <Route path="/products/:id/edit" element={<ProductFormPage />} />
        </Routes>
      </MemoryRouter>,
    )

    await user.click(screen.getByLabelText('Track serial numbers'))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(
      await screen.findByText(
        'Cannot change serial tracking after stock transactions exist.',
      ),
    ).toBeInTheDocument()
  })

  it('shows backend field errors beside the matching field', async () => {
    mocks.createMutate.mockRejectedValue(
      new ApiError({
        code: 'validation_error',
        message: 'The submitted data is invalid.',
        details: { sku: ['A product with this SKU already exists.'] },
      }),
    )
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/products/new']}>
        <Routes>
          <Route path="/products/new" element={<ProductFormPage />} />
        </Routes>
      </MemoryRouter>,
    )

    await user.type(screen.getByLabelText('SKU'), 'SPK-002')
    await user.type(screen.getByLabelText('Name'), 'USB Speaker')
    await user.type(screen.getByLabelText('Unit cost'), '30')
    await user.type(screen.getByLabelText('Selling price'), '45')
    await user.click(screen.getByRole('button', { name: 'Create product' }))

    expect(
      await screen.findByText('A product with this SKU already exists.'),
    ).toBeInTheDocument()
  })
})
