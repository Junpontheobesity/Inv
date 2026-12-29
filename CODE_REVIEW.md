# Inv — Phase 1 Code Review (`main` @ `65e476f`)

Read-only review synthesized and verified against repository code, tests, configs, and baseline checks on `main` (`65e476f`, same commit as `refactor/quality`). Locked rules from `AGENTS.md`, `docs/DESIGN.md`, and `docs/ARCHITECTURE.md` were respected (Oracle-only, no Docker, `Supplier` stays in `apps/purchasing`, refresh token in `localStorage` is intentional for v1, no product/user audit history, stable schema/routes/response shapes).

No tracked files were modified during this review.

---

## Baseline Checks

| Area | Command | Result | Details |
| --- | --- | --- | --- |
| Backend check | `.\.venv\Scripts\python.exe backend\manage.py check` | **PASS** (exit `0`) | `System check identified no issues (0 silenced).` |
| Backend migrations | `.\.venv\Scripts\python.exe backend\manage.py makemigrations --check --dry-run` | **PASS** (exit `0`) | `No changes detected` |
| Backend stock verify | `.\.venv\Scripts\python.exe backend\manage.py verify_stock` | **PASS** (exit `0`) | `Stock verification complete: no mismatches found.` |
| Backend tests | `Set-Location backend; ..\.venv\Scripts\python.exe manage.py test` | **PASS** (exit `0`) | `Ran 268 tests in 125.952s — OK` against Oracle test DB. (Note: running from repo root found `0` tests.) |
| Backend lint (ruff) | `Set-Location backend; ..\.venv\Scripts\python.exe -m ruff check .` | **FAIL** (exit `1`) | `ruff 0.17.7` reported `114` findings (`64` auto-fixable): `43 RUF012`, `31 SIM117`, `24 I001`, `12 UP017`, `1 BLE001`, `1 SIM102`, `1 F541`, `1 FURB157`. |
| Frontend typecheck | `Set-Location frontend; npm run typecheck` | **PASS** (exit `0`) | `tsc -b` passed cleanly. |
| Frontend lint | `Set-Location frontend; npm run lint` | **PASS** (exit `0`) | `oxlint .` — `0 warnings and 0 errors` on 219 files (116 rules). |
| Frontend tests | `Set-Location frontend; npm test -- --run` | **PASS** (exit `0`) | `Test Files 81 passed (81)`, `Tests 515 passed (515)` in `50.91s`. |
| Frontend build | `Set-Location frontend; npm run build` | **PASS** (exit `0`) | Built in `856ms` (chunk-size warning: `index-*.js` is `589.81 kB` / `187.70 kB` gzip). |

---

## Severity Summary

- **High:** 3 (`H1`–`H3`)
- **Medium:** 15 (`M1`–`M15`)
- **Low:** 13 (`L1`–`L13`)
- **Total:** 31 verified findings (deduplicated across backend, architecture, and frontend reviews)

---

## Phase 2 Decisions & Deferrals

Confirmed scope for branch `refactor/phase-2-code-quality`:

- **Deferred (to UI redesign):**
  - `M11` (lift per-row dialogs/mutations in `UserRowActions.tsx` & `ProductsListPage.tsx`)
  - `M14` — ARIA tab semantics portion only (page-reset fix is active; no `?tab=` URL param)
  - `M7` — `<label>` ARIA tweak note in `CatalogImageField.tsx:133` only (blob hook extraction is active)
  - `L9`, `L10`, `L11` (ARIA/focus polish)
  - `L13` visible UI sub-items (`reason_code` formatting in `StockHistoryPage.tsx:235` & `StockDocumentDetailPage.tsx:176`, `RecentActivityTimeline` dual `<Link>` in `DashboardTables.tsx:263-277`, `routeGuards.tsx` loading fallback)
  - Dead Code: `SharkLogoMark`, `StatCard`, and low-priority shadcn primitive exports (`CommandGroup`, `DialogTrigger`/`DialogClose`, `SelectGroup`, `TableFooter`) — left as-is
- **Confirmed implementation decisions:**
  - `M2`: Fix Unicode `isdigit()` 500 (`isascii() and isdigit() and int > 0`) + document `doc_type` in OpenAPI; keep returning `200 []` on invalid `po`/`doc_type`.
  - `M14`: Reset `page` on tab switch only (no `?tab=` URL param; ARIA deferred).
  - `L13`: Apply only behavior-preserving parts (`errorMapper.ts:94-100`, unused `NeedsReorderTable` `role` prop, `PurchaseOrdersListPage.tsx:250-255` `{ replace: true }`).

---

## High Findings

### H1 — Sending `image: null` triggers unhandled `AttributeError` (HTTP 500)
- **Files:** `backend/core/mixins.py:27,44-45`, `backend/core/images.py:37-44`
- **Severity:** High
- **Category:** Backend / Validation / Error Handling
- **Why it matters:** `CatalogImageSerializerMixin.image` declares `allow_null=True`, so DRF passes `None` into `validate_image(value)`, which unconditionally calls `validate_catalog_image(None)` → `None.read(...)`. Affects `CategorySerializer`, `ProductSerializer`, and `SupplierSerializer`. Verified live (`AttributeError: 'NoneType' object has no attribute 'read'`).
- **Smallest behavior-preserving fix:** In `CatalogImageSerializerMixin.validate_image`, return `None` when `value is None` (existing `create`/`update` already ignore `None` unless `clear_image=True`).

### H2 — Case-different duplicate SKU bypasses `UniqueValidator` and triggers Oracle `ORA-00001` (HTTP 500)
- **Files:** `backend/apps/catalog/serializers.py:97-98`, `backend/apps/catalog/models.py:50-53,79-82`
- **Severity:** High
- **Category:** Backend / Validation / Oracle
- **Why it matters:** DRF runs field-level `run_validation` (including `UniqueValidator` against case-sensitive Oracle) *before* `validate_sku` calls `.strip().upper()`. Submitting `"abc-1"` when `"ABC-1"` exists passes validation, then `Product.save()` uppercases it and violates `catalog_product_sku_unique` → unhandled HTTP 500 instead of HTTP 400. (Whitespace-only differences are already safe because `CharField.trim_whitespace=True` runs before validators.)
- **Smallest behavior-preserving fix:** Normalize `sku` (strip + uppercase when `isinstance(..., str)`) in `ProductSerializer.to_internal_value` before calling `super()`, or perform a case-insensitive uniqueness check returning the existing 400 validation error shape.

### H3 — TanStack Query cache is not cleared on logout or forced logout
- **Files:** `frontend/src/features/auth/context.tsx:69-75,110-120`
- **Severity:** High
- **Category:** Frontend / Security & Data Isolation
- **Why it matters:** Neither `handleForcedLogout` nor `logout` calls `queryClient.clear()`. If another user logs in within the same tab (e.g., admin → storekeeper), cached remote data (users, POs, dashboard, reports) remains in memory until `staleTime`/`gcTime` expires.
- **Smallest behavior-preserving fix:** Call `queryClient.clear()` (via `useQueryClient()` or `@/lib/queryClient`) in both `handleForcedLogout` and `logout`'s `finally` block.

---

## Medium Findings

### M1 — Unhandled 500 responses return `getattr(exc, "detail", {})`, risking internal detail leakage
- **Files:** `backend/core/exceptions.py:199-210`
- **Severity:** Medium
- **Category:** Backend / Security & Error Handling
- **Why it matters:** Verified live: a non-DRF exception carrying a `.detail` attribute produces `500 {'code': 'unexpected_error', 'message': 'An unexpected error occurred.', 'details': {'secret': 'internal'}}`, violating `docs/ARCHITECTURE.md` ("Unexpected errors must not return exception details to clients").
- **Smallest behavior-preserving fix:** Set `response_detail = {}` whenever `status_code >= 500` (or `code == "unexpected_error"`).

### M2 — `StockDocumentListView` `po_id.isdigit()` crashes on Unicode digits (HTTP 500), silently ignores invalid filters, and omits `doc_type` from OpenAPI
- **Status:** Active (**Phase 2 decision:** fix Unicode `isdigit()` 500 via `isascii() and isdigit() and int > 0` + document `doc_type` in OpenAPI; keep returning `200 []` on invalid `po`/`doc_type`).
- **Files:** `backend/apps/inventory/views.py:175-185,207-218`, `backend/apps/inventory/serializers.py:114-134`
- **Severity:** Medium
- **Category:** Backend / Validation / API Contract
- **Why it matters:** Verified live that `"\u00b2".isdigit()` is `True` and `int("\u00b2")` raises `ValueError` (HTTP 500). Invalid `po`/`doc_type` return `200 []` instead of `400 validation_error`, bypassing `StockDocumentFilterSerializer` (which validates `product`, `type`, `date_from`, `date_to`). `doc_type` is actively sent by `backend/apps/inventory/tests/test_api.py:246` and `frontend/src/features/stock/api.ts:49`, yet is omitted from `@extend_schema`.
- **Smallest behavior-preserving fix:** Keep supporting both `po` and `doc_type`; validate `po` (ASCII positive int) and `doc_type` in `StockDocumentFilterSerializer` (after confirming no caller relies on `200 []` for malformed values) and document `doc_type` in `@extend_schema`. At minimum, guard `po_id.isascii() and po_id.isdigit() and int(po_id) > 0` to eliminate the 500.

### M3 — Transactional `select_for_update()` queries load image BLOBs
- **Files:** `backend/apps/inventory/services.py:194-200`, `backend/apps/purchasing/services.py:32-35,60-65,110-114,161-166`
- **Severity:** Medium
- **Category:** Backend / Performance / Oracle
- **Why it matters:** `_lock_products` (every receipt, issue, and adjustment), `create_po` (supplier + line products), and `update_po` (`select_related("supplier")` + line products) do not call `.defer("image")` or `.defer("supplier__image")`, pulling up to 5 MB `BinaryField` BLOBs into memory while holding Oracle row locks even though none of these workflows use images.
- **Smallest behavior-preserving fix:** Add `.defer("image")` on `Product`/`Supplier` lock queries and `.defer("supplier__image")` on the `PurchaseOrder` lock query in `update_po`.

### M4 — `update_po` does not lock or re-verify `is_active=True` on a newly assigned `supplier` inside the transaction
- **Files:** `backend/apps/purchasing/services.py:110-144`
- **Severity:** Medium
- **Category:** Backend / Concurrency & Data Integrity
- **Why it matters:** Unlike `create_po` (`services.py:32-38`), `update_po` relies only on the serializer's pre-transaction queryset check. A concurrent `delete_supplier` or deactivation can race with `update_po`, raising an unhandled `IntegrityError` (`ORA-02291`) or assigning an inactive supplier to a `DRAFT` PO.
- **Smallest behavior-preserving fix:** When `"supplier"` is in `validated_data`, lock `Supplier.objects.select_for_update().defer("image").filter(id=supplier_id, is_active=True)` before saving `locked_po` (locking `Supplier` before `PurchaseOrder`/`Product` to match `create_po` and `delete_supplier` lock ordering).

### M5 — `__date__gte` / `__date__lte` wraps `created_at` in `TRUNC(...)` on Oracle, defeating indexes
- **Files:** `backend/apps/inventory/views.py:225-232,317-324`
- **Severity:** Medium
- **Category:** Backend / Performance / Oracle
- **Why it matters:** Django translates `created_at__date` into a non-sargable `TRUNC(...)` expression on Oracle, defeating `inv_doc_created_idx` and `inv_txn_created`. `apps/reports/services.py` already uses timezone-aware half-open `[start, end)` bounds.
- **Smallest behavior-preserving fix:** Extract and reuse a shared date-bounds helper converting `date_from`/`date_to` in `settings.BUSINESS_TIME_ZONE` to `created_at__gte=start` and `created_at__lt=end`.

### M6 — `get_dashboard_movement` loads all `StockTransaction` rows (up to 90 days) into Python memory
- **Files:** `backend/apps/reports/services.py:226-233`
- **Severity:** Medium
- **Category:** Backend / Performance / Oracle
- **Why it matters:** Fetches every raw transaction row (`created_at`, `doc__doc_type`, `quantity_change`) instead of aggregating in Oracle, so memory and transfer scale with transaction volume rather than bucket count (≤ 90 days / ~13 weeks).
- **Smallest behavior-preserving fix:** Aggregate in SQL (`TruncDate`/`TruncWeek` with `tzinfo=business_timezone` and `Sum(Abs("quantity_change"))`) after confirming Oracle timezone table support, or keep an equivalent fallback.

### M7 — Duplicated authenticated blob-image fetching bypasses TanStack Query cache and lacks `AbortController`
- **Status:** Active for blob hook extraction; **`<label>` ARIA tweak (`CatalogImageField.tsx:133`) Deferred (to UI redesign)**.
- **Files:** `frontend/src/components/shared/CatalogImage.tsx:3,38-59`, `frontend/src/components/shared/CatalogImageField.tsx:3,44-66,133`
- **Severity:** Medium
- **Category:** Frontend / Architecture & Reuse
- **Why it matters:** Shared UI components call `apiClient.get<Blob>` directly in `useEffect`, duplicating object-URL lifecycle logic without caching or `AbortController` cancellation, so repeated thumbnails re-fetch independently. `CatalogImageField.tsx:133` also renders a `<label>` without `htmlFor`.
- **Smallest behavior-preserving fix:** Extract one shared catalog-image blob hook (with `AbortController` cleanup and preserving loading/placeholder/error/revocation behavior) and reuse it in both components; associate the `<label>` in `CatalogImageField`.

### M8 — `PurchaseOrderReceiveForm` bypasses `products/hooks` and imports `productKeys` indirectly
- **Files:** `frontend/src/features/purchase-orders/components/PurchaseOrderReceiveForm.tsx:10-11,57-62`
- **Severity:** Medium
- **Category:** Frontend / Architecture / Layer Boundary
- **Why it matters:** Feature component imports `getProduct` directly from `@/features/products/api` and embeds `useQueries` inline, importing `productKeys` from `products/hooks` instead of `@/lib/queryKeys`.
- **Smallest behavior-preserving fix:** Add a `useProductsByIds(productIds)` hook in `frontend/src/features/products/hooks.ts` (using `productKeys` from `@/lib/queryKeys`) and call it from `PurchaseOrderReceiveForm`.

### M9 — `FilterBar` triggers a spurious URL `replace` 300ms after mount
- **Files:** `frontend/src/components/shared/FilterBar.tsx:55-79`
- **Severity:** Medium
- **Category:** Frontend / State & Navigation
- **Why it matters:** The debounce `useEffect` runs unconditionally on mount and after `urlSearch` sync, calling `setSearchParams` with a new `URLSearchParams` copy even when `search.trim() === (next.get(searchKey) ?? '')` and `searchEdited.current` is `false`.
- **Smallest behavior-preserving fix:** Bail out (or return `current` unchanged) when `value === previousValue && !searchEdited.current`.

### M10 — `PurchaseOrderReceiveForm` locks out submit on background refetch
- **Files:** `frontend/src/features/purchase-orders/components/PurchaseOrderReceiveForm.tsx:69-74,130,192-197,303`
- **Severity:** Medium
- **Category:** Frontend / UX & TanStack Query
- **Why it matters:** `metadataLoading` checks `query.isFetching` instead of `query.isPending`, so any background refetch displays `<LoadingState>` and flips `metadataReady` to `false`, disabling submit while the user is editing quantities or serials.
- **Smallest behavior-preserving fix:** Use `query.isPending` for initial metadata readiness/loading state (only blocking when `query.data === undefined`).

### M11 — Table rows mount per-row dialogs and mutation hooks — **Deferred (to UI redesign)**
- **Files:** `frontend/src/features/users/components/UserRowActions.tsx:68-78`, `frontend/src/features/products/pages/ProductsListPage.tsx:58-118`
- **Severity:** Medium
- **Category:** Frontend / Performance & Consistency
- **Why it matters:** Each row mounts its own mutation hook and dialog roots (`UserRowActions` mounts `UserDialog` + `ConfirmDialog` + `useUpdateUser` per row; `ProductsListPage` mounts `ConfirmDialog` + `useUpdateProduct` per row), adding unnecessary hook/DOM overhead and diverging from `CategoriesPage`/`SuppliersPage`.
- **Smallest behavior-preserving fix:** Lift edit/confirm dialog state and mutation hook up to `UsersPage` and `ProductsListPage`, passing callbacks into row actions.

### M12 — Non-numeric URL params (`category`, `supplier`) forwarded as `NaN` to API
- **Files:** `frontend/src/features/products/pages/ProductsListPage.tsx:127`, `frontend/src/features/purchase-orders/pages/PurchaseOrdersListPage.tsx:39`
- **Severity:** Medium
- **Category:** Frontend / URL State & Validation
- **Why it matters:** `?category=abc` or `?supplier=abc` passes `NaN` to the API. `ReportsPage.tsx:35-38` and `StockHistoryPage.tsx:43-45` already guard numeric ID params with `/^\d+$/`.
- **Smallest behavior-preserving fix:** Guard both with `value && /^\d+$/.test(value) ? Number(value) : undefined`.

### M13 — Un-debounced `useProductSearch` fires an API request on every keystroke
- **Files:** `frontend/src/features/purchase-orders/pages/PurchaseOrderFormPage.tsx:41`, `frontend/src/features/stock/pages/AdjustStockPage.tsx:48`, `frontend/src/features/stock/pages/IssueStockPage.tsx:41`, `frontend/src/features/stock/pages/StockHistoryPage.tsx:75`
- **Severity:** Medium
- **Category:** Frontend / Performance / Network
- **Why it matters:** Every character typed in `ProductPicker` sends a new `/products/?search=` request and caches each intermediate prefix in React Query (`FilterBar.tsx` already debounces search at 300ms).
- **Smallest behavior-preserving fix:** Debounce the search string inside `useProductSearch` (or via a small `useDebouncedValue` hook, e.g., 250–300ms).

### M14 — `StockHistoryPage` keeps stale `?page=` across tab switches and lacks ARIA tab semantics
- **Status:** Page-reset fix active (**Phase 2 decision:** reset `page` on tab switch only; no `?tab=` URL param); **ARIA tab semantics Deferred (to UI redesign)**.
- **Files:** `frontend/src/features/stock/pages/StockHistoryPage.tsx:36,365-390`
- **Severity:** Medium
- **Category:** Frontend / State & Accessibility
- **Why it matters:** Switching `Ledger` ↔ `Documents` keeps the current `?page=` (e.g., page 3 of Ledger queries page 3 of Documents and can render empty). Tab state is local `useState` (lost on refresh), and the raw `<button>` controls lack `role="tablist"`/`role="tab"`/`aria-selected`/`role="tabpanel"` and arrow-key navigation.
- **Smallest behavior-preserving fix:** Store `tab` in URL search params, delete `page` when switching tabs, and add proper ARIA tab roles/panels + Left/Right keyboard support.

### M15 — `update_po` duplicates PO-line product locking/creation and omits `create_po`'s quantity/cost guards
- **Files:** `backend/apps/purchasing/services.py:41-67,77-86,146-177`
- **Severity:** Medium
- **Category:** Backend / Duplication & Defense in Depth
- **Why it matters:** Both `create_po` and `update_po` duplicate PO-line product-ID validation, sorted `select_for_update` lookup, and `PurchaseOrderItem.objects.create` loops, and `update_po` omits the `quantity_ordered <= 0` and `unit_cost < 0` service guards present in `create_po` (`services.py:47-54`).
- **Smallest behavior-preserving fix:** Extract `_lock_po_line_products()` (including the `quantity_ordered`/`unit_cost` guards) and `_create_po_items()` helpers and reuse them in both `create_po` and `update_po`.

---

## Low Findings

### L1 — `updated_at` (`auto_now=True`) omitted from `update_fields` on password change and admin user update
- **Files:** `backend/apps/accounts/serializers.py:40`, `backend/apps/accounts/services.py:56`
- **Severity:** Low
- **Category:** Backend / Data Consistency
- **Why it matters:** `updated_at` stays stale in Oracle after password change or admin user update.
- **Smallest behavior-preserving fix:** Include `"updated_at"` in `update_fields` in both `save()` calls.

### L2 — `_canonical_serials` preserves caller serial order
- **Files:** `backend/apps/inventory/services.py:207-215`
- **Severity:** Low
- **Category:** Backend / Idempotency
- **Why it matters:** Retrying an idempotent receipt/issue/adjustment with the same `request_key` and identical serial set in a different order changes `payload_hash` and raises a spurious `409 idempotency_conflict`.
- **Smallest behavior-preserving fix:** Return `sorted(...)` from `_canonical_serials`.

### L3 — `ProductSerialListView` performs unnecessary `select_related("in_txn", "out_txn")`
- **Files:** `backend/apps/inventory/views.py:68-71`
- **Severity:** Low
- **Category:** Backend / Performance
- **Why it matters:** `ProductSerialSerializer` outputs only integer PKs (`in_txn`, `out_txn`), so joining `stock_transactions` twice adds unnecessary JOIN work per request.
- **Smallest behavior-preserving fix:** Remove `.select_related("in_txn", "out_txn")`.

### L4 — Uploaded `image_name` stored raw without path stripping or length guard
- **Files:** `backend/core/images.py:39,76-80`
- **Severity:** Low
- **Category:** Backend / Validation / Oracle
- **Why it matters:** Directory components (e.g., `C:\fakepath\...`) are stored/returned verbatim, and filenames > 255 chars exceed Oracle `VARCHAR2(255)` (triggering `DataError` → 500 instead of 400).
- **Smallest behavior-preserving fix:** Strip directory components (e.g., `PureWindowsPath(name).name` / `os.path.basename`) and reject or truncate names > 255 chars.

### L5 — `/api/schema/` and `/api/docs/` inherit `AllowAny` in production
- **Files:** `backend/config/urls.py:16-25`, `backend/config/settings/base.py:116-123`, `backend/config/settings/prod.py`
- **Severity:** Low
- **Category:** Backend / Security
- **Why it matters:** Verified in `.venv`: `drf-spectacular` defaults to `SERVE_PERMISSIONS = [AllowAny]` and `SERVE_PUBLIC = True`, exposing the full API schema publicly in production.
- **Smallest behavior-preserving fix:** Override `SERVE_PERMISSIONS` in `config/settings/prod.py` (e.g., `["core.permissions.IsActiveUser"]` or `IsAdmin`) while keeping dev open.

### L6 — `mark_ordered` and `cancel` omit service-level `actor` role checks
- **Files:** `backend/apps/purchasing/services.py:185-213`
- **Severity:** Low
- **Category:** Backend / Defense in Depth
- **Why it matters:** HTTP routes are already protected by `PurchaseOrderViewSet.get_permissions()` (`IsAdmin`), so no auth bypass exists today, but direct service calls lack parity with `create_po`, `update_po`, and `inventory/services.py`.
- **Smallest behavior-preserving fix:** Optional — accept and check `actor.role == User.Role.ADMIN` only if aligning service contracts is desired.

### L7 — Account serializers perform direct ORM writes instead of delegating to `services.py`
- **Files:** `backend/apps/accounts/serializers.py:37-41,91-93`
- **Severity:** Low
- **Category:** Backend / Architecture / Layer Boundary
- **Why it matters:** `ChangePasswordSerializer.save()` and `CreateUserSerializer.create()` persist directly inside serializers, whereas `UserViewSet.perform_update` delegates to `apps/accounts/services.py:update_user`.
- **Smallest behavior-preserving fix:** Extract `create_user` and `change_password` helpers into `backend/apps/accounts/services.py` and delegate from view/serializer.

### L8 — Duplicated single-value query-parameter validation helper across apps
- **Files:** `backend/apps/inventory/views.py:57-63`, `backend/apps/reports/views.py:37-46`
- **Severity:** Low
- **Category:** Backend / Duplication
- **Why it matters:** Both apps repeat the same `getlist` > 1 check → `ValidationError` → DRF serializer validation pattern.
- **Smallest behavior-preserving fix:** Extract `_validated_single_query_param` into a small helper in `core/` and reuse in both views.

### L9 — Existing `tablist`s lack full ARIA keyboard and panel wiring — **Deferred (to UI redesign)**
- **Files:** `frontend/src/features/reports/pages/ReportsPage.tsx:353-402`, `frontend/src/features/products/pages/ProductDetailPage.tsx:191-225`
- **Severity:** Low
- **Category:** Frontend / Accessibility
- **Why it matters:** Missing `id`/`aria-controls`/`aria-labelledby`, roving `tabIndex`, and `ArrowLeft`/`ArrowRight`/`Home`/`End` handlers; `ProductDetailPage` also lacks a `role="tabpanel"` wrapper.
- **Smallest behavior-preserving fix:** Add roving `tabIndex`, arrow/Home/End keydown handling, and `id`/`aria-controls`/`aria-labelledby` wiring.

### L10 — Form, picker, and table accessibility polish — **Deferred (to UI redesign)**
- **Files:**
  - `frontend/src/components/shared/ProductPicker.tsx:45,87` — hardcoded `id="product-picker-listbox"`, and default `ariaLabel="Select product"` overrides external `<label htmlFor>` associations.
  - `frontend/src/components/shared/FilterBar.tsx:101-130` — hardcoded `filter-search` / `filter-${filter.key}` IDs and redundant `aria-label` overriding `<Label htmlFor>`.
  - `frontend/src/components/shared/SerialInput.tsx:60-61` — sets `aria-invalid` immediately before input; `aria-describedby` drops count description when `error` is shown.
  - `frontend/src/features/purchase-orders/components/ReceiveLineCard.tsx:115-119,136-140` & `ReceiveLineRow.tsx:99-103,121-125` — live over-receive `<p role="alert">` is not referenced by `aria-describedby` when `quantityError` is absent; `aria-label` overrides visible `<label htmlFor>`.
  - `frontend/src/components/shared/DataTable.tsx:135` — hardcoded `aria-label="Data results"`.
- **Severity:** Low
- **Category:** Frontend / Accessibility
- **Why it matters:** Multiple instances or external labels can collide or be overridden in screen readers, and live validation messages lose programmatic association.
- **Smallest behavior-preserving fix:** Use `useId()` for generated IDs, omit redundant `aria-label` when `<label htmlFor>` is present, join `aria-describedby` IDs, and add an optional `ariaLabel` prop to `DataTable`.

### L11 — `Sidebar` focus-return and ARIA minor bugs — **Deferred (to UI redesign)**
- **Files:** `frontend/src/layouts/Sidebar.tsx:163,185,328,343`
- **Severity:** Low
- **Category:** Frontend / Accessibility
- **Why it matters:** Drawer cleanup runs `menuButton?.focus()` unconditionally when `drawerOpen` flips false (including desktop resize or unmount during logout); backdrop `div` sets `aria-label="Close navigation overlay"` alongside `aria-hidden="true"` (dead ARIA); `<img src="/inv-icon.svg" alt="Inv">` sits next to visible `"Inv"` text (announces "Inv Inv").
- **Smallest behavior-preserving fix:** Guard focus restoration so it only runs on explicit mobile drawer close while mounted, drop `aria-label` from the `aria-hidden` backdrop, and use `alt=""` when adjacent text renders `"Inv"`.

### L12 — `PurchaseOrderReceivePage` omits idempotency conflict key reset
- **Files:** `frontend/src/features/purchase-orders/pages/PurchaseOrderReceivePage.tsx:114-125`
- **Severity:** Low
- **Category:** Frontend / Error Handling Consistency
- **Why it matters:** Unlike `PurchaseOrderReceiveDrawer.tsx:96-103`, it does not track `isIdempotencyConflict` to match the drawer's recovery behavior.
- **Smallest behavior-preserving fix:** Mirror `PurchaseOrderReceiveDrawer`'s `isIdempotencyConflict` handling (or share a tiny submit helper).

### L13 — Minor leftovers and inconsistencies
- **Status:** Partial — **Active (behavior-preserving only):** `errorMapper.ts:94-100`, unused `NeedsReorderTable` `role` prop, `PurchaseOrdersListPage.tsx:250-255` `{ replace: true }`. **Deferred (to UI redesign):** `reason_code` formatting in `StockHistoryPage.tsx:235` & `StockDocumentDetailPage.tsx:176`, `RecentActivityTimeline` dual `<Link>` in `DashboardTables.tsx:263-277`, `routeGuards.tsx` loading fallback.
- **Files:**
  - `frontend/src/features/stock/errorMapper.ts:94-100` — duplicate identical branch (`if (!hasMappedDetail && !hasUnmappedDetail)` followed by `if (!hasMappedDetail)`).
  - `frontend/src/features/stock/pages/StockHistoryPage.tsx:235` & `frontend/src/features/stock/pages/StockDocumentDetailPage.tsx:176` — render raw `reason_code` instead of existing `formatReasonCode` from `@/lib/formatters:83`.
  - `frontend/src/features/dashboard/components/DashboardTables.tsx:43-47,263-277` — `NeedsReorderTable` accepts unused `role` prop; `RecentActivityTimeline` renders two separate `<Link>`s to `/stock/documents/${id}` per row.
  - `frontend/src/features/purchase-orders/pages/PurchaseOrdersListPage.tsx:250-255` — pagination `setSearchParams` omits `{ replace: true }` (unlike other list pages).
  - `frontend/src/app/routeGuards.tsx:29,45,57` — `AdminRoute`/`GuestRoute`/`RootRedirect` return `null` during `isInitializing` while `ProtectedRoute` renders `"Restoring session..."`.
- **Severity:** Low
- **Category:** Frontend / Cleanup & Consistency
- **Why it matters:** Small readability/UX inconsistencies with zero risk to fix.
- **Smallest behavior-preserving fix:** Remove the redundant `if` branch, format `reason_code` with `formatReasonCode`, remove unused `role` prop / consolidate row link, pass `{ replace: true }`, and align initializing fallback if desired.

---

## Dead Code

All items verified by repo-wide `git grep` across source, tests, configs, scripts, CSS, and HTML:

- `backend/apps/catalog/image_validation.py:1-15` — pure re-export shim for `core.images`; zero production callers (only imported by `backend/apps/catalog/tests/test_image_validation.py:5`).
- `backend/apps/reports/services.py:90-94` (`get_stock_on_hand`) and `134-138` (`get_low_stock`) — zero callers anywhere in the repo (including tests); views use `*_queryset` + `serialize_*_row`.
- `backend/apps/purchasing/views.py:252-254` — redundant `lines = validated_data.pop("lines", None); if lines is not None: validated_data["lines"] = lines` (`PurchaseOrderUpdateSerializer.lines` has no `allow_null=True`, so `lines` is never `None`).
- `frontend/src/components/shared/SharkLogoMark.tsx:1-17` (and `SharkLogoMark.test.tsx`) — **Deferred (to UI redesign)** — zero production callers outside its own test. *(Caveat: `prompts/rename-app-to-inv.md:45,57` intentionally kept this internal symbol during the rebrand and `docs/DESIGN.md:513` references it as a legacy symbol; remove only if cleaning up legacy symbols and update `docs/DESIGN.md`.)*
- `frontend/src/components/shared/StatCard.tsx:1-147` (and `StatCard.test.tsx`) — **Deferred (to UI redesign)** — zero production callers outside its own test (superseded by dashboard KPI row; also still mentioned in `docs/DESIGN.md:513` and `docs/UI-GUIDELINES.md:103`).
- `frontend/src/features/auth/api.ts:1,10` — `toApiError` is imported only to be re-exported alongside `apiClient`, and zero files import `apiClient` or `toApiError` from `features/auth/api`.
- Unused production exports (no production callers found):
  - `getNavigationContext` (`frontend/src/layouts/navigationConfig.ts:192`) — called only by `navigationConfig.test.ts`.
  - `useCategory` / `getCategory` (`frontend/src/features/categories/hooks.ts:27`, `api.ts:26`) — zero callers outside `categories/hooks.ts`.
  - `useSupplier` / `getSupplier` (`frontend/src/features/suppliers/hooks.ts:32`, `api.ts:50`) — zero callers outside `suppliers/hooks.ts`.
- Unused CSS tokens/classes in `frontend/src/index.css`:
  - `:13-15` (`--color-glass-surface`, `--color-glass-popover`, `--color-glass-border`)
  - `:43-45` (`--color-auth-dark`, `--color-auth-dark-elevated`, `--color-auth-dark-muted`) — note `LoginPage.test.tsx:64` only asserts `.auth-dark-grid` is absent.
  - `:102,110` (`--duration-layout`, `--ease-layout`)
  - `:141-142,159-160` (`.glass-bar`, `.glass-popover`)
- Informational (low-priority shadcn-style primitive exports, **Deferred (to UI redesign)** / left as-is): `CommandGroup` (`command.tsx:63`), `DialogTrigger`/`DialogClose` (`dialog.tsx:6-7`), `SelectGroup` (`select.tsx:7`), `TableFooter` (`table.tsx:34`).

---

## Duplicates

All items verified directly in code:

- `parsePositivePage()` duplicating `positivePage()` (`frontend/src/lib/utils.ts:8-11`) byte-for-byte in 4 files:
  - `frontend/src/features/categories/pages/CategoriesPage.tsx:16-19`
  - `frontend/src/features/products/components/ProductSerialsTab.tsx:16-19`
  - `frontend/src/features/products/pages/ProductDetailPage.tsx:14-17`
  - `frontend/src/features/suppliers/pages/SuppliersPage.tsx:18-21`
- `detailMessage()` duplicated identically in 4 files:
  - `frontend/src/features/auth/pages/LoginPage.tsx:17`
  - `frontend/src/features/auth/pages/ProfilePage.tsx:19`
  - `frontend/src/features/users/components/UserDialog.tsx:29`
  - `frontend/src/features/users/components/UserRowActions.tsx:9`
- PO-line product locking and item creation duplicated in `backend/apps/purchasing/services.py` (`create_po`: `41-67,77-86` vs `update_po`: `146-177`) — tracked with defense-in-depth mismatch in **M15**.
- Authenticated blob-image fetch + `URL.createObjectURL`/`revokeObjectURL` duplicated in `frontend/src/components/shared/CatalogImage.tsx:38-59` and `CatalogImageField.tsx:44-66` — tracked in **M7**.
- `date_from`/`date_to` filtering duplicated in `backend/apps/inventory/views.py:225-232` and `317-324` — tracked with Oracle `TRUNC` index issue in **M5**.
- `_validated_single_query_param` logic duplicated in `backend/apps/inventory/views.py:57-63` and `backend/apps/reports/views.py:37-46` — tracked in **L8**.
- Minor note (extraction optional): `delete_category` (`backend/apps/catalog/services.py:50-66`) and `delete_supplier` (`backend/apps/purchasing/services.py:216-232`) share the same lock → `.exists()` → `delete()` → `except ProtectedError` pattern.

---

## Unused Dependencies

- **Backend (`backend/requirements/base.txt`, `dev.txt`, `prod.txt`):** **None found.** All 9 runtime packages (`Django`, `djangorestframework`, `djangorestframework-simplejwt`, `django-filter`, `drf-spectacular`, `django-cors-headers`, `oracledb`, `python-dotenv`, `PyYAML`) are actively used (`django_filters` in `catalog/views.py`, `purchasing/views.py`, `config/settings/base.py`; `PyYAML` in `scripts/export_postman.py:5`). Dev tools (`pytest`, `pytest-django`, `mypy`, `ruff`) are configured/standard dev dependencies. *(Note for awareness only: `backend/requirements/prod.txt` contains only `-r base.txt` and pins no WSGI server.)*
- **Frontend (`frontend/package.json`):** **None found.** All 19 runtime dependencies (`@fontsource/ibm-plex-mono`, `@fontsource/ibm-plex-sans`, `@hookform/resolvers`, `@radix-ui/react-dialog`, `@radix-ui/react-popover`, `@radix-ui/react-select`, `@tanstack/react-query`, `axios`, `clsx`, `cmdk`, `lucide-react`, `react`, `react-dom`, `react-hook-form`, `react-router-dom`, `recharts`, `sonner`, `tailwind-merge`, `zod`) were verified imported in `frontend/src/`.

---

## Rejected / Corrected Notes from Reviewer Reports

- **Count correction (`frontend`):** Reported "all 18 runtime dependencies"; `frontend/package.json` actually has **19** runtime dependencies — all 19 verified actively imported.
- **Line-number corrections (`backend`):** H2 `Product.save()` uppercasing is `models.py:79-82` (and `UniqueConstraint` is `50-53`), not `76-78` (which is `indexes`); L5 `SPECTACULAR_SETTINGS` is `config/settings/base.py:116-123`, not `113-119`; L7 `CreateUserSerializer.create()` is `accounts/serializers.py:91-93`; dead-code pop block in `purchasing/views.py` is `252-254`, not `250-253`.
- **Demoted / not escalated as defects (`frontend` #13 submit-button styling boilerplate & shadcn primitive exports):** Raw submit/cancel `<button>` styling + duplicate busy `aria-label` on `<button>` and inner `<span role="status">` is a polish/consistency refactor rather than a defect; shadcn primitive exports (`CommandGroup`, `DialogTrigger`, `DialogClose`, `SelectGroup`, `TableFooter`) are kept as low-priority informational entries only.
- **Verified non-issues (confirmed not flagged):** SimpleJWT `TokenRefreshSerializer` already enforces active user; `stock_value.retail` and `201` on idempotent stock replay match `docs/DESIGN.md` and `backend/apps/inventory/tests/test_api.py:130,152,184`; `doc_type` query param is tested at `test_api.py:246`; Django Oracle `DatabaseOperations.max_in_list_size()` returns `1000` (automatic chunking); no stray `fetch()` or secondary `axios.create()` calls exist in `frontend/src/` outside `frontend/src/lib/apiClient.ts`.
