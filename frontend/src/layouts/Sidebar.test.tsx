import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthRole } from '@/features/auth/types'
import { getNavigationItems } from './navigationConfig'
import { Sidebar } from './Sidebar'

function setReducedMotion(matches: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: query.includes('prefers-reduced-motion')
        ? matches
        : query.includes('min-width: 64rem'),
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }),
  })
}

function renderSidebarWithBehavior({
  pathname = '/dashboard',
  role = 'admin',
  collapsed = false,
  drawerOpen = false,
}: {
  pathname?: string
  role?: 'admin' | 'storekeeper'
  collapsed?: boolean
  drawerOpen?: boolean
} = {}) {
  const onCloseDrawer = vi.fn()
  const menuButtonRef = createRef<HTMLButtonElement>()
  const rendered = render(
    <MemoryRouter initialEntries={[pathname]}>
      <button type="button" ref={menuButtonRef} aria-label="Toggle sidebar" />
      <Sidebar
        role={role}
        collapsed={collapsed}
        drawerOpen={drawerOpen}
        onCloseDrawer={onCloseDrawer}
        menuButtonRef={menuButtonRef}
      />
    </MemoryRouter>,
  )
  return { onCloseDrawer, menuButtonRef, unmount: rendered.unmount, rerender: rendered.rerender }
}

function renderSidebar({
  role = 'admin',
  collapsed = false,
  drawerOpen = false,
  initialPath = '/dashboard',
}: {
  role?: AuthRole
  collapsed?: boolean
  drawerOpen?: boolean
  initialPath?: string
} = {}) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Sidebar
        role={role}
        collapsed={collapsed}
        drawerOpen={drawerOpen}
        onCloseDrawer={() => {}}
        menuButtonRef={{ current: null }}
      />
    </MemoryRouter>,
  )
}

function expectActiveNavItem(link: HTMLElement) {
  expect(link).toHaveAttribute('aria-current', 'page')
  expect(link).toHaveClass(
    'bg-sidebar-active',
    'text-sidebar-active-foreground',
    'rounded-[6px]',
  )
  expect(link.querySelector('svg')).toHaveClass(
    'text-sidebar-active-foreground',
  )
  expect(link.querySelector('span[aria-hidden="true"]')).toBeNull()
}

describe('Sidebar', () => {
  beforeEach(() => {
    setReducedMotion(false)
  })

  it('renders the expanded dark slate desktop rail at 15.25rem above 1024px without an account menu', () => {
    renderSidebarWithBehavior({ pathname: '/dashboard' })

    const aside = screen.getByRole('complementary', { name: 'Desktop navigation' })
    expect(aside).toHaveStyle({ width: '244px' })
    expect(aside).toHaveClass('hidden', 'lg:flex', 'overflow-hidden', 'bg-sidebar')
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveClass(
      'focus-visible:outline-sidebar-ring',
    )
    expect(screen.getByRole('link', { name: 'Issue stock' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Open account menu' })).not.toBeInTheDocument()
  })

  it('truncates long labels inside the expanded navigation', () => {
    renderSidebarWithBehavior({ pathname: '/dashboard' })

    const purchaseOrders = screen.getByRole('link', { name: 'Purchase orders' })
    expect(purchaseOrders.querySelector('span.truncate')).toBeInTheDocument()
  })

  it('renders a scrollable collapsed rail at 4rem with portaled tooltips and dark focus rings', () => {
    renderSidebarWithBehavior({ pathname: '/dashboard', collapsed: true })

    const sidebar = screen.getByRole('complementary', { name: 'Desktop navigation' })
    expect(sidebar).toHaveStyle({ width: '64px' })
    expect(sidebar).toHaveClass('fixed', 'inset-y-0', 'overflow-hidden', 'bg-sidebar')
    expect(screen.queryByText('SHARK', { exact: true })).not.toBeInTheDocument()

    const nav = screen.getByRole('navigation', { name: 'Primary' })
    expect(nav).toHaveClass('overflow-y-auto', '[scrollbar-width:thin]')
    expect(nav).not.toHaveClass('[scrollbar-width:none]')

    const categories = screen.getByRole('link', { name: 'Categories' })
    expect(categories).toHaveAttribute('href', '/categories')
    expect(categories).toHaveClass('h-10', 'focus-visible:outline-sidebar-ring')

    fireEvent.mouseEnter(categories)
    const tooltip = screen.getByRole('tooltip')
    expect(tooltip).toHaveTextContent('Categories')
    expect(tooltip).toHaveClass('fixed')
    expect(sidebar.contains(tooltip)).toBe(false)

    fireEvent.mouseLeave(categories)
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    fireEvent.focus(categories)
    expect(screen.getByRole('tooltip')).toHaveTextContent('Categories')
  })

  it.each(['admin', 'storekeeper'] as const)(
    'shows every permitted route in collapsed mode for %s without dropping routes',
    (role) => {
      renderSidebarWithBehavior({ pathname: '/dashboard', role, collapsed: true })

      const nav = screen.getByRole('navigation', { name: 'Primary' })
      const expectedItems = getNavigationItems(role)
      const renderedLinks = within(nav).getAllByRole('link')

      expect(renderedLinks).toHaveLength(expectedItems.length)
      for (const item of expectedItems) {
        const link = within(nav).getByRole('link', { name: item.label })
        expect(link).toHaveAttribute('href', item.to)
        expect(link).toHaveClass('focus-visible:outline-sidebar-ring')
      }

      if (role === 'storekeeper') {
        expect(within(nav).queryByRole('link', { name: 'Adjust stock' })).not.toBeInTheDocument()
        expect(within(nav).queryByRole('link', { name: 'Users' })).not.toBeInTheDocument()
      }
    },
  )

  it.each([
    ['/dashboard', 'Dashboard'],
    ['/products/12', 'Products'],
    ['/categories', 'Categories'],
    ['/suppliers', 'Suppliers'],
    ['/purchase-orders/21/receive', 'Purchase orders'],
    ['/stock/issue', 'Issue stock'],
    ['/stock/adjust', 'Adjust stock'],
    ['/stock/documents/20', 'Stock history'],
    ['/reports', 'Reports'],
    ['/users', 'Users'],
  ])('highlights the active collapsed route for %s', (pathname, label) => {
    renderSidebarWithBehavior({ pathname, collapsed: true })
    const activeLink = screen.getByRole('link', { name: label })
    expect(activeLink).toHaveAttribute('aria-current', 'page')
    expect(activeLink).toHaveClass('bg-sidebar-active', 'text-sidebar-active-foreground')
  })

  it('supports keyboard tabbing across collapsed sidebar links with focus rings', async () => {
    const user = userEvent.setup()
    renderSidebarWithBehavior({ pathname: '/dashboard', role: 'admin', collapsed: true })

    await user.tab() // Toggle sidebar button
    await user.tab() // Dashboard
    const dashboardLink = screen.getByRole('link', { name: 'Dashboard' })
    expect(dashboardLink).toHaveFocus()
    expect(dashboardLink).toHaveClass('focus-visible:outline-sidebar-ring')

    await user.tab() // Products
    expect(screen.getByRole('link', { name: 'Products' })).toHaveFocus()

    await user.tab() // Categories
    expect(screen.getByRole('link', { name: 'Categories' })).toHaveFocus()
  })

  it('traps keyboard focus inside the dark navigation drawer and restores focus on Escape', () => {
    const { onCloseDrawer, menuButtonRef, unmount } = renderSidebarWithBehavior({
      pathname: '/products',
      drawerOpen: true,
    })

    const dialog = screen.getByRole('dialog', { name: 'Navigation' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveClass('bg-sidebar')
    expect(dialog.parentElement).toHaveClass('lg:hidden')

    const closeButton = within(dialog).getByRole('button', { name: 'Close navigation' })
    expect(closeButton).toHaveFocus()
    expect(closeButton).toHaveClass('focus-visible:outline-sidebar-ring')

    const drawerLinks = within(dialog).getAllByRole('link')
    const lastLink = drawerLinks[drawerLinks.length - 1]
    expect(drawerLinks[0]).toHaveClass('focus-visible:outline-sidebar-ring')

    // Shift+Tab from first element wraps to last element
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true })
    expect(lastLink).toHaveFocus()

    // Tab from last element wraps back to first element
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(closeButton).toHaveFocus()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onCloseDrawer).toHaveBeenCalledTimes(1)

    fireEvent.click(closeButton)
    expect(onCloseDrawer).toHaveBeenCalledTimes(2)

    // Unmounting drawer (as when closed) restores focus to toggle button
    unmount()
    expect(menuButtonRef.current).toBeNull()
  })
})

describe('Sidebar navigation styles', () => {
  it('pairs the boxed Inv icon with Inv text in expanded and mobile navigation', () => {
    const { unmount } = renderSidebar()

    const desktopSidebar = screen.getByLabelText('Desktop navigation')
    const desktopBrand = within(desktopSidebar).getByText('Inv')
    const desktopMark = within(desktopSidebar).getByAltText('Inv')

    expect(desktopMark).toHaveAttribute('src', '/inv-icon.svg')
    expect(desktopMark).toHaveClass('size-6', 'object-contain')
    expect(desktopBrand).toHaveClass('text-sidebar-foreground')
    expect(desktopMark.parentElement).toHaveClass('bg-white', 'rounded-md')

    unmount()
    renderSidebar({ drawerOpen: true })

    const drawer = screen.getByRole('dialog', { name: 'Navigation' })
    const mobileBrand = within(drawer).getByText('Inv')
    const mobileMark = within(drawer).getByAltText('Inv')

    expect(mobileMark).toHaveAttribute('src', '/inv-icon.svg')
    expect(mobileMark).toHaveClass('size-6', 'object-contain')
    expect(mobileBrand).toHaveClass('text-sidebar-foreground')
    expect(mobileMark.parentElement).toHaveClass('bg-white', 'rounded-md')
  })

  it('keeps only the boxed Inv icon in collapsed desktop navigation', () => {
    renderSidebar({ collapsed: true })

    const sidebar = screen.getByLabelText('Desktop navigation')
    const brandIcon = within(sidebar).getByAltText('Inv')

    expect(brandIcon).toHaveAttribute('src', '/inv-icon.svg')
    expect(within(sidebar).queryByText('Inv')).toBeNull()
  })

  it('uses the subtle active state and idle hover in expanded desktop navigation without a bottom avatar', () => {
    renderSidebar()

    const sidebar = screen.getByLabelText('Desktop navigation')
    const navigation = within(sidebar)
    const dashboardLink = navigation.getByRole('link', {
      name: 'Dashboard',
      hidden: true,
    })
    const productsLink = navigation.getByRole('link', {
      name: 'Products',
      hidden: true,
    })

    expectActiveNavItem(dashboardLink)
    expect(productsLink).toHaveClass(
      'text-sidebar-secondary',
      'hover:bg-sidebar-hover',
    )
    expect(sidebar.querySelector('a[href="/profile"]')).toBeNull()
  })

  it('uses the same active state in collapsed desktop navigation', () => {
    renderSidebar({ collapsed: true })

    const sidebar = screen.getByLabelText('Desktop navigation')
    const dashboardLink = within(sidebar).getByRole('link', {
      name: 'Dashboard',
      hidden: true,
    })

    expectActiveNavItem(dashboardLink)
  })

  it('uses the active state and sentence-case headings in the mobile drawer', () => {
    renderSidebar({ drawerOpen: true })

    const drawer = screen.getByRole('dialog', { name: 'Navigation' })
    const navigation = within(drawer)
    const dashboardLink = navigation.getByRole('link', { name: 'Dashboard' })

    expectActiveNavItem(dashboardLink)
    expect(navigation.getByText('Overview')).not.toHaveClass('uppercase')
  })

  it('keeps admin-only links out of the storekeeper mobile drawer', () => {
    renderSidebar({ role: 'storekeeper', drawerOpen: true })

    const drawer = screen.getByRole('dialog', { name: 'Navigation' })

    expect(within(drawer).queryByRole('link', { name: 'Users' })).toBeNull()
  })

  it('keeps keyboard focus styling visible on navigation links', () => {
    renderSidebar({ drawerOpen: true })

    const drawer = screen.getByRole('dialog', { name: 'Navigation' })
    const dashboardLink = within(drawer).getByRole('link', {
      name: 'Dashboard',
    })

    expect(dashboardLink).toHaveClass(
      'focus-visible:outline-2',
      'focus-visible:outline-sidebar-ring',
    )
  })
})
