# Dashboard Polish Implementation Prompt

## Goal

Polish the Inv dashboard and shared shell/token touches without changing the core design system (`#0f172a` sidebar, `#1d4ed8` accent, `#f8fafc` background), adding new features, adding dependencies, or exposing admin-only actions to storekeepers. Keep docs (`docs/DESIGN.md`, `docs/UI-GUIDELINES.md`) in sync with the approved visual updates.

## Skills and Design Docs Read

- `C:\Users\kkun0\.agents\skills\impeccable\SKILL.md`
- `C:\Users\kkun0\.agents\skills\impeccable\reference\polish.md`
- `C:\Users\kkun0\.agents\skills\impeccable\reference\craft-floor.md`
- `AGENTS.md`
- `docs/DESIGN.md`
- `docs/UI-GUIDELINES.md`
- `docs/ARCHITECTURE.md`
- `docs/api/README.md`

## Existing Code Inspected

- `frontend/src/index.css`
- `frontend/src/lib/formatters.ts`
- `frontend/src/components/shared/StatusBadge.tsx`
- `frontend/src/components/ui/badge.tsx`
- `frontend/src/components/ui/chart.tsx`
- `frontend/src/components/ui/table.tsx`
- `frontend/src/layouts/AppLayout.tsx`
- `frontend/src/layouts/Sidebar.tsx`
- `frontend/src/layouts/Sidebar.test.tsx`
- `frontend/src/layouts/TopBar.tsx`
- `frontend/src/layouts/sidebarSizing.ts`
- `frontend/src/features/dashboard/pages/DashboardPage.tsx`
- `frontend/src/features/dashboard/api.ts`
- `frontend/src/features/dashboard/hooks.ts`
- `frontend/src/features/dashboard/types.ts`
- `frontend/src/features/dashboard/components/DashboardKpiRow.tsx`
- `frontend/src/features/dashboard/components/DashboardQuickActions.tsx`
- `frontend/src/features/dashboard/components/DashboardTables.tsx`
- `frontend/src/features/dashboard/components/DashboardWidget.tsx`
- `frontend/src/features/dashboard/components/InventoryValueByCategoryChart.tsx`
- `frontend/src/features/dashboard/components/inventoryValueChartUtils.ts`
- `frontend/src/features/dashboard/components/StockMovementChart.tsx`
- `frontend/src/features/dashboard/components/stockMovementChartUtils.ts`
- `backend/apps/reports/services.py` and `backend/apps/reports/views.py`
- `backend/apps/catalog/services.py`

## Decisions and Assumptions

- **Period toggle scope:** Verified no visible widget other than Stock movement uses `period` (`summary.losses.amount` is not displayed). Move `DashboardPeriodSwitcher` into the Stock movement card header and call `useDashboardSummary(30)` in `DashboardPage` so it shares `TopBar`'s query cache.
- **90-day buckets:** `get_dashboard_movement(90)` already returns weekly buckets (`bucket: "week"`), so the frontend plots API weekly buckets directly without a client-side rollup.
- **Avatars:** Remove the duplicate desktop-only Sidebar bottom avatar (`Sidebar.tsx`) and keep the TopBar account popover (`TopBar.tsx`) which provides Profile + RoleBadge + Logout across all viewports.
- **Amber contrast:** Use `amber-50` (`#fffbeb`) for `--color-low-stock-bg` and `--color-po-partial-bg` so `amber-700` (`#b45309`) text achieves `4.77:1` WCAG AA contrast. Use `emerald-700` (`#047857`) on `#ecfdf3` (`5.01:1` AA).
- **Doc sync:** Update `docs/DESIGN.md` and `docs/UI-GUIDELINES.md` to record: (1) tabular sans figures for money and counts, monospace for SKUs and document numbers; (2) `white/10` active sidebar state with white icon/text; (3) `emerald-700` / `amber-700` status text with `#fffbeb` amber tint.

## Files Likely to Change

- `frontend/src/index.css`
- `frontend/src/lib/formatters.ts`
- `frontend/src/components/shared/StatusBadge.tsx`
- `frontend/src/components/ui/chart.tsx`
- `frontend/src/layouts/AppLayout.tsx`
- `frontend/src/layouts/Sidebar.tsx`
- `frontend/src/layouts/Sidebar.test.tsx`
- `frontend/src/layouts/TopBar.tsx`
- `frontend/src/features/dashboard/pages/DashboardPage.tsx`
- `frontend/src/features/dashboard/components/DashboardKpiRow.tsx`
- `frontend/src/features/dashboard/components/DashboardQuickActions.tsx`
- `frontend/src/features/dashboard/components/DashboardWidget.tsx`
- `frontend/src/features/dashboard/components/DashboardTables.tsx`
- `frontend/src/features/dashboard/components/StockMovementChart.tsx`
- `frontend/src/features/dashboard/components/stockMovementChartUtils.ts`
- `frontend/src/features/dashboard/components/InventoryValueByCategoryChart.tsx`
- `frontend/src/features/dashboard/components/inventoryValueChartUtils.ts`
- New/updated tests: `frontend/src/lib/formatters.test.ts`, `frontend/src/features/dashboard/components/dashboardCharts.test.ts` (or `DashboardPage.test.tsx`)
- `docs/DESIGN.md`
- `docs/UI-GUIDELINES.md`

## Implementation Requirements

### Visual Interpretation, Typography, Spacing, Colors, and Responsiveness

- **Palette:** Preserve `#0f172a` sidebar, `#1d4ed8` accent, `#f8fafc` canvas, `#ffffff` cards, `#e2e8f0` (`slate-200`) crisp borders with `shadow-xs`.
- **Sidebar active state:** `--color-sidebar-active: rgb(255 255 255 / 0.1)` and `--color-sidebar-active-foreground: #ffffff` (applies to desktop expanded, collapsed rail, and mobile drawer). Remove bottom user avatar block from `Sidebar.tsx`.
- **Status tokens:** `--color-in-stock` & `--color-po-received` = `#047857` (`emerald-700`); `--color-low-stock` & `--color-po-partial` = `#b45309` (`amber-700`) on `#fffbeb` (`amber-50`) background.
- **Typography:** Use `IBM Plex Sans` with `tabular-nums` for KPI values, money, percentages, and counts (including chart totals and tooltips). Keep `IBM Plex Mono` strictly for SKUs, PO numbers, and stock document numbers.
- **UI-GUIDELINES alignment:** Compact enterprise scannability, zero gradient/blur noise, restraint on pills/badges (one warning cue per reorder row), crisp 120–180ms transitions respecting `prefers-reduced-motion`.

### 1. Bugs & Formatting

- Unify `formatMoney` / `formatWholeDollar` into `formatCurrency(value: string | number, decimals: 0 | 2 = 2)` with `en-US` thousands separators; remove `formatMoney`. Use `decimals = 0` on KPI cards (`DashboardKpiRow`), `decimals = 2` on tables and lists (`OpenPurchaseOrdersTable`, `InventoryValueByCategoryChart`).
- Fix `TopBar` global search so placeholder/input text never collides with `Ctrl K` / `⌘K` badge (`lg:w-72`, `lg:pr-20`, concise placeholder `"Search SKU or product..."`).
- Fix `"Needs reorder"` clipping: remove `Status` column, add `overflow-x-auto` to `TableFrame`, render `on_order === 0` on a single `whitespace-nowrap` line (`0 · not ordered` or muted `—` if cramped at 1280px), keep numeric cells neutral (remove red/amber coloring and coverage bar), and render one compact icon + text cue (`Out of stock` with `PackageX` or `Low stock` with `TriangleAlert`) per row alongside the SKU so out-of-stock and low-stock remain clearly distinguished without relying on color alone.

### 2. Layout

- **KPI row:** `grid-cols-1 md:grid-cols-2 xl:grid-cols-4`, tighter vertical padding (`py-2.5`), neutral `border-border bg-surface shadow-xs`, no colored top borders. Remove the overdue progress bar, keep `"X of Y overdue"` text.
- **Charts row:** `xl:col-span-7` (Stock movement) / `xl:col-span-5` (Inventory value by category). Move `DashboardPeriodSwitcher` into Stock movement header (removing `{period}D WINDOW`). Make `DashboardWidget` content `flex flex-col` and `StockMovementChart` fill full card height (`flex-1 min-h-56`).
- **Category value card:** Remove duplicate total header. Show top 5 categories by value plus an aggregated `"Other"` row when more than 5 categories exist, with a `"Show all (N)"` / `"Show top 5"` toggle button.
- **Middle row:** `xl:col-span-7` (Needs reorder) / `xl:col-span-5` (Recent activity), promoting Needs reorder to `xl:col-span-12` only if 1280px testing still clips. Keep one product list link (`View all products` → `/products`) in the Needs reorder header and remove the duplicate footer.

### 3. Chart, Color & Cleanup

- **Stock movement chart:** Grouped bars (`BarChart` + `Bar`) with rounded top corners (`radius={[3, 3, 0, 0]}`), green received (`var(--color-in-stock)`), slate issued (`#475569`), ~15% headroom above the tallest bar, readable ticks at 7/30/90 days (weekly buckets for 90 days).
- **Category bars:** Single accent color (`var(--color-primary)` / `#1d4ed8`) for all category bars.
- **PO status pills:** In `StatusBadge.tsx`, render the bullet dot only when `showDot && !StatusIcon`.
- **Recent activity:** Align `StatusBadge` (`Receipt`/`Issue`/`Adjustment`) cleanly in a fixed right-side column before the right-aligned units delta so badges align vertically across rows.

## Business Rules & Security Requirements

- **Read-only dashboard:** No stock mutations, no sales/revenue/profit metrics.
- **Shared role access:** Both `admin` and `storekeeper` view the identical dashboard widgets and data. Admin-only quick actions (`Add product`, `New purchase order`, `Adjust stock`) remain gated by `role === 'admin'`; storekeepers only see `Receive stock` and `Issue stock`. No admin-only actions added to reorder rows.
- **Backend enforcement unchanged:** No backend endpoint or permission changes.

## Acceptance Criteria

- No clipping or horizontal overflow at `1280px`, `1920px`, or mobile (`375px` / `390px`) widths.
- Search placeholder does not collide with `Ctrl K` badge.
- One shared currency formatter produces whole dollars with commas in KPIs and 2-decimal dollars with commas in tables/lists.
- Period toggle lives inside Stock movement card and only drives Stock movement.
- Grouped bar chart renders received (green) and issued (slate) with Y-axis headroom, filling its card height, readable at 7/30/90 days.
- Category card shows top 5 + "Other" with Show all / Show top 5 toggle, single accent bar color, no duplicate total.
- Needs reorder has no Status column, neutral numbers, one icon+text warning cue per row, single-line on-order display, one link to `/products`, and `overflow-x-auto` fallback.
- Recent activity badges align vertically; PO status pills have no redundant bullet dot; overdue progress bar removed; sidebar bottom avatar removed; active sidebar item is `white/10` with white icon/text; status text is `emerald-700`/`amber-700` (`amber-50` tint).
- All existing and new/updated frontend tests pass; typecheck, lint, and build pass.
- `docs/DESIGN.md` and `docs/UI-GUIDELINES.md` updated to match.

## Checks to Run

- Frontend: `npm run typecheck`, `npm run lint`, `npm test -- --run`, `npm run build`
- Backend: `.\.venv\Scripts\python.exe backend\manage.py check`
- Browser visual verification at `1280px`, `1920px`, and `390px` (mobile) for both Admin and Storekeeper roles.

## Manual Test Steps After Implementation

1. Start backend (`.\.venv\Scripts\python.exe backend\manage.py runserver`) and frontend (`npm run dev` in `frontend/`); watch both terminals for errors.
2. Log in as **Admin** and open `/dashboard` at `1280px`, `1920px`, and mobile (`390px`):
   - Verify 4 KPI cards in a row on desktop, 2 on tablet, 1 on mobile, with neutral slate borders, subtle shadow, whole-dollar comma-formatted values, tabular sans figures, and `"X of Y overdue"` without a progress bar.
   - Verify search bar placeholder does not touch `Ctrl K`; verify only the TopBar account menu avatar appears (no sidebar bottom avatar) and active sidebar item has a subtle white/10 fill with white text and icon.
   - Toggle `7 / 30 / 90 days` inside Stock movement; verify grouped bars (green received, slate issued) fill card height with headroom and remain readable at 90 days.
   - Verify Category value shows top 5 + "Other" (when > 5 categories exist) with single-color accent bars, no duplicate total, and working `Show all` / `Show top 5` toggle.
   - Verify Needs reorder fits cleanly without right-edge clipping, has no Status column, shows neutral numbers + one icon/text warning cue per row, single-line `on_order`, and one `View all products` link.
   - Verify Recent inventory activity badges align vertically, and Open POs status pills show icons without a duplicate bullet dot and 2-decimal comma-formatted currency.
3. Log out via the TopBar account menu, log in as **Storekeeper**, open `/dashboard`, and confirm the identical widgets render without admin-only quick actions (`Add product`, `New purchase order`, `Adjust stock`).
