import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import type { AuthRole } from '@/features/auth/types'
import { Sidebar } from './Sidebar'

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
