# Canvas Token & Surface Hierarchy Update Implementation Prompt

## Goal

Update the Inv page canvas token (`--color-background`) from `#f8fafc` (`slate-50`) to `#f1f5f9` (`slate-100`) so white cards (`#ffffff`) with `#e2e8f0` borders read with clearer elevation, while keeping table headers at `#f8fafc`. Audit and fix every surface/control that previously relied on `#f1f5f9` directly on the canvas (hover states, skeletons, segmented controls, disabled fields, draft badges, empty states, and card-internal strips that previously reused `bg-background`) strictly through design tokens in `frontend/src/index.css` — no one-off hex or raw Tailwind color classes. Sync `docs/DESIGN.md` and `docs/UI-GUIDELINES.md`, run all checks, and commit this change on its own so it is trivially revertible.

## Skills and Design Docs Read

- `C:\Users\kkun0\.agents\skills\impeccable\SKILL.md`
- `C:\Users\kkun0\.agents\skills\impeccable\reference\polish.md`
- `C:\Users\kkun0\.agents\skills\impeccable\reference\operate.md`
- `AGENTS.md`
- `docs/DESIGN.md`
- `docs/UI-GUIDELINES.md`
- `docs/ARCHITECTURE.md`
- *(Will read `C:\Users\kkun0\.agents\skills\impeccable\reference\craft-floor.md` immediately before any UI edit after approval.)*

## Existing Code Inspected

- `frontend/src/index.css`
- `frontend/src/layouts/AppLayout.tsx`, `AuthLayout.tsx`, `TopBar.tsx`
- `frontend/src/app/routeGuards.tsx`, `NotFoundPage.tsx`
- `frontend/src/components/ui/table.tsx`, `button.tsx`, `input.tsx`, `textarea.tsx`, `select.tsx`, `badge.tsx`, `command.tsx`
- `frontend/src/components/shared/Skeleton.tsx`, `DataTable.tsx`, `QueryState.tsx`, `SerialInput.tsx`, `FilterBar.tsx`, `LineItemsEditor.tsx`, `CatalogImage.tsx`, `CatalogImageField.tsx`, `RoleBadge.tsx`, `StatCard.tsx`, `PageHeader.tsx`
- `frontend/src/features/dashboard/pages/DashboardPage.tsx`, `components/DashboardKpiRow.tsx`, `DashboardQuickActions.tsx`, `DashboardWidget.tsx`, `DashboardTables.tsx`, `InventoryValueByCategoryChart.tsx`, `StockMovementChart.tsx`
- `frontend/src/features/products/pages/ProductDetailPage.tsx`, `ProductFormPage.tsx`, `ProductsListPage.tsx`, `components/ProductInfo.tsx`, `ProductSerialsTab.tsx`
- `frontend/src/features/purchase-orders/pages/PurchaseOrdersListPage.tsx`, `PurchaseOrderDetailPage.tsx`, `PurchaseOrderFormPage.tsx`, `PurchaseOrderReceivePage.tsx`, `components/PurchaseOrderActions.tsx`, `PurchaseOrderLinesTable.tsx`, `PurchaseOrderPipeline.tsx`, `PurchaseOrderReceiptsSection.tsx`, `PurchaseOrderReceiveForm.tsx`, `ReceiveLineCard.tsx`
- `frontend/src/features/reports/pages/ReportsPage.tsx`
- `frontend/src/features/stock/pages/StockHistoryPage.tsx`, `StockDocumentDetailPage.tsx`, `AdjustStockPage.tsx`, `IssueStockPage.tsx`, `components/AdjustLineRow.tsx`, `IssueLineRow.tsx`
- `frontend/src/features/auth/pages/ProfilePage.tsx`, `LoginPage.tsx`
- `frontend/src/features/suppliers/components/SupplierDialog.tsx`
- `frontend/src/features/users/components/UserDialog.tsx`

## Decisions and Assumptions

- **Zero new tokens needed — cleanly separate the existing 4 neutral surface tokens + draft badge token in `frontend/src/index.css`:**
  - `--color-background: #f1f5f9` — Page canvas only (`:root`, `body`, `.auth-canvas-grid`, `AppLayout`, `AuthLayout`, `routeGuards`).
  - `--color-surface: #ffffff` — Cards, top utility bar, dialogs, popovers, enabled inputs, active segmented control pills.
  - `--color-border: #e2e8f0` — Card borders and dividers (unchanged).
  - `--color-surface-subtle: #f8fafc` — Table headers (`TableHeader`, sticky `TableHead`, custom `<thead>`s), table footers, card header/footer strips, subtle table/list/KPI hovers on white, inset info bands, SKU/metadata chips, and `EmptyState`.
  - `--color-surface-muted: #e2e8f0` — Skeletons (`Skeleton`), segmented control tracks, disabled/read-only field fills, progress/chart bar tracks, inactive PO pipeline steps, and TopBar avatar initials chip.
  - `--color-surface-hover: #e2e8f0` — Hover/focus/active fills for ghost/outline buttons, menu items, select/command options, and TopBar controls — clearly visible on both `#f1f5f9` canvas and `#ffffff` surfaces.
  - `--color-po-draft-bg: #e2e8f0` — Draft PO badge fill (`StatusBadge` renders directly on `#f1f5f9` canvas in `PurchaseOrderDetailPage` header).
- **Verified WCAG 2.1 contrast ratios:**
  - `#0F172A` on `#F1F5F9` canvas: `16.30:1` (AAA)
  - `#334155` on `#F1F5F9` canvas: `9.45:1` (AAA)
  - `#526071` on `#F1F5F9` canvas: `5.86:1` (AA)
  - `#526071` on `#F8FAFC` table headers/subtle: `6.14:1` (AA)
  - `#0F172A` / `#334155` / `#526071` on `#E2E8F0` muted/hover: `14.48:1` (AAA) / `8.40:1` (AAA) / `5.21:1` (AA)
  - `#334155` on `#E2E8F0` (`--color-po-draft` / `--color-po-draft-bg`): `8.40:1` (AAA)
- **Preserve unrelated worktree files:** Leave the 4 pre-existing untracked prompt files in `prompts/` unstaged and untouched when creating the isolated commit.

## Files Likely to Change

- `frontend/src/index.css`
- `frontend/src/components/ui/table.tsx`
- `frontend/src/components/ui/input.tsx`
- `frontend/src/components/ui/textarea.tsx`
- `frontend/src/components/ui/select.tsx`
- `frontend/src/components/shared/DataTable.tsx`
- `frontend/src/components/shared/QueryState.tsx`
- `frontend/src/components/shared/SerialInput.tsx`
- `frontend/src/layouts/TopBar.tsx`
- `frontend/src/features/dashboard/components/DashboardKpiRow.tsx`
- `frontend/src/features/dashboard/components/DashboardQuickActions.tsx`
- `frontend/src/features/dashboard/components/DashboardTables.tsx`
- `frontend/src/features/dashboard/components/DashboardWidget.tsx`
- `frontend/src/features/dashboard/components/InventoryValueByCategoryChart.tsx`
- `frontend/src/features/dashboard/components/StockMovementChart.tsx`
- `frontend/src/features/products/components/ProductInfo.tsx`
- `frontend/src/features/products/components/ProductSerialsTab.tsx`
- `frontend/src/features/products/pages/ProductFormPage.tsx`
- `frontend/src/features/products/pages/ProductsListPage.tsx`
- `frontend/src/features/purchase-orders/components/PurchaseOrderLinesTable.tsx`
- `frontend/src/features/purchase-orders/components/PurchaseOrderPipeline.tsx`
- `frontend/src/features/purchase-orders/components/PurchaseOrderReceiptsSection.tsx`
- `frontend/src/features/purchase-orders/components/ReceiveLineCard.tsx`
- `frontend/src/features/purchase-orders/pages/PurchaseOrderDetailPage.tsx`
- `frontend/src/features/purchase-orders/pages/PurchaseOrderFormPage.tsx`
- `frontend/src/features/purchase-orders/pages/PurchaseOrdersListPage.tsx`
- `frontend/src/features/reports/pages/ReportsPage.tsx`
- `frontend/src/features/stock/components/AdjustLineRow.tsx`
- `frontend/src/features/stock/components/IssueLineRow.tsx`
- `frontend/src/features/stock/pages/AdjustStockPage.tsx`
- `frontend/src/features/stock/pages/IssueStockPage.tsx`
- `frontend/src/features/stock/pages/StockDocumentDetailPage.tsx`
- `frontend/src/features/auth/pages/ProfilePage.tsx`
- `frontend/src/features/suppliers/components/SupplierDialog.tsx`
- `frontend/src/features/users/components/UserDialog.tsx`
- New focused token regression test (e.g. `frontend/src/index.css.test.ts` or token assertion test)
- `docs/DESIGN.md`
- `docs/UI-GUIDELINES.md`

## Implementation Requirements

### Visual Interpretation, Typography, Spacing, Colors, and Responsiveness

- **Surface hierarchy:** `#f1f5f9` page canvas (`--color-background`) -> `#ffffff` cards & topbar (`--color-surface`) with `#e2e8f0` borders (`--color-border`) -> `#f8fafc` table headers & subtle inner strips (`--color-surface-subtle`) -> `#e2e8f0` recessed controls, skeletons, disabled fills, and interactive hover states (`--color-surface-muted` / `--color-surface-hover`).
- **No regressions to typography, spacing, layout, motion, or responsiveness:** Keep `IBM Plex Sans`, `IBM Plex Mono`, 120–180ms transitions, `prefers-reduced-motion: reduce`, `#0f172a` sidebar, and `#1d4ed8` primary accent unchanged.
- **UI-GUIDELINES alignment:** Maintain crisp flat surfaces, zero blur/gradient noise, no nested card clutter, and WCAG 2.1 AA/AAA text/control contrast across all states.

### 1. Update Core Surface Tokens (`frontend/src/index.css`)

- Change `--color-background` from `#f8fafc` to `#f1f5f9`.
- Keep `--color-surface: #ffffff` and `--color-border: #e2e8f0`.
- Change `--color-surface-subtle` from `#f1f5f9` to `#f8fafc` (so `TableHeader`, sticky `TableHead`, `PurchaseOrderLinesTable` `<thead>`, and `PurchaseOrderReceiveForm` `<thead>` all render at `#f8fafc`).
- Change `--color-surface-muted` from `#f1f5f9` to `#e2e8f0` (automatically lifting `Skeleton` above `#f1f5f9` canvas and `#ffffff` cards).
- Change `--color-surface-hover` from `#f1f5f9` to `#e2e8f0` (automatically lifting ghost/outline button hovers, menu/select/command hovers, and TopBar control hovers above `#f1f5f9` canvas).
- Change `--color-po-draft-bg` from `#f1f5f9` to `#e2e8f0` (so `DRAFT` badges in `PageHeader` never blend into `#f1f5f9` canvas).

### 2. Reassign Semantic Tokens Where Components Previously Used `#f1f5f9` or `bg-background`

- **Segmented controls -> `bg-surface-muted` (`#e2e8f0`) track with `bg-surface` (`#ffffff`) active pill:**
  - `ProductSerialsTab.tsx` (directly on `#f1f5f9` canvas; also align inactive option text from `text-muted` to `text-secondary` for consistency & AAA contrast)
  - `DashboardQuickActions.tsx` (`DashboardPeriodSwitcher`)
  - `PurchaseOrdersListPage.tsx` (status filter)
  - `ReportsPage.tsx` (report tab switcher)
- **Disabled & read-only fields -> solid `disabled:border-border disabled:bg-surface-muted disabled:text-secondary` (dropping `disabled:opacity-60` so `#e2e8f0` stays solid against `#f1f5f9` with 8.40:1 AAA value and 5.21:1 AA placeholder contrast):**
  - `Input`, `Textarea`, `SelectTrigger`, `SerialInput` (`disabled:bg-surface-subtle disabled:opacity-60` -> `disabled:border-border disabled:bg-surface-muted disabled:text-secondary`)
  - `ReportsPage.tsx` category `<select>` (add `disabled:cursor-not-allowed disabled:border-border disabled:bg-surface-muted disabled:text-secondary`)
  - `AdjustLineRow.tsx` read-only `On hand` and neutral `Delta` display boxes (`bg-surface-subtle` -> `bg-surface-muted`)
- **Card-internal headers, summary strips, rows, hovers, and TopBar search -> `bg-surface-subtle` (`#f8fafc`) instead of `bg-background` (`#f1f5f9`):**
  - `TableRow` (`table.tsx`), sticky right cell hover (`DataTable.tsx`), `PurchaseOrderLinesTable.tsx` (header + row hover)
  - `DashboardKpiRow.tsx` (card hover `hover:bg-background` -> `hover:bg-surface-subtle` so hovered KPI cards never melt into `#f1f5f9` canvas)
  - `DashboardWidget.tsx` (card header), `DashboardTables.tsx` (recent activity row hover)
  - `ProfilePage.tsx`, `ProductInfo.tsx`, `ProductFormPage.tsx`, `PurchaseOrderDetailPage.tsx`, `PurchaseOrderFormPage.tsx`, `PurchaseOrderReceiptsSection.tsx`, `AdjustStockPage.tsx`, `IssueStockPage.tsx`, `AdjustLineRow.tsx`, `IssueLineRow.tsx`, `StockDocumentDetailPage.tsx`, `SupplierDialog.tsx`, `UserDialog.tsx`
  - `TopBar.tsx`: global search input `bg-background` -> `bg-surface-subtle`, `<kbd>` shortcut chip `bg-surface-subtle` -> `bg-surface`, account avatar initials chip `bg-surface-subtle` -> `bg-surface-muted`
- **Progress tracks, chart hover cursor, inactive pipeline steps -> `bg-surface-muted` (`#e2e8f0`):**
  - `InventoryValueByCategoryChart.tsx`, `ProductsListPage.tsx`, `PurchaseOrderLinesTable.tsx`, `ReceiveLineCard.tsx`, `PurchaseOrderPipeline.tsx`, `StockMovementChart.tsx` (`var(--color-surface-muted)` with `opacity: 0.45`)
- **EmptyState (`QueryState.tsx`):**
  - `bg-surface-subtle/60` -> `bg-surface-subtle` (`#f8fafc`, clean lifted contrast on `#f1f5f9` canvas and white cards)

### 3. Documentation Sync

- **`docs/DESIGN.md`:**
  - Update the Section 6 palette/contrast table for `--color-background` (`#F1F5F9`, `16.30:1` AAA), `--color-surface-subtle` (`#F8FAFC`, `6.14:1` AA with muted text), `--color-surface-muted` / `--color-surface-hover` (`#E2E8F0`, `5.21:1` AA with muted text), and `--color-po-draft-bg` (`#E2E8F0`, `8.40:1` AAA).
  - Document the surface hierarchy (canvas `#F1F5F9`, cards `#FFFFFF` with `#E2E8F0` borders, table headers `#F8FAFC`, muted controls/skeletons/hover `#E2E8F0`).
  - Update Section 13's canvas color note from `#F8FAFC` to `#F1F5F9`.
- **`docs/UI-GUIDELINES.md`:**
  - Update Section 1 item #8 (`Avoid excessive bordered containers`) to reflect `#F1F5F9` canvas vs `#FFFFFF` cards with `#E2E8F0` borders and `#F8FAFC` table headers.

### 4. Standalone Git Commit

- Stage and commit ONLY the files changed for this task (plus this prompt file if desired, keeping pre-existing untracked files untouched) in a single clean commit so it can be reverted with one `git revert`.

## Business Rules & Security Requirements

- UI styling/tokens and docs only; no backend API, database schema, business rule, or permission changes.
- Both `admin` and `storekeeper` roles continue to see their exact permitted views and actions.

## Acceptance Criteria

- Page canvas (`--color-background`) is `#f1f5f9` across `AppLayout`, `AuthLayout`, and route loading screens.
- Cards remain `#ffffff` with `#e2e8f0` borders and do not blend into the canvas on default or hover states.
- All table headers (`DataTable`, `DashboardTables`, `PurchaseOrderLinesTable`, `PurchaseOrderReceiveForm`) render at `#f8fafc`.
- Hover states (`--color-surface-hover`), skeletons (`--color-surface-muted`), segmented controls (`bg-surface-muted`), disabled fields (`disabled:bg-surface-muted`), and draft badges (`--color-po-draft-bg`) use `#e2e8f0` and do not blend into `#f1f5f9` when placed directly on the canvas.
- Zero one-off hex or raw Tailwind gray/slate utility classes introduced; all updates flow through semantic tokens in `frontend/src/index.css`.
- `docs/DESIGN.md` and `docs/UI-GUIDELINES.md` match the updated tokens and contrast ratios.
- Token regression test, frontend typecheck, lint, test suite, build, and backend `manage.py check` all pass.
- Committed as a single isolated git commit with pre-existing untracked files untouched.

## Checks to Run

- Frontend (in `frontend/`): `npm run typecheck`, `npm run lint`, `npm test -- --run`, `npm run build`
- Backend (from repo root): `.\.venv\Scripts\python.exe backend\manage.py check`
- Git verification: `git status --short` and `git show --stat HEAD`

## Manual Test Steps After Implementation

1. Start backend (`.\.venv\Scripts\python.exe backend\manage.py runserver`) and frontend (`npm run dev` in `frontend/`); watch both terminals for errors.
2. Log in as **Admin** and verify across desktop (`1280px` / `1920px`) and mobile (`390px`):
   - **Dashboard (`/dashboard`):** Confirm `#f1f5f9` page canvas behind crisp white (`#ffffff`) KPI cards and widgets with `#e2e8f0` borders; hover a KPI card and confirm it stays lighter than the canvas (`#f8fafc`); confirm `Needs reorder` and `Open purchase orders` table headers are `#f8fafc`; confirm the `7 / 30 / 90 days` segmented control track is `#e2e8f0` with a white active pill; hover `Add product` / `Stock actions` buttons directly on the canvas and confirm visible `#e2e8f0` hover state.
   - **Product detail (`/products/:id` on a serialized product -> `Serials` tab):** Confirm the `All / In Stock / Out` segmented control sitting directly on the `#f1f5f9` canvas is clearly distinct (`#e2e8f0` track, `#ffffff` active pill).
   - **Purchase orders (`/purchase-orders` & a `DRAFT` PO detail `/purchase-orders/:id`):** Confirm status segmented control, `#f8fafc` table headers, and `Draft` badge in `PageHeader` are all clearly visible against `#f1f5f9`.
   - **Stock forms & disabled fields (`/stock/adjust`, `/profile` while submitting, `/products` filter loading):** Confirm disabled inputs and read-only `On hand` / `Delta` boxes show `#e2e8f0` fills and loading skeletons pulse in `#e2e8f0` without blending into `#f1f5f9`.
   - **Stock history (`/stock/history`) & Reports (`/reports`):** Confirm `Immutable ledger` chip, `Issue stock` outline button hover, report tab segmented control, and `#f8fafc` table headers read cleanly.
3. Log out and log in as **Storekeeper**; open `/dashboard`, `/products`, and `/purchase-orders` to confirm the same surface hierarchy and role boundaries remain intact.
