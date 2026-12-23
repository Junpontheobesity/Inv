import { type RefObject, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronRight, X } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { RoleBadge } from '@/components/shared/RoleBadge'
import { SharkLogoMark } from '@/components/shared/SharkLogoMark'
import type { AuthRole, AuthUser } from '@/features/auth/types'
import {
  getNavigationGroups,
  getNavigationItems,
  isNavigationItemActive,
  type NavigationItem,
} from './navigationConfig'
import { DESKTOP_SIDEBAR_WIDTHS } from './sidebarSizing'

interface SidebarProps {
  role: AuthRole | null
  user?: AuthUser | null
  collapsed: boolean
  drawerOpen: boolean
  onCloseDrawer: () => void
  menuButtonRef: RefObject<HTMLButtonElement | null>
}

interface FloatingTooltipState {
  label: string
  top: number
  left: number
}

function getUserInitials(
  fullName: string | null | undefined,
  username: string | undefined,
): string {
  const parts = (fullName?.trim() || username?.trim() || '')
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return '?'
  const first = parts[0][0]
  const last = parts.length > 1 ? parts[parts.length - 1][0] : ''
  return `${first}${last}`.toUpperCase()
}

function DrawerNavigationLinks({
  items,
  role,
  pathname,
  onNavigate,
}: {
  items: readonly NavigationItem[]
  role: AuthRole | null
  pathname: string
  onNavigate: () => void
}) {
  const groups = getNavigationGroups(role)

  return (
    <nav aria-label="Primary" className="space-y-4">
      {groups.map((group) => {
        const sectionItems = items.filter((item) => item.group === group.id)
        if (sectionItems.length === 0) return null

        return (
          <div key={group.id}>
            <p className="mb-1 px-2.5 text-xs font-semibold uppercase tracking-[0.08em] text-sidebar-muted">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {sectionItems.map((item) => {
                const Icon = item.icon
                const active = isNavigationItemActive(pathname, item.to)
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    aria-current={active ? 'page' : undefined}
                    onClick={onNavigate}
                    className={`group relative flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium outline-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-ring ${
                      active
                        ? 'bg-sidebar-active font-semibold text-sidebar-accent'
                        : 'text-sidebar-secondary hover:bg-sidebar-active hover:text-sidebar-foreground'
                    }`}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-sidebar-accent"
                      />
                    )}
                    <Icon
                      aria-hidden="true"
                      className={`size-4 shrink-0 ${
                        active
                          ? 'text-sidebar-accent'
                          : 'text-sidebar-muted group-hover:text-sidebar-foreground'
                      }`}
                      strokeWidth={active ? 2.25 : 2}
                    />
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    {active && (
                      <ChevronRight
                        aria-hidden="true"
                        className="size-3.5 shrink-0 text-sidebar-accent"
                      />
                    )}
                  </Link>
                )
              })}
            </div>
          </div>
        )
      })}
    </nav>
  )
}

export function Sidebar({
  role,
  user = null,
  collapsed,
  drawerOpen,
  onCloseDrawer,
  menuButtonRef,
}: SidebarProps) {
  const { pathname } = useLocation()
  const drawerRef = useRef<HTMLDivElement>(null)
  const [floatingTooltip, setFloatingTooltip] =
    useState<FloatingTooltipState | null>(null)
  const groups = getNavigationGroups(role)
  const items = getNavigationItems(role)

  function showTooltip(label: string, target: HTMLElement) {
    const rect = target.getBoundingClientRect()
    setFloatingTooltip({
      label,
      top: rect.top + rect.height / 2,
      left: rect.right + 10,
    })
  }

  function clearTooltip() {
    setFloatingTooltip(null)
  }

  useEffect(() => {
    if (!drawerOpen) return

    const previousOverflow = document.body.style.overflow
    const menuButton = menuButtonRef.current
    document.body.style.overflow = 'hidden'

    const drawer = drawerRef.current
    const focusable = drawer?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
    )
    focusable?.[0]?.focus()

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCloseDrawer()
        return
      }

      if (event.key !== 'Tab' || !drawer) return
      const tabbable = drawer.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )
      if (tabbable.length === 0) return
      const first = tabbable[0]
      const last = tabbable[tabbable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      menuButton?.focus()
    }
  }, [drawerOpen, menuButtonRef, onCloseDrawer])

  const displayName = user?.full_name || user?.username || 'Account'
  const roleLabel =
    role === 'admin' ? 'Admin' : role === 'storekeeper' ? 'Storekeeper' : ''

  return (
    <>
      <aside
        aria-label="Desktop navigation"
        style={{
          width: collapsed
            ? DESKTOP_SIDEBAR_WIDTHS.collapsed
            : DESKTOP_SIDEBAR_WIDTHS.expanded,
        }}
        className="fixed inset-y-0 left-0 z-30 hidden flex-col overflow-hidden border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-200 ease-in-out motion-reduce:transition-none lg:flex"
      >
        <div
          className={`flex h-[3.25rem] shrink-0 items-center border-b border-sidebar-border ${
            collapsed ? 'justify-center px-2' : 'px-4'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-white">
              <SharkLogoMark className="size-4.5" />
            </div>
            {!collapsed && (
              <div className="min-w-0 overflow-hidden whitespace-nowrap">
                <p className="text-sm font-bold leading-none tracking-[0.08em] text-sidebar-foreground">
                  SHARK
                </p>
                <p className="mt-1 text-xs leading-none text-sidebar-muted">
                  Warehouse Ops
                </p>
              </div>
            )}
          </div>
        </div>

        {collapsed ? (
          <nav
            aria-label="Primary"
            onScroll={clearTooltip}
            className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-2 py-2 [scrollbar-width:thin] [scrollbar-color:var(--color-sidebar-control-border)_transparent]"
          >
            {groups.map((group, groupIndex) => {
              const groupItems = items.filter((item) => item.group === group.id)
              if (groupItems.length === 0) return null
              return (
                <div
                  key={group.id}
                  className={
                    groupIndex < groups.length - 1
                      ? 'space-y-0.5 border-b border-sidebar-border pb-1.5'
                      : 'space-y-0.5'
                  }
                >
                  {groupItems.map((item) => {
                    const Icon = item.icon
                    const active = isNavigationItemActive(pathname, item.to)
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        aria-label={item.label}
                        aria-current={active ? 'page' : undefined}
                        onMouseEnter={(event) =>
                          showTooltip(item.label, event.currentTarget)
                        }
                        onMouseLeave={clearTooltip}
                        onFocus={(event) =>
                          showTooltip(item.label, event.currentTarget)
                        }
                        onBlur={clearTooltip}
                        className={`group relative flex h-10 w-full shrink-0 items-center justify-center rounded-md outline-none transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-ring ${
                          active
                            ? 'bg-sidebar-active text-sidebar-accent'
                            : 'text-sidebar-secondary hover:bg-sidebar-active hover:text-sidebar-foreground'
                        }`}
                      >
                        {active && (
                          <span
                            aria-hidden="true"
                            className="absolute inset-y-1 left-0 w-[3px] rounded-full bg-sidebar-accent"
                          />
                        )}
                        <Icon
                          aria-hidden="true"
                          className={`size-4 shrink-0 ${
                            active
                              ? 'text-sidebar-accent'
                              : 'text-sidebar-muted group-hover:text-sidebar-foreground'
                          }`}
                          strokeWidth={active ? 2.25 : 2}
                        />
                      </Link>
                    )
                  })}
                </div>
              )
            })}
          </nav>
        ) : (
          <nav
            aria-label="Primary"
            className="min-h-0 flex-1 overflow-y-auto px-2 py-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {groups.map((group, groupIndex) => {
              const groupItems = items.filter((item) => item.group === group.id)
              if (groupItems.length === 0) return null
              return (
                <div
                  key={group.id}
                  className={groupIndex < groups.length - 1 ? 'mb-2.5' : ''}
                >
                  <p className="mb-1 px-2.5 text-xs font-semibold uppercase leading-4 tracking-[0.06em] text-sidebar-muted">
                    {group.label}
                  </p>
                  <div className="space-y-0.5">
                    {groupItems.map((item) => {
                      const Icon = item.icon
                      const active = isNavigationItemActive(pathname, item.to)
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          aria-current={active ? 'page' : undefined}
                          className={`group relative flex h-10 min-w-0 items-center gap-2 rounded-md pl-2.5 pr-2 text-sm font-medium outline-none transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-ring ${
                            active
                              ? 'bg-sidebar-active font-semibold text-sidebar-accent'
                              : 'text-sidebar-secondary hover:bg-sidebar-active hover:text-sidebar-foreground'
                          }`}
                        >
                          {active && (
                            <span
                              aria-hidden="true"
                              className="absolute inset-y-1.5 left-0 w-[3px] rounded-full bg-sidebar-accent"
                            />
                          )}
                          <Icon
                            aria-hidden="true"
                            className={`size-4 shrink-0 ${
                              active
                                ? 'text-sidebar-accent'
                                : 'text-sidebar-muted group-hover:text-sidebar-foreground'
                            }`}
                            strokeWidth={active ? 2.25 : 2}
                          />
                          <span className="min-w-0 flex-1 truncate">
                            {item.label}
                          </span>
                        </Link>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </nav>
        )}

        {user && (
          <div className="shrink-0 border-t border-sidebar-border p-2">
            <Link
              to="/profile"
              aria-label={collapsed ? `${displayName} profile` : undefined}
              onMouseEnter={
                collapsed
                  ? (event) => showTooltip(displayName, event.currentTarget)
                  : undefined
              }
              onMouseLeave={collapsed ? clearTooltip : undefined}
              onFocus={
                collapsed
                  ? (event) => showTooltip(displayName, event.currentTarget)
                  : undefined
              }
              onBlur={collapsed ? clearTooltip : undefined}
              className={`group relative flex items-center gap-2.5 rounded-md p-1.5 outline-none transition-colors hover:bg-sidebar-active focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-ring ${
                collapsed ? 'justify-center' : ''
              }`}
            >
              <span
                aria-hidden="true"
                className="flex size-8 shrink-0 items-center justify-center rounded-md border border-sidebar-control-border bg-sidebar-active text-xs font-bold text-sidebar-accent"
              >
                {getUserInitials(user.full_name, user.username)}
              </span>
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold leading-tight text-sidebar-foreground">
                    {displayName}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-xs leading-tight text-sidebar-muted">
                    {user.username}
                    {roleLabel ? ` · ${roleLabel}` : ''}
                  </p>
                </div>
              )}
            </Link>
          </div>
        )}
      </aside>

      {collapsed &&
        floatingTooltip &&
        typeof document !== 'undefined' &&
        createPortal(
          <span
            role="tooltip"
            style={{
              top: floatingTooltip.top,
              left: floatingTooltip.left,
            }}
            className="tooltip-enter pointer-events-none fixed z-50 -translate-y-1/2 whitespace-nowrap rounded-md border border-sidebar-control-border bg-sidebar px-2.5 py-1 text-xs font-medium text-sidebar-foreground shadow-md"
          >
            {floatingTooltip.label}
          </span>,
          document.body,
        )}

      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            aria-label="Close navigation overlay"
            aria-hidden="true"
            className="sidebar-drawer-overlay absolute inset-0 bg-sidebar/55"
            onClick={onCloseDrawer}
          />
          <div
            ref={drawerRef}
            role="dialog"
            aria-label="Navigation"
            aria-modal="true"
            className="sidebar-drawer-panel absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col overflow-y-auto border-r border-sidebar-border bg-sidebar p-4 text-sidebar-foreground shadow-xl"
          >
            <div className="mb-5 flex items-center justify-between gap-2 border-b border-sidebar-border pb-3.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-white">
                  <SharkLogoMark className="size-4.5" />
                </div>
                <div className="min-w-0">
                  <span className="block text-sm font-bold leading-none tracking-[0.08em] text-sidebar-foreground">
                    SHARK
                  </span>
                  <div className="mt-1.5">
                    <RoleBadge role={role} />
                  </div>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close navigation"
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-md border border-sidebar-control-border bg-sidebar-active text-sidebar-secondary outline-none transition-colors hover:text-sidebar-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-ring"
                onClick={onCloseDrawer}
              >
                <X aria-hidden="true" className="size-4" />
                <span className="sr-only">Close</span>
              </button>
            </div>
            <div className="min-h-0 flex-1">
              <DrawerNavigationLinks
                items={items}
                role={role}
                pathname={pathname}
                onNavigate={onCloseDrawer}
              />
            </div>
          </div>
        </div>
      )}
    </>
  )
}
