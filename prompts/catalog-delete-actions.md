# Catalog Delete Actions (Categories & Suppliers)

## Goal

Add admin-only delete actions to the Categories and Suppliers tables with backend protection against deleting referenced records (`409 resource_in_use`), optional deactivation fallback for active referenced suppliers, confirmation dialogs naming the record, last-row pagination step-back, toast feedback, updated OpenAPI/Postman exports, and automated tests.

## Skills and Design Docs Read

- `AGENTS.md`
- `docs/DESIGN.md` (Decisions log, `BR-12`, database schema, error envelope)
- `docs/api/README.md`
- `docs/UI-GUIDELINES.md`

## Existing Code Inspected

- Backend:
  - `backend/core/permissions.py` (`AdminWriteActiveReadMixin`)
  - `backend/core/exceptions.py` (custom `APIException` subclasses & `_resolve_error_metadata`)
  - `backend/apps/catalog/models.py` (`Category`, `Product.category` with `on_delete=models.PROTECT`)
  - `backend/apps/catalog/services.py`, `backend/apps/catalog/views.py` (`CategoryViewSet`, `ProductViewSet`)
  - `backend/apps/purchasing/models.py` (`Supplier` with `is_active`, `PurchaseOrder.supplier` with `on_delete=models.PROTECT`)
  - `backend/apps/purchasing/services.py`, `backend/apps/purchasing/views.py` (`SupplierViewSet`)
  - `backend/apps/catalog/tests/test_api.py`
  - `backend/apps/purchasing/tests/test_api.py`
  - `backend/apps/accounts/tests/test_permission_matrix.py`
- Frontend:
  - `frontend/src/components/shared/ConfirmDialog.tsx`
  - `frontend/src/components/ui/dialog.tsx`
  - `frontend/src/features/categories/{api,hooks,pages/CategoriesPage,api.test,hooks.test,pages/CategoriesPage.test}.ts(x)`
  - `frontend/src/features/suppliers/{api,hooks,components/SupplierDialog,pages/SuppliersPage,api.test,hooks.test,pages/SuppliersPage.test}.ts(x)`
  - `frontend/src/features/products/pages/ProductsListPage.tsx` (row action button tokens)
  - `frontend/src/lib/apiClient.ts` (`ApiError`)

## Decisions and Assumptions

- `Category` has no `is_active` field, so no deactivation option is shown for categories.
- `Supplier` already has `is_active` and `PATCH /api/v1/suppliers/{id}/` with `{ "is_active": false }`. Deactivation keeps the supplier and its PO/stock history intact, displays the supplier as `Inactive`, and prevents new POs from using it.
- "Deactivate instead" appears **only** for an **active, referenced** supplier after a `409 resource_in_use` response.
- Unreferenced categories and suppliers may be hard-deleted by an admin. Referenced records return `409 resource_in_use` with a clear reason and are never cascade-deleted.
- `DELETE /api/v1/products/{id}/` remains disabled (`404`/`405`).
- `ConfirmDialog.tsx` is left untouched so existing callers behave identically. A small `CatalogDeleteDialog.tsx` wraps `ConfirmDialog` (confirm step) and `Dialog` (conflict/deactivate step).
- `docs/DESIGN.md` `BR-12` and the deletion decision row are updated to match the approved policy.

## Files Likely to Change

- Docs & API exports:
  - `prompts/catalog-delete-actions.md`
  - `docs/DESIGN.md`
  - `docs/api/openapi.yml`
  - `docs/api/postman_collection.json`
- Backend:
  - `backend/core/permissions.py`
  - `backend/core/exceptions.py`
  - `backend/apps/catalog/services.py`
  - `backend/apps/catalog/views.py`
  - `backend/apps/purchasing/services.py`
  - `backend/apps/purchasing/views.py`
  - `backend/apps/catalog/tests/test_api.py`
  - `backend/apps/purchasing/tests/test_api.py`
  - `backend/apps/accounts/tests/test_permission_matrix.py`
- Frontend:
  - `frontend/src/components/shared/CatalogDeleteDialog.tsx`
  - `frontend/src/features/categories/api.ts`
  - `frontend/src/features/categories/hooks.ts`
  - `frontend/src/features/categories/pages/CategoriesPage.tsx`
  - `frontend/src/features/suppliers/api.ts`
  - `frontend/src/features/suppliers/hooks.ts`
  - `frontend/src/features/suppliers/pages/SuppliersPage.tsx`
  - `frontend/src/features/categories/api.test.ts`
  - `frontend/src/features/categories/hooks.test.ts`
  - `frontend/src/features/categories/pages/CategoriesPage.test.tsx`
  - `frontend/src/features/suppliers/api.test.ts`
  - `frontend/src/features/suppliers/hooks.test.ts`
  - `frontend/src/features/suppliers/pages/SuppliersPage.test.tsx`

## Implementation Requirements

### Backend

1. Add `"destroy"` to `AdminWriteActiveReadMixin.admin_write_actions`.
2. Add `ResourceInUse(APIException)` (`409`, `code = "resource_in_use"`) supporting a custom `message` and optional `details`, mapped in `_resolve_error_metadata`.
3. Add `@transaction.atomic` `delete_category` in `catalog/services.py` locking the row with `select_for_update().defer("image")`, checking `locked.products.exists()`, catching `ProtectedError` as a race fallback, and raising `ResourceInUse` with a clear message including the category name.
4. Add `@transaction.atomic` `delete_supplier` in `purchasing/services.py` locking the row with `select_for_update().defer("image")`, checking `locked.purchase_orders.exists()`, catching `ProtectedError` as a race fallback, and raising `ResourceInUse` with a clear message including the supplier name.
5. Enable `"delete"` in `http_method_names` and add `destroy` on `CategoryViewSet` and `SupplierViewSet` returning `204 No Content`, documented with `@extend_schema`.
6. Regenerate `docs/api/openapi.yml` and `docs/api/postman_collection.json`.

### Frontend

1. Add `deleteCategory` / `useDeleteCategory` and `deleteSupplier` / `useDeleteSupplier`.
2. Add `CatalogDeleteDialog` reusing `ConfirmDialog` (when no conflict) and `Dialog` (when showing a `409` conflict reason, with optional `Deactivate instead` button).
3. Add an icon-only `Trash2` delete button (`size-8`, destructive border/bg/text tokens matching `ProductsListPage`) beside Edit in the admin-only `Actions` column on both `CategoriesPage` and `SuppliersPage`.
4. Confirming deletes the record, closes the dialog, steps back to `page - 1` when deleting the last row on `page > 1`, invalidates/refreshes queries, and shows `toast.success("<name> deleted.")`.
5. A `409` error keeps the dialog open displaying the backend reason. On `SuppliersPage`, pass `onDeactivate` only when `deleteTarget.is_active` is `true`; clicking it patches `{ is_active: false }`, closes the dialog, and shows `toast.success("<name> deactivated.")`.

## Visual & UX Expectations

- Matches existing Inv Slate & Green tokens (`IBM Plex Sans`, `size-8` icon-only row actions, `border-out-of-stock-border bg-out-of-stock-bg text-out-of-stock hover:bg-out-of-stock-hover`).
- Accessible `aria-label` and `title` (`Delete <name>`).
- Concise, direct confirmation and conflict copy with no trailing periods on dialog titles.
- Respects `120–180ms` transitions inherited from `Dialog` / `ConfirmDialog`.

## Business Rules

- `BR-12`: Unreferenced categories and suppliers may be hard-deleted by an admin. Referenced records are blocked (`PROTECT` + `409 resource_in_use`). No cascade deletes. Products, suppliers, and users use deactivation.
- `BR-01`: Stock ledger and stock documents remain immutable; no delete endpoints on stock history or products.

## Security & Role Matrix

- `DELETE /api/v1/categories/{id}/`: Admin `204` / `409`, Storekeeper `403 permission_denied`, Unauthenticated `401 not_authenticated`.
- `DELETE /api/v1/suppliers/{id}/`: Admin `204` / `409`, Storekeeper `403 permission_denied`, Unauthenticated `401 not_authenticated`.
- `DELETE /api/v1/products/{id}/`: Remains disabled (`404`/`405`).
- UI hides delete actions from storekeepers; backend enforces authorization regardless of UI.

## Acceptance Criteria

- Admin can delete an unreferenced category or supplier (`204`, row removed, toast shown).
- Deleting the last row on page > 1 navigates back to `page - 1`.
- Storekeeper cannot see delete buttons and receives `403` on direct API calls.
- Deleting a referenced category or supplier returns `409 resource_in_use` with a clear reason displayed in the dialog; the record remains in Oracle.
- Active referenced suppliers show `Deactivate instead`, which sets `is_active: false` and shows a toast.
- Inactive referenced suppliers and referenced categories do not show `Deactivate instead`.
- OpenAPI and Postman exports document both `DELETE` endpoints.
- Backend and frontend tests, checks, lint, typecheck, and build pass.
- Backend and frontend are committed separately.

## Checks to Run

- Backend:
  - `.\.venv\Scripts\python.exe backend\manage.py check`
  - `.\.venv\Scripts\python.exe -m pytest backend/apps/catalog/tests/test_api.py backend/apps/purchasing/tests/test_api.py backend/apps/accounts/tests/test_permission_matrix.py`
  - `.\.venv\Scripts\python.exe backend\manage.py spectacular --file docs\api\openapi.yml`
  - `.\.venv\Scripts\python.exe scripts\export_postman.py`
- Frontend:
  - `npm run typecheck`
  - `npm run lint`
  - `npm test` (or `npx vitest run`)
  - `npm run build`

## Manual Test Steps

- Postman requests for `DELETE /api/v1/categories/{id}/` and `DELETE /api/v1/suppliers/{id}/` as admin (unreferenced `204`, referenced `409`) and storekeeper (`403`).
- UI click-by-click as admin (cancel, delete unreferenced, delete last row on page 2, delete referenced category, delete referenced active supplier → deactivate instead, delete referenced inactive supplier).
- UI check as storekeeper (delete buttons hidden).
- SQL Developer queries confirming rows in `catalog_category`, `catalog_product`, `purchasing_supplier`, and `purchasing_purchaseorder`.
