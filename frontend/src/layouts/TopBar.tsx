import {
  type FormEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Bell,
  ChevronDown,
  KeyRound,
  LogOut,
  PanelLeft,
  Search,
} from 'lucide-react'
import { RoleBadge } from '@/components/shared/RoleBadge'
import { SharkLogoMark } from '@/components/shared/SharkLogoMark'
import { Spinner } from '@/components/shared/Spinner'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import type { AuthRole, AuthUser } from '@/features/auth/types'
import { useDashboardSummary } from '@/features/dashboard/hooks'
import type { DashboardSummary } from '@/features/dashboard/types'
import { getNavigationBreadcrumb } from './navigationConfig'

interface TopBarProps {
  role: AuthRole | null
  user: AuthUser | null
  isDesktop: boolean
  sidebarExpanded: boolean
  isLoggingOut: boolean
  menuButtonRef: RefObject<HTMLButtonElement | null>
  onToggleSidebar: () => void
  onLogout: () => void
}

function getUserInitials(
  fullName: string | null | undefined,
  username: string | undefined,
): string {
  const nameParts = (fullName?.trim() || username?.trim() || '')
    .split(/\s+/)
    .filter(Boolean)
  if (nameParts.length === 0) return '?'

  const first = nameParts[0][0]
  const last = nameParts.length > 1 ? nameParts[nameParts.length - 1][0] : ''
  return `${first}${last}`.toUpperCase()
}

function getShortcutLabel(): string {
  if (typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent)) {
    return '⌘K'
  }
  return 'Ctrl K'
}

interface NotificationAlertItem {
  to: string
  label: string
  dotClassName: string
}

function getNotificationAlertItems(
  summary: DashboardSummary | undefined,
): NotificationAlertItem[] {
  if (!summary) return []

  const items: NotificationAlertItem[] = []
  if (summary.out_of_stock_count > 0) {
    const count = summary.out_of_stock_count
    items.push({
      to: '/products?out_of_stock=true',
      label:
        count === 1
          ? '1 product out of stock'
          : `${count} products out of stock`,
      dotClassName: 'bg-out-of-stock-inline',
    })
  }
  if (summary.low_stock_count > 0) {
    const count = summary.low_stock_count
    items.push({
      to: '/products?low_stock=true',
      label:
        count === 1
          ? '1 product low on stock'
          : `${count} products low on stock`,
      dotClassName: 'bg-low-stock-inline',
    })
  }
  const overdueCount = summary.alert_counts.overdue_purchase_orders
  if (overdueCount > 0) {
    items.push({
      to: '/purchase-orders',
      label:
        overdueCount === 1
          ? '1 purchase order overdue'
          : `${overdueCount} purchase orders overdue`,
      dotClassName: 'bg-out-of-stock-inline',
    })
  }
  return items
}

export function TopBar({
  role,
  user,
  isDesktop,
  sidebarExpanded,
  isLoggingOut,
  menuButtonRef,
  onToggleSidebar,
  onLogout,
}: TopBarProps) {
  const [globalSearch, setGlobalSearch] = useState('')
  const [notificationsOpenLocation, setNotificationsOpenLocation] = useState<
    string | null
  >(null)
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)
  const globalSearchInputRef = useRef<HTMLInputElement>(null)
  const location = useLocation()
  const navigate = useNavigate()
  const locationKey = `${location.pathname}${location.search}`
  const notificationsOpen = notificationsOpenLocation === locationKey
  const breadcrumb = getNavigationBreadcrumb(location.pathname)
  const shortcutLabel = getShortcutLabel()
  const summary = useDashboardSummary(30)
  const alertItems = getNotificationAlertItems(summary.data)
  const isSummaryLoading = summary.isLoading || (!summary.data && !summary.isError)
  const bellAriaLabel = isSummaryLoading
    ? 'Notifications: loading'
    : summary.isError
      ? 'Notifications: failed to load'
      : alertItems.length === 0
        ? 'Notifications: nothing needs attention'
        : `Notifications: ${alertItems.map((item) => item.label).join(', ')}`

  function submitGlobalSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const search = globalSearch.trim()
    if (!search) return
    navigate(`/products?search=${encodeURIComponent(search)}`)
  }

  useEffect(() => {
    if (!isDesktop) return

    function handleSearchShortcut(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        (!event.ctrlKey && !event.metaKey) ||
        event.altKey ||
        event.shiftKey ||
        event.key.toLowerCase() !== 'k'
      ) {
        return
      }

      const target = event.target
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.closest('input, textarea, select, [contenteditable="true"]'))
      ) {
        return
      }

      const searchInput = globalSearchInputRef.current
      if (!searchInput) return

      event.preventDefault()
      searchInput.focus()
    }

    document.addEventListener('keydown', handleSearchShortcut)
    return () => document.removeEventListener('keydown', handleSearchShortcut)
  }, [isDesktop])

  return (
    <header className="sticky top-0 z-20 flex h-12 min-w-0 items-center justify-between gap-2.5 border-b border-border bg-surface px-3 sm:px-4">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            ref={menuButtonRef}
            aria-label="Toggle sidebar"
            aria-expanded={sidebarExpanded}
            className="inline-flex size-10 items-center justify-center rounded-md text-secondary transition-[color,background-color,transform] duration-120 ease-out hover:bg-surface-hover hover:text-foreground active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transform-none motion-reduce:transition-none"
            onClick={onToggleSidebar}
          >
            <PanelLeft aria-hidden="true" className="size-4" />
          </button>
          <div className="flex shrink-0 items-center gap-2 lg:hidden">
            <div className="flex size-7 items-center justify-center rounded-md bg-primary text-white">
              <SharkLogoMark className="size-4" />
            </div>
            <span className="text-sm font-bold tracking-[0.08em] text-foreground">
              SHARK
            </span>
          </div>
        </div>

        {breadcrumb && (
          <nav
            aria-label="Breadcrumb"
            className="hidden min-w-0 items-center gap-1.5 text-sm text-muted md:flex"
          >
            <span className="shrink-0">{breadcrumb.groupLabel}</span>
            <span aria-hidden="true" className="shrink-0">
              /
            </span>
            {breadcrumb.detailLabel ? (
              <>
                <Link
                  to={breadcrumb.itemTo}
                  className="shrink-0 text-secondary transition-colors hover:text-accent focus-visible:rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {breadcrumb.itemLabel}
                </Link>
                <span aria-hidden="true" className="shrink-0">
                  /
                </span>
                <span
                  aria-current="page"
                  className="truncate font-semibold text-foreground"
                >
                  {breadcrumb.detailLabel}
                </span>
              </>
            ) : (
              <span
                aria-current="page"
                className="truncate font-semibold text-foreground"
              >
                {breadcrumb.itemLabel}
              </span>
            )}
          </nav>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
        <form
          role="search"
          aria-label="Global search"
          onSubmit={submitGlobalSearch}
          className="hidden md:block"
        >
          <label htmlFor="global-search" className="sr-only">
            Global search
          </label>
          <div className="relative w-44 lg:w-64">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted"
            />
            <input
              id="global-search"
              ref={globalSearchInputRef}
              type="search"
              aria-label="Global search"
              value={globalSearch}
              onChange={(event) =>
                setGlobalSearch(event.currentTarget.value)
              }
              placeholder="Jump to SKU or product..."
              className="h-10 w-full rounded-md border border-border-strong bg-background pl-8 pr-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted hover:border-border-hover focus-visible:border-accent focus-visible:bg-surface focus-visible:ring-2 focus-visible:ring-ring/20 lg:pr-14"
            />
            <kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-xs leading-none text-muted lg:inline">
              {shortcutLabel}
            </kbd>
          </div>
        </form>

        <Popover
          open={notificationsOpen}
          onOpenChange={(open) =>
            setNotificationsOpenLocation(open ? locationKey : null)
          }
        >
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={bellAriaLabel}
              className="relative inline-flex size-10 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-secondary transition-[color,background-color,transform] duration-120 ease-out hover:bg-surface-hover hover:text-foreground active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transform-none motion-reduce:transition-none"
            >
              <Bell aria-hidden="true" className="size-4" />
              {!isSummaryLoading && !summary.isError && alertItems.length > 0 && (
                <span
                  aria-hidden="true"
                  data-testid="notification-badge"
                  className="absolute -right-1 -top-1 inline-flex min-w-4.5 items-center justify-center rounded-full bg-out-of-stock-inline px-1 text-xs font-bold leading-tight text-white tabular-nums"
                >
                  {alertItems.length}
                </span>
              )}
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" sideOffset={8} className="w-72 p-2">
            <p className="border-b border-border px-2 pb-2 pt-1 text-xs font-semibold uppercase tracking-wide text-muted">
              Notifications
            </p>
            {isSummaryLoading ? (
              <div
                role="status"
                className="flex items-center gap-2 px-2 py-3 text-sm text-muted"
              >
                <Spinner decorative className="size-4" />
                <span>Loading alerts...</span>
              </div>
            ) : summary.isError ? (
              <div
                role="alert"
                className="flex items-center justify-between gap-2 px-2 py-3 text-sm text-out-of-stock"
              >
                <span>Could not load alerts.</span>
                <button
                  type="button"
                  onClick={() => void summary.refetch()}
                  className="shrink-0 rounded px-2 py-1 text-xs font-semibold text-accent hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  Retry
                </button>
              </div>
            ) : alertItems.length === 0 ? (
              <p className="px-2 py-3 text-sm text-muted">
                Nothing needs attention
              </p>
            ) : (
              <ul className="mt-1 space-y-0.5">
                {alertItems.map((item) => (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      onClick={() => setNotificationsOpenLocation(null)}
                      className="flex items-center gap-2.5 rounded-md px-2 py-2 text-sm font-medium text-foreground tabular-nums outline-none transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <span
                        aria-hidden="true"
                        className={`size-2 shrink-0 rounded-full ${item.dotClassName}`}
                      />
                      <span>{item.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </PopoverContent>
        </Popover>

        <Popover open={accountMenuOpen} onOpenChange={setAccountMenuOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label="Open account menu"
              className="inline-flex h-10 items-center gap-2 rounded-md border border-border bg-surface px-2 text-secondary transition-[color,background-color,transform] duration-120 ease-out hover:bg-surface-hover hover:text-foreground active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transform-none motion-reduce:transition-none"
            >
              <span
                aria-hidden="true"
                className="inline-flex size-6 shrink-0 items-center justify-center rounded-sm bg-surface-subtle text-xs font-bold text-foreground"
              >
                {getUserInitials(user?.full_name, user?.username)}
              </span>
              <span className="hidden max-w-32 truncate text-sm font-medium text-foreground sm:inline">
                {user?.username}
              </span>
              <ChevronDown
                aria-hidden="true"
                className={`size-3.5 shrink-0 text-muted transition-transform duration-150 ease-out motion-reduce:transition-none ${
                  accountMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" sideOffset={8} className="w-56 p-2">
            {user && (
              <div className="mb-1 border-b border-border px-2 pb-2.5 pt-1">
                <p className="truncate text-sm font-semibold text-foreground">
                  {user.full_name || user.username}
                </p>
                <div className="mt-1.5">
                  <RoleBadge role={role} />
                </div>
              </div>
            )}
            <Link
              to="/profile"
              onClick={() => setAccountMenuOpen(false)}
              className="flex h-10 w-full items-center gap-2 rounded-md px-2 text-sm font-medium text-secondary outline-none transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <KeyRound aria-hidden="true" className="size-4 text-muted" />
              <span>Profile</span>
            </Link>
            <button
              type="button"
              onClick={onLogout}
              disabled={isLoggingOut}
              aria-label={isLoggingOut ? 'Logging out...' : 'Log out'}
              aria-busy={isLoggingOut || undefined}
              className="flex h-10 w-full items-center gap-2 rounded-md px-2 text-sm font-medium text-secondary outline-none transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isLoggingOut ? (
                <>
                  <Spinner decorative className="size-4" />
                  <span>Logging out...</span>
                </>
              ) : (
                <>
                  <LogOut aria-hidden="true" className="size-4 text-muted" />
                  <span>Log out</span>
                </>
              )}
            </button>
          </PopoverContent>
        </Popover>
      </div>
    </header>
  )
}
