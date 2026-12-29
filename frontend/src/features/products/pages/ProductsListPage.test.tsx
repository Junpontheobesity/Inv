import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

const mocks = vi.hoisted(() => ({
  role: 'admin' as 'admin' | 'storekeeper',
  products: {
    isLoading: false,
    error: null,
    data: {
      count: 1,
      next: null,
      previous: null,
      results: [
        {
          id: 12,
          sku: 'SPK-001',
          name: 'Bluetooth Speaker',
          category: 3,
          category_name: 'Audio',
          description: 'Portable speaker',
          unit_cost: '25.00',
          selling_price: '39.99',
          reorder_level: 5,
          quantity_on_hand: 3,
          stock_status: 'LOW_STOCK',
          tracks_serial: 0,
          is_active: true,
          has_image: false,
          image_url: null as string | null,
          created_at: '2026-12-15T00:00:00Z',
          updated_at: '2026-12-15T00:00:00Z',
        },
      ],
    },
  },
  updateMutate: vi.fn(),
  imageGet: vi.fn(),
  productParams: undefined as Record<string, unknown> | undefined,
}))

vi.mock('@/lib/apiClient', () => ({
  apiClient: { get: mocks.imageGet },
}))

vi.mock('@/features/auth/useAuth', () => ({
  useAuth: () => ({ role: mocks.role }),
}))

vi.mock('@/features/products/hooks', () => ({
  useProducts: (params: Record<string, unknown>) => {
    mocks.productParams = params
    return mocks.products
  },
  useUpdateProduct: () => ({
    mutateAsync: mocks.updateMutate,
    isPending: false,
  }),
}))

vi.mock('@/features/categories/hooks', () => ({
  useCategories: () => ({
    data: {
      count: 1,
      next: null,
      previous: null,
      results: [{ id: 3, name: 'Audio' }],
    },
  }),
}))

import { ProductsListPage } from './ProductsListPage'

function LocationOutput() {
  const location = useLocation()
  return (
    <output data-testid="location-search">{location.search}</output>
  )
}

beforeAll(() => {
  if (!Element.prototype.scrollIntoView) {
    Object.defineProperty(Element.prototype, 'scrollIntoView', {
      value: vi.fn(),
      writable: true,
    })
  }
})

describe('ProductsListPage', () => {
  beforeEach(() => {
    mocks.role = 'admin'
    mocks.products.data.results[0].is_active = true
    mocks.products.data.results[0].stock_status = 'LOW_STOCK'
    mocks.products.data.results[0].has_image = false
    mocks.products.data.results[0].image_url = null
    mocks.updateMutate.mockReset()
    mocks.imageGet.mockReset()
    mocks.productParams = undefined
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    mocks.products.data.count = 1
    mocks.products.data.results = [
      {
        id: 12,
        sku: 'SPK-001',
        name: 'Bluetooth Speaker',
        category: 3,
        category_name: 'Audio',
        description: 'Portable speaker',
        unit_cost: '25.00',
        selling_price: '39.99',
        reorder_level: 5,
        quantity_on_hand: 3,
        stock_status: 'LOW_STOCK',
        tracks_serial: 0,
        is_active: true,
        has_image: false,
        image_url: null,
        created_at: '2026-12-15T00:00:00Z',
        updated_at: '2026-12-15T00:00:00Z',
      },
    ]
  })

  it('binds low_stock=true in the URL to the products query', () => {
    render(
      <MemoryRouter initialEntries={['/products?low_stock=true']}>
        <ProductsListPage />
      </MemoryRouter>,
    )

    expect(mocks.productParams).toMatchObject({ low_stock: true })
  })

  it('ignores non-numeric category query params instead of forwarding NaN', () => {
    render(
      <MemoryRouter initialEntries={['/products?category=abc']}>
        <ProductsListPage />
      </MemoryRouter>,
    )

    expect(mocks.productParams).toMatchObject({ category: undefined })
  })

  it('binds out_of_stock=true and renders a removable active filter', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter
        initialEntries={[
          '/products?out_of_stock=true&search=laptop&category=3',
        ]}
      >
        <ProductsListPage />
        <LocationOutput />
      </MemoryRouter>,
    )

    expect(mocks.productParams).toMatchObject({ out_of_stock: true })
    expect(
      screen.getByRole('button', { name: 'Remove out of stock filter' }),
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: 'Remove out of stock filter' }),
    )

    await waitFor(() => {
      const locationSearch = screen.getByTestId('location-search').textContent
      expect(locationSearch).toContain('search=laptop')
      expect(locationSearch).toContain('category=3')
      expect(locationSearch).not.toContain('out_of_stock')
      expect(locationSearch).not.toContain('page=')
    })
  })

  it('shows an out-of-stock count and empty state', () => {
    mocks.products.data.count = 0
    mocks.products.data.results = []

    render(
      <MemoryRouter initialEntries={['/products?out_of_stock=true']}>
        <ProductsListPage />
      </MemoryRouter>,
    )

    expect(
      screen.getByRole('heading', { name: '0 products out of stock' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Nothing is out of stock.')).toBeInTheDocument()
  })

  it('resets pagination and preserves unrelated query parameters when filtering', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter
        initialEntries={[
          '/products?page=3&search=laptop&keep=original',
        ]}
      >
        <ProductsListPage />
        <LocationOutput />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('combobox', { name: 'Stock' }))
    await user.click(await screen.findByRole('option', { name: 'Low stock' }))

    await waitFor(() => {
      const locationSearch = screen.getByTestId('location-search').textContent
      expect(locationSearch).toContain('low_stock=true')
      expect(locationSearch).toContain('search=laptop')
      expect(locationSearch).toContain('keep=original')
      expect(locationSearch).not.toContain('page=')
    })
    expect(mocks.productParams).toMatchObject({
      search: 'laptop',
      low_stock: true,
      page: 1,
    })
  })

  it('renders products and an admin-only add action', () => {
    render(
      <MemoryRouter initialEntries={['/products']}>
        <ProductsListPage />
      </MemoryRouter>,
    )

    expect(
      screen.getByRole('heading', { name: 'Products' }),
    ).toBeInTheDocument()
    expect(screen.getByText('SPK-001')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Add product' }),
    ).toBeInTheDocument()
  })

  it('does not render dead row-selection checkboxes or bulk mutation bars', () => {
    render(
      <MemoryRouter initialEntries={['/products']}>
        <ProductsListPage />
      </MemoryRouter>,
    )

    expect(screen.queryAllByRole('checkbox')).toHaveLength(0)
    expect(screen.queryByRole('button', { name: 'Clear selection' })).not.toBeInTheDocument()
  })

  it('formats large currency amounts with formatCurrency and shows a Serial badge for serialized products', () => {
    mocks.products.data.results[0].unit_cost = '820.00'
    mocks.products.data.results[0].selling_price = '1099.00'
    mocks.products.data.results[0].tracks_serial = 1

    render(
      <MemoryRouter initialEntries={['/products']}>
        <ProductsListPage />
      </MemoryRouter>,
    )

    expect(screen.getByText('$820.00')).toBeInTheDocument()
    expect(screen.getByText('$1,099.00')).toBeInTheDocument()
    expect(screen.getByText('Serial')).toBeInTheDocument()
  })

  it('keeps product identity cleanly structured for long product names', () => {
    const longName =
      'High-capacity USB-C Power Delivery charger with multiple ports'
    mocks.products.data.results[0].name = longName

    render(
      <MemoryRouter initialEntries={['/products']}>
        <ProductsListPage />
      </MemoryRouter>,
    )

    const productLink = screen.getByRole('link', { name: longName })
    const productCell = productLink.closest('td')
    expect(productCell).not.toBeNull()
    if (!productCell) {
      throw new Error('Expected the product link to be inside a table cell')
    }

    expect(productCell).toHaveTextContent('SPK-001')
    expect(productCell).toHaveTextContent('Audio')
    expect(productCell).not.toHaveTextContent('3 on hand')
    expect(productCell).toContainElement(
      screen.getByRole('img', { name: `${longName} image placeholder` }),
    )
    expect(screen.getByText('Low Stock')).toBeInTheDocument()
    expect(screen.getAllByText('Audio')).toHaveLength(2)
    expect(screen.getByText('$39.99')).toBeInTheDocument()
    expect(screen.getByText('$25.00')).toBeInTheDocument()
    expect(screen.getByText('Active')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: `Edit ${longName}` }),
    ).toBeInTheDocument()
  })

  it('shows compact inventory data, single-line stock gauge, stacked price column, and sticky actions', () => {
    render(
      <MemoryRouter initialEntries={['/products']}>
        <ProductsListPage />
      </MemoryRouter>,
    )

    expect(
      screen.getAllByRole('columnheader').map((header) => header.textContent?.trim()),
    ).toEqual([
      'Product / SKU',
      'Category',
      'Stock / Reorder',
      'Price',
      'Catalog',
      'Actions',
    ])
    expect(screen.getByRole('columnheader', { name: 'Category' })).toHaveClass(
      'hidden',
      'xl:table-cell',
    )
    expect(screen.getByRole('columnheader', { name: 'Actions' })).toHaveClass(
      'sticky',
      'right-0',
      'bg-surface-subtle',
    )

    const priceCell = screen.getByText('$39.99').closest('td')
    expect(priceCell).not.toBeNull()
    if (priceCell) {
      expect(within(priceCell).getByText('Sell')).toBeInTheDocument()
      expect(within(priceCell).getByText('$39.99')).toBeInTheDocument()
      expect(within(priceCell).getByText('Cost')).toBeInTheDocument()
      expect(within(priceCell).getByText('$25.00')).toBeInTheDocument()
    }

    const stockBadge = screen.getByText('Low Stock')
    const stockCell = stockBadge.closest('td')
    expect(stockCell).not.toBeNull()
    expect(stockCell).toHaveClass('text-right', 'tabular-nums', 'py-2')
    expect(stockBadge.parentElement).toHaveClass('inline-flex', 'items-center', 'whitespace-nowrap')
    if (stockCell) {
      expect(within(stockCell).getByText('3')).toBeInTheDocument()
      expect(within(stockCell).getByText('/ 5')).toBeInTheDocument()
    }
    expect(screen.getByText('Active')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Bluetooth Speaker' }),
    ).toHaveAttribute('href', '/products/12')
  })

  it.each([0, 1000000])(
    'shows the on-hand quantity %s exactly as returned by the API',
    (quantity) => {
      mocks.products.data.results[0].quantity_on_hand = quantity

      render(
        <MemoryRouter initialEntries={['/products']}>
          <ProductsListPage />
        </MemoryRouter>,
      )

      const stockCell = screen.getByText('Low Stock').closest('td')
      expect(stockCell).not.toBeNull()
      if (stockCell) {
        expect(within(stockCell).getByText(String(quantity))).toBeInTheDocument()
      }
    },
  )

  it.each([
    ['IN_STOCK', 'In Stock', 'bg-in-stock-bg'],
    ['LOW_STOCK', 'Low Stock', 'bg-low-stock-bg'],
    ['OUT_OF_STOCK', 'Out of Stock', 'bg-out-of-stock-bg'],
  ])('renders backend stock status %s independently of product status', (status, label, badgeClass) => {
    mocks.products.data.results[0].stock_status = status
    render(
      <MemoryRouter initialEntries={['/products']}>
        <ProductsListPage />
      </MemoryRouter>,
    )

    expect(screen.getByText(label)).toHaveClass(badgeClass)
    expect(screen.getByText('Active')).toBeInTheDocument()
  })

  it('shows inactive product status separately from out-of-stock status', () => {
    mocks.products.data.results[0].stock_status = 'OUT_OF_STOCK'
    mocks.products.data.results[0].is_active = false
    render(
      <MemoryRouter initialEntries={['/products']}>
        <ProductsListPage />
      </MemoryRouter>,
    )

    expect(screen.getByText('Out of Stock')).toHaveClass('bg-out-of-stock-bg')
    expect(screen.getByText('Inactive')).toHaveClass('bg-out-of-stock-bg')
  })

  it('renders a small thumbnail when the product has an image', async () => {
    const createObjectURL = vi.fn().mockReturnValue('blob:product-thumbnail')
    const revokeObjectURL = vi.fn()
    const NativeURL = URL
    const ThumbnailURL = Object.assign(class extends NativeURL {}, {
      createObjectURL,
      revokeObjectURL,
    })
    vi.stubGlobal('URL', ThumbnailURL)
    mocks.products.data.results[0].has_image = true
    mocks.products.data.results[0].image_url = '/products/12/image/'
    mocks.imageGet.mockResolvedValue({ data: new Blob() })

    render(
      <MemoryRouter initialEntries={['/products']}>
        <ProductsListPage />
      </MemoryRouter>,
    )

    const image = await screen.findByRole('img', { name: 'Bluetooth Speaker' })
    expect(image).toHaveAttribute('src', 'blob:product-thumbnail')
    expect(image).toHaveClass('h-8', 'w-8')
    expect(mocks.imageGet).toHaveBeenCalledWith('/products/12/image/', {
      responseType: 'blob',
      signal: expect.any(AbortSignal),
    })
  })

  it('shows a small placeholder when the product has no image', () => {
    render(
      <MemoryRouter initialEntries={['/products']}>
        <ProductsListPage />
      </MemoryRouter>,
    )

    expect(
      screen.getByRole('img', {
        name: 'Bluetooth Speaker image placeholder',
      }),
    ).toHaveClass('h-8', 'w-8')
    expect(mocks.imageGet).not.toHaveBeenCalled()
  })

  it('does not fetch image when has_image is false even if image_url is present', () => {
    mocks.products.data.results[0].has_image = false
    mocks.products.data.results[0].image_url = '/products/12/image/'

    render(
      <MemoryRouter initialEntries={['/products']}>
        <ProductsListPage />
      </MemoryRouter>,
    )

    expect(
      screen.getByRole('img', {
        name: 'Bluetooth Speaker image placeholder',
      }),
    ).toBeInTheDocument()
    expect(mocks.imageGet).not.toHaveBeenCalled()
  })

  it('hides the add action from storekeepers', () => {
    mocks.role = 'storekeeper'
    render(
      <MemoryRouter initialEntries={['/products']}>
        <ProductsListPage />
      </MemoryRouter>,
    )

    expect(
      screen.queryByRole('link', { name: 'Add product' }),
    ).not.toBeInTheDocument()
  })

  it('shows unit cost to storekeepers who are permitted to view it', () => {
    mocks.role = 'storekeeper'
    render(
      <MemoryRouter initialEntries={['/products']}>
        <ProductsListPage />
      </MemoryRouter>,
    )

    expect(screen.getByText('$25.00')).toBeInTheDocument()
    expect(
      screen.queryByRole('columnheader', { name: 'Actions' }),
    ).not.toBeInTheDocument()
  })

  it('shows icon-only edit and status actions with tooltips and sticky cell for each product row', () => {
    render(
      <MemoryRouter initialEntries={['/products']}>
        <ProductsListPage />
      </MemoryRouter>,
    )

    const editAction = screen.getByRole('link', {
      name: 'Edit Bluetooth Speaker',
    })
    const deactivateAction = screen.getByRole('button', {
      name: 'Deactivate Bluetooth Speaker',
    })

    expect(editAction).toHaveAttribute('href', '/products/12/edit')
    expect(editAction).toHaveAttribute('title', 'Edit Bluetooth Speaker')
    expect(editAction).toHaveTextContent('')
    expect(editAction).toHaveClass('size-8', 'rounded-md', 'border')
    expect(deactivateAction).toHaveAttribute('title', 'Deactivate Bluetooth Speaker')
    expect(deactivateAction).toHaveTextContent('')
    expect(deactivateAction).toHaveClass(
      'size-8',
      'rounded-md',
      'text-out-of-stock',
    )
    expect(editAction.closest('td')).toHaveClass('sticky', 'right-0', 'bg-surface')
  })

  it('deactivates an active product only after confirmation', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/products']}>
        <ProductsListPage />
      </MemoryRouter>,
    )

    await user.click(
      screen.getByRole('button', { name: 'Deactivate Bluetooth Speaker' }),
    )
    expect(
      screen.getByRole('heading', { name: 'Deactivate Bluetooth Speaker?' }),
    ).toBeInTheDocument()
    expect(mocks.updateMutate).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Deactivate' }))
    await waitFor(() => {
      expect(mocks.updateMutate).toHaveBeenCalledWith({ is_active: false })
    })
  })

  it('reactivates an inactive product after confirmation', async () => {
    mocks.products.data.results[0].is_active = false
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/products']}>
        <ProductsListPage />
      </MemoryRouter>,
    )

    await user.click(
      screen.getByRole('button', { name: 'Reactivate Bluetooth Speaker' }),
    )
    await user.click(screen.getByRole('button', { name: 'Reactivate' }))

    await waitFor(() => {
      expect(mocks.updateMutate).toHaveBeenCalledWith({ is_active: true })
    })
  })

  it('does not update product status when the confirmation is cancelled', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/products']}>
        <ProductsListPage />
      </MemoryRouter>,
    )

    await user.click(
      screen.getByRole('button', { name: 'Deactivate Bluetooth Speaker' }),
    )
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(mocks.updateMutate).not.toHaveBeenCalled()
  })

  it('hides all product mutation actions from storekeepers', () => {
    mocks.role = 'storekeeper'
    render(
      <MemoryRouter initialEntries={['/products']}>
        <ProductsListPage />
      </MemoryRouter>,
    )

    expect(
      screen.queryByRole('link', { name: 'Add product' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'Edit Bluetooth Speaker' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /Deactivate|Reactivate/ }),
    ).not.toBeInTheDocument()
  })
})
