import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TopBar } from './TopBar'

const mocks = vi.hoisted(() => ({
  useDashboardSummary: vi.fn(),
}))

vi.mock('@/features/dashboard/hooks', () => ({
  useDashboardSummary: mocks.useDashboardSummary,
}))

const defaultSummary = {
  period_days: 30,
  stock_value: { cost: '1250.00', retail: '1800.00' },
  low_stock_count: 10,
  out_of_stock_count: 9,
  open_purchase_orders: { count: 4, outstanding_value: '640.00' },
  losses: { amount: '75.00' },
  alert_counts: {
    out_of_stock: 9,
    overdue_purchase_orders: 2,
  },
}

function queryResult(data: unknown, overrides = {}) {
  return {
    data,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
    ...overrides,
  }
}

function renderTopBar({
  pathname = '/dashboard',
  role = 'admin',
  isDesktop = true,
  sidebarExpanded = true,
  isLoggingOut = false,
  summary = queryResult(defaultSummary),
}: {
  pathname?: string
  role?: 'admin' | 'storekeeper'
  isDesktop?: boolean
  sidebarExpanded?: boolean
  isLoggingOut?: boolean
  summary?: ReturnType<typeof queryResult>
} = {}) {
  mocks.useDashboardSummary.mockReturnValue(summary)
  const onToggleSidebar = vi.fn()
  const onLogout = vi.fn()
  const menuButtonRef = createRef<HTMLButtonElement>()

  render(
    <MemoryRouter initialEntries={[pathname]}>
      <Routes>
        <Route
          path="*"
          element={
            <TopBar
              role={role}
              user={{
                id: 1,
                username: role,
                full_name: role === 'admin' ? 'SHARK Admin' : 'SHARK Keeper',
                email: `${role}@example.com`,
                role,
                is_active: true,
              }}
              isDesktop={isDesktop}
              sidebarExpanded={sidebarExpanded}
              isLoggingOut={isLoggingOut}
              menuButtonRef={menuButtonRef}
              onToggleSidebar={onToggleSidebar}
              onLogout={onLogout}
            />
          }
        />
      </Routes>
    </MemoryRouter>,
  )

  return { onToggleSidebar, onLogout }
}

describe('TopBar', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders breadcrumb, sidebar toggle, and notification bell left of the account menu', () => {
    renderTopBar({ pathname: '/stock/issue' })

    expect(screen.getByRole('button', { name: 'Toggle sidebar' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toHaveTextContent(
      'Operations/Issue stock',
    )

    const bell = screen.getByRole('button', {
      name: 'Notifications: 9 products out of stock, 10 products low on stock, 2 purchase orders overdue',
    })
    const accountMenu = screen.getByRole('button', { name: 'Open account menu' })
    expect(
      bell.compareDocumentPosition(accountMenu) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(bell).toHaveClass('focus-visible:outline-2', 'focus-visible:outline-ring')
    expect(screen.getByTestId('notification-badge')).toHaveTextContent('3')
    expect(mocks.useDashboardSummary).toHaveBeenCalledWith(30)
  })

  it('opens notifications popover with non-zero rows, keeps links, and closes on navigate or escape', async () => {
    const user = userEvent.setup()
    renderTopBar()

    const bell = screen.getByRole('button', {
      name: /notifications: 9 products out of stock/i,
    })
    await user.click(bell)

    const outOfStockLink = screen.getByRole('link', {
      name: '9 products out of stock',
    })
    const lowStockLink = screen.getByRole('link', {
      name: '10 products low on stock',
    })
    const overdueLink = screen.getByRole('link', {
      name: '2 purchase orders overdue',
    })

    expect(outOfStockLink).toHaveAttribute('href', '/products?out_of_stock=true')
    expect(lowStockLink).toHaveAttribute('href', '/products?low_stock=true')
    expect(overdueLink).toHaveAttribute('href', '/purchase-orders')

    await user.keyboard('{Escape}')
    expect(
      screen.queryByRole('link', { name: '9 products out of stock' }),
    ).not.toBeInTheDocument()

    await user.click(bell)
    await user.click(
      screen.getByRole('link', { name: '10 products low on stock' }),
    )
    expect(
      screen.queryByRole('link', { name: '10 products low on stock' }),
    ).not.toBeInTheDocument()
  })

  it('hides zero rows and sets badge count to active alert types', async () => {
    const user = userEvent.setup()
    renderTopBar({
      summary: queryResult({
        ...defaultSummary,
        out_of_stock_count: 1,
        low_stock_count: 0,
        alert_counts: {
          out_of_stock: 1,
          overdue_purchase_orders: 1,
        },
      }),
    })

    expect(screen.getByTestId('notification-badge')).toHaveTextContent('2')
    const bell = screen.getByRole('button', {
      name: 'Notifications: 1 product out of stock, 1 purchase order overdue',
    })
    await user.click(bell)

    expect(
      screen.getByRole('link', { name: '1 product out of stock' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: '1 purchase order overdue' }),
    ).toBeInTheDocument()
    expect(screen.queryByText(/low on stock/i)).not.toBeInTheDocument()
  })

  it('hides badge and shows empty state when nothing needs attention', async () => {
    const user = userEvent.setup()
    renderTopBar({
      summary: queryResult({
        ...defaultSummary,
        out_of_stock_count: 0,
        low_stock_count: 0,
        alert_counts: {
          out_of_stock: 0,
          overdue_purchase_orders: 0,
        },
      }),
    })

    expect(screen.queryByTestId('notification-badge')).not.toBeInTheDocument()
    const bell = screen.getByRole('button', {
      name: 'Notifications: nothing needs attention',
    })
    await user.click(bell)
    expect(screen.getByText('Nothing needs attention')).toBeInTheDocument()
  })

  it('shows loading state without badge or false all-clear message', async () => {
    const user = userEvent.setup()
    renderTopBar({
      summary: queryResult(undefined, { isLoading: true }),
    })

    expect(screen.queryByTestId('notification-badge')).not.toBeInTheDocument()
    const bell = screen.getByRole('button', { name: 'Notifications: loading' })
    await user.click(bell)

    expect(screen.getByText('Loading alerts...')).toBeInTheDocument()
    expect(
      screen.queryByText(/nothing needs attention/i),
    ).not.toBeInTheDocument()
  })

  it('shows error state with retry and never a false all-clear message', async () => {
    const user = userEvent.setup()
    const refetch = vi.fn()
    renderTopBar({
      summary: queryResult(undefined, { isError: true, refetch }),
    })

    expect(screen.queryByTestId('notification-badge')).not.toBeInTheDocument()
    const bell = screen.getByRole('button', {
      name: 'Notifications: failed to load',
    })
    await user.click(bell)

    expect(screen.getByText('Could not load alerts.')).toBeInTheDocument()
    expect(
      screen.queryByText(/nothing needs attention/i),
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(refetch).toHaveBeenCalledOnce()
  })

  it('toggles sidebar when clicked', () => {
    const { onToggleSidebar } = renderTopBar()
    fireEvent.click(screen.getByRole('button', { name: 'Toggle sidebar' }))
    expect(onToggleSidebar).toHaveBeenCalledOnce()
  })

  it('opens the single account menu and triggers logout', () => {
    const { onLogout } = renderTopBar({ role: 'admin' })

    fireEvent.click(screen.getByRole('button', { name: 'Open account menu' }))
    expect(screen.getByText('SHARK Admin')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Log out' }))
    expect(onLogout).toHaveBeenCalledOnce()
  })

  it('shows a Profile link in the account menu and closes it when clicked', () => {
    renderTopBar({ role: 'storekeeper' })

    fireEvent.click(screen.getByRole('button', { name: 'Open account menu' }))
    const profileLink = screen.getByRole('link', { name: 'Profile' })
    expect(profileLink).toHaveAttribute('href', '/profile')
    fireEvent.click(profileLink)
    expect(screen.queryByRole('link', { name: 'Profile' })).not.toBeInTheDocument()
  })

  it('focuses global search on Ctrl+K when on desktop', () => {
    renderTopBar({ isDesktop: true })
    const input = screen.getByRole('searchbox', { name: 'Global search' })

    fireEvent.keyDown(document, { key: 'k', ctrlKey: true })
    expect(input).toHaveFocus()
  })

  it('shows logging out state in the account menu', () => {
    renderTopBar({ isLoggingOut: true })

    fireEvent.click(screen.getByRole('button', { name: 'Open account menu' }))
    expect(screen.getByRole('button', { name: 'Logging out...' })).toBeDisabled()
  })

  it('renders a clickable parent breadcrumb link on nested routes', () => {
    renderTopBar({ pathname: '/products/new' })

    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' })
    expect(breadcrumb).toHaveTextContent('Inventory/Products/New product')
    const parentLink = screen.getByRole('link', { name: 'Products' })
    expect(parentLink).toHaveAttribute('href', '/products')
  })
})
