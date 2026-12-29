import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  role: 'admin' as 'admin' | 'storekeeper',
  categories: {
    isLoading: false,
    error: null,
    data: {
      count: 1,
      next: null,
      previous: null,
      results: [
        {
          id: 3,
          name: 'Audio',
          description: 'Headphones and speakers',
          created_at: '2026-12-15T00:00:00Z',
          updated_at: '2026-12-15T00:00:00Z',
          has_image: false,
          image_name: null as string | null,
          image_content_type: null as string | null,
          image_url: null as string | null,
        },
      ],
    },
  },
  categoryQueryParams: [] as Array<{
    page: number
    page_size: number
  }>,
  imageGet: vi.fn(),
  createMutate: vi.fn(),
  updateMutate: vi.fn(),
  deleteMutate: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))

vi.mock('sonner', () => ({
  toast: {
    success: mocks.toastSuccess,
    error: mocks.toastError,
  },
}))

vi.mock('@/lib/apiClient', async () => {
  const actual = await vi.importActual<typeof import('@/lib/apiClient')>(
    '@/lib/apiClient',
  )
  return {
    ...actual,
    apiClient: { get: mocks.imageGet },
  }
})

vi.mock('@/features/auth/useAuth', () => ({
  useAuth: () => ({ role: mocks.role }),
}))

vi.mock('@/features/categories/hooks', () => ({
  useCategories: (params: { page: number; page_size: number }) => {
    mocks.categoryQueryParams.push(params)
    return mocks.categories
  },
  useCreateCategory: () => ({
    mutateAsync: mocks.createMutate,
    isPending: false,
  }),
  useUpdateCategory: () => ({
    mutateAsync: mocks.updateMutate,
    isPending: false,
  }),
  useDeleteCategory: () => ({
    mutateAsync: mocks.deleteMutate,
    isPending: false,
  }),
}))

import { ApiError } from '@/lib/apiClient'

import { CategoriesPage } from './CategoriesPage'

function LocationOutput() {
  const location = useLocation()
  return <output data-testid="location-search">{location.search}</output>
}

describe('CategoriesPage', () => {
  beforeEach(() => {
    mocks.role = 'admin'
    mocks.categories.data.count = 1
    mocks.categories.data.results[0].has_image = false
    mocks.categories.data.results[0].image_url = null
    mocks.categoryQueryParams.length = 0
    mocks.imageGet.mockReset()
    mocks.deleteMutate.mockReset()
    mocks.toastSuccess.mockReset()
    mocks.toastError.mockReset()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows an admin-only add action and category rows', () => {
    render(
      <MemoryRouter>
        <CategoriesPage />
      </MemoryRouter>,
    )

    expect(
      screen.getByRole('heading', { name: 'Categories' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Audio')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'New category' }),
    ).toBeInTheDocument()
  })

  it('renders icon-only sticky edit action with tooltip and compact thumbnail', () => {
    render(
      <MemoryRouter>
        <CategoriesPage />
      </MemoryRouter>,
    )

    const editButton = screen.getByRole('button', { name: 'Edit Audio' })
    expect(editButton).toHaveAttribute('title', 'Edit Audio')
    expect(editButton).toHaveTextContent('')
    expect(editButton).toHaveClass('size-8', 'rounded-md', 'border')
    expect(editButton.closest('td')).toHaveClass('sticky', 'right-0', 'bg-surface', 'py-2')
    expect(
      screen.getByRole('columnheader', { name: 'Actions' }),
    ).toHaveClass('sticky', 'right-0', 'bg-surface-subtle')
    expect(
      screen.getByRole('img', { name: 'Audio image placeholder' }),
    ).toHaveClass('h-8', 'w-8')
  })

  it('hides create and edit controls from storekeepers', () => {
    mocks.role = 'storekeeper'
    render(
      <MemoryRouter>
        <CategoriesPage />
      </MemoryRouter>,
    )

    expect(
      screen.queryByRole('button', { name: 'New category' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Edit Audio' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Delete Audio' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('columnheader', { name: 'Actions' }),
    ).not.toBeInTheDocument()
  })

  it('opens and submits the create category dialog', async () => {
    mocks.createMutate.mockResolvedValue({ id: 4, name: 'Storage' })
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <CategoriesPage />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: 'New category' }))
    await user.type(screen.getByLabelText('Name'), 'Storage')
    await user.type(
      screen.getByLabelText('Description'),
      'Storage devices',
    )
    await user.click(screen.getByRole('button', { name: 'Create category' }))

    expect(mocks.createMutate).toHaveBeenCalledWith({
      name: 'Storage',
      description: 'Storage devices',
    })
  })

  it('opens the selected category in the edit dialog', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <CategoriesPage />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: 'Edit Audio' }))
    expect(
      screen.getByRole('heading', { name: 'Edit category' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue('Audio')
  })

  it.each([
    ['/categories?page=2', 2],
    ['/categories?page=0', 1],
    ['/categories?page=abc', 1],
    ['/categories', 1],
  ] as const)(
    'reads page query param from %s safely',
    (initialEntry, expectedPage) => {
      render(
        <MemoryRouter initialEntries={[initialEntry]}>
          <CategoriesPage />
        </MemoryRouter>,
      )

      expect(
        mocks.categoryQueryParams[mocks.categoryQueryParams.length - 1],
      ).toEqual({
        page: expectedPage,
        page_size: 20,
      })
    },
  )

  it('syncs pagination controls with the URL so records past page 1 are reachable', async () => {
    mocks.categories.data.count = 25
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/categories']}>
        <CategoriesPage />
        <LocationOutput />
      </MemoryRouter>,
    )

    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Next page' }))

    expect(screen.getByTestId('location-search')).toHaveTextContent('?page=2')
    expect(
      mocks.categoryQueryParams[mocks.categoryQueryParams.length - 1],
    ).toEqual({
      page: 2,
      page_size: 20,
    })
    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Previous page' }))

    expect(screen.getByTestId('location-search')).toHaveTextContent('?page=1')
    expect(
      mocks.categoryQueryParams[mocks.categoryQueryParams.length - 1],
    ).toEqual({
      page: 1,
      page_size: 20,
    })
  })

  it('renders a thumbnail when has_image is true and skips fetching when false', async () => {
    const createObjectURL = vi.fn().mockReturnValue('blob:category-thumb')
    const revokeObjectURL = vi.fn()
    const NativeURL = URL
    vi.stubGlobal(
      'URL',
      Object.assign(class extends NativeURL {}, {
        createObjectURL,
        revokeObjectURL,
      }),
    )
    mocks.categories.data.results[0].has_image = true
    mocks.categories.data.results[0].image_url = '/categories/3/image/'
    mocks.imageGet.mockResolvedValue({ data: new Blob() })

    const { unmount } = render(
      <MemoryRouter>
        <CategoriesPage />
      </MemoryRouter>,
    )

    const image = await screen.findByRole('img', { name: 'Audio' })
    expect(image).toHaveAttribute('src', 'blob:category-thumb')
    expect(image).toHaveClass('h-8', 'w-8')
    expect(mocks.imageGet).toHaveBeenCalledWith('/categories/3/image/', {
      responseType: 'blob',
      signal: expect.any(AbortSignal),
    })
    unmount()

    mocks.imageGet.mockReset()
    mocks.categories.data.results[0].has_image = false
    render(
      <MemoryRouter>
        <CategoriesPage />
      </MemoryRouter>,
    )

    expect(
      screen.getByRole('img', { name: 'Audio image placeholder' }),
    ).toBeInTheDocument()
    expect(mocks.imageGet).not.toHaveBeenCalled()
  })

  it('supports canceling delete without calling the API', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <CategoriesPage />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: 'Delete Audio' }))
    expect(
      screen.getByRole('heading', { name: 'Delete Audio?' }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(mocks.deleteMutate).not.toHaveBeenCalled()
    expect(
      screen.queryByRole('heading', { name: 'Delete Audio?' }),
    ).not.toBeInTheDocument()
  })

  it('deletes the last row on page 2, shows a toast, and steps back to page 1', async () => {
    mocks.deleteMutate.mockResolvedValue(undefined)
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/categories?page=2']}>
        <CategoriesPage />
        <LocationOutput />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: 'Delete Audio' }))
    await user.click(screen.getByRole('button', { name: 'Delete' }))

    await waitFor(() => {
      expect(mocks.deleteMutate).toHaveBeenCalledWith(3)
      expect(mocks.toastSuccess).toHaveBeenCalledWith('Audio deleted.')
      expect(screen.getByTestId('location-search')).toHaveTextContent('?page=1')
    })
  })

  it('shows the backend 409 reason without a deactivate button for referenced categories', async () => {
    mocks.deleteMutate.mockRejectedValue(
      new ApiError({
        code: 'resource_in_use',
        message:
          "Cannot delete category 'Audio' because it is referenced by existing products.",
        details: {},
        status: 409,
      }),
    )
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <CategoriesPage />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: 'Delete Audio' }))
    await user.click(screen.getByRole('button', { name: 'Delete' }))

    expect(
      await screen.findByRole('heading', { name: 'Cannot delete Audio' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        "Cannot delete category 'Audio' because it is referenced by existing products.",
      ),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Deactivate instead' }),
    ).not.toBeInTheDocument()
  })
})
