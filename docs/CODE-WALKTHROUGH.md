# Inv code walkthrough

Use this as a speaking guide while opening files in the editor. Start at the top of a file, then follow the named calls into the next file. “Input” means the arguments or request data that code receives. “Effect” means what it returns or writes.

## 1. Inventory first

### `backend/apps/inventory/services.py`

**Purpose:** Implements the stock rules and database writes. Views call these functions; services do not read HTTP requests.

- **`issue_stock(actor, request_key, reason_code, lines)`** — Called by `StockIssueView.post`. Input is the logged-in user, unique key, reason and product/quantity/optional serial lines. Checks active role, key length, reason, positive quantities, duplicate products, stock availability and serial validity. Locks products, creates one ISSUE document and one negative transaction per product, updates product balances and serial states, then returns the document.
- **`receive_stock(actor, po, request_key, lines)`** — Called by `StockReceiptView.post`. Input is actor, PO, unique key and PO-item/quantity/optional serial lines. Checks role, PO status, each line’s PO ownership, outstanding quantity and serials. Locks the PO, its lines and products; writes a RECEIPT document, transactions, product balances, received line quantities and serial rows; updates PO status; returns the document.
- **`adjust_stock(actor, request_key, note, lines)`** — Called by `StockAdjustmentView.post`. Input is an admin, key, note and product/counted-quantity/optional serial lines. Checks admin role, note, active products, nonnegative count and serial rules. Computes `counted_quantity - current_quantity`, writes an ADJUSTMENT document and signed transactions, changes balances and serial states, and returns the document. A count equal to the current balance is rejected as unnecessary.
- **`_run_idempotent(...)`** — Called by the three stock write functions. Looks up the request key, checks the document type and payload hash, and runs the write inside an atomic transaction. Same key and same payload return the existing document; a conflicting use raises `IdempotencyConflict`.
- **`_lock_products(product_ids)`** — Called by stock writes. Locks active products in ascending ID order and returns them in a dictionary keyed by ID. Missing or inactive products cause validation errors.
- **`_lock_serials(product_id, serial_numbers)`** — Called for tracked products. Locks serial rows and checks that every requested serial belongs to that product and is currently `IN_STOCK`.
- **`verify_stock_cache(repair=False)`** — Called by the `verify_stock` management command. Compares cached product quantity with ledger totals and, for serialized products, in-stock serial count. With repair enabled, it rebuilds a mismatched cache from the ledger; it does not edit ledger rows.

**Confusing lines explained:**

- `@transaction.atomic` (or the `transaction.atomic()` block in idempotency code) means all related database writes commit together or roll back together.
- `select_for_update().order_by("id")` locks rows so concurrent receipts/issues do not both rely on the same old quantity. Stable order reduces deadlock risk.
- `quantity_change` is signed: receipt is positive, issue is negative, adjustment can be either. `balance_after` stores the resulting quantity after that ledger row.
- `_hash_payload` JSON-encodes a normalized request and hashes it. It lets the server distinguish a retry from a different request that reused a key.
- The second request-key lookup inside the write path handles a request that appeared after the first lookup. The unique key constraint is the final race guard.
- Serial lists must contain exactly one entry per unit being received, issued, or adjusted. Outgoing serial rows change to `OUT` and link to the outgoing transaction.

### `backend/apps/inventory/models.py`

**Purpose:** Defines persisted inventory records and database constraints.

- **`StockDocument`** — Header for `RECEIPT`, `ISSUE` or `ADJUSTMENT`; may link to a PO; stores reason/note, request key, payload hash and creator. `save()` assigns an Oracle sequence-based document number when missing.
- **`StockTransaction`** — One product quantity change under one document. Stores signed `quantity_change`, `balance_after`, unit cost and optional PO item. Constraints reject zero changes, negative balances and negative cost.
- **`ProductSerial`** — One serial number for a product. Stores `IN_STOCK` or `OUT` and links to the transaction that received it and, when out, the transaction that issued/removed it. `save()` trims and uppercases the serial.

### `backend/apps/inventory/serializers.py`

**Purpose:** Validates request fields and defines stock response shapes.

- **`ReceiptRequestSerializer`** — Called by the receipt view. Requires a PO, request key and nonempty line list; each line needs a PO item and positive quantity. Rejects duplicate PO item IDs.
- **`IssueRequestSerializer`** — Called by issue view. Requires key, allowed reason and nonempty product lines with positive quantities; rejects duplicate products.
- **`AdjustmentRequestSerializer`** — Called by adjustment view. Requires key, note and lines with counted quantity at least zero; rejects duplicate products.
- **Filter serializers** — Used by list views to validate document/transaction filters, including date order.
- **`StockDocumentHeaderSerializer` / `StockDocumentDetailSerializer`** — Turn document data into API responses. Detail includes transactions.
- **`StockTransactionSerializer` / `ProductSerialSerializer`** — Return ledger rows and serial rows as read-only data.

Serializers validate the request’s shape. The service repeats important checks that depend on current database state, such as available quantity and PO outstanding quantity.

### `backend/apps/inventory/views.py`

**Purpose:** Connects HTTP requests to serializers and services, then formats responses.

- **`StockReceiptView.post`** — Receives JSON; validates `ReceiptRequestSerializer`; passes `request.user` and validated data to `receive_stock`; returns serialized document with 201.
- **`StockIssueView.post`** — Same pattern for `IssueRequestSerializer` and `issue_stock`.
- **`StockAdjustmentView.post`** — Requires `IsAdmin`; validates adjustment input; calls `adjust_stock`; returns a document with 201.
- **`ProductSerialListView.get_queryset`** — Validates optional status filter, finds the product and returns its serial rows in order.
- **`StockDocumentListView.get_queryset`** — Validates query parameters and filters document rows by PO, type, product and dates.
- **`StockDocumentDetailView`** — Read-only retrieve endpoint; loads the document and related transactions efficiently.
- **`StockTransactionListView.get_queryset`** — Validates filters and returns ledger rows matching product, document type, dates or user.
- **`ProductHistoryView.get_queryset`** — Finds one product and returns that product’s ledger rows.

The list/detail classes allow only GET, HEAD and OPTIONS. There are no API update or delete operations for posted documents or transactions.

### `backend/apps/inventory/urls.py`

**Purpose:** Maps inventory URL endings to view classes. Included under `/api/v1/` by `backend/config/urls.py`.

- **`urlpatterns`** — Connects `stock/receipts/`, `stock/issues/`, `stock/adjustments/`, document and transaction reads, product history and product serial reads to their views. It declares routes; it does not implement stock behavior.

## 2. Purchasing

### `backend/apps/purchasing/models.py`

**Purpose:** Defines suppliers and purchase order data.

- **`Supplier`** — Stores supplier details, active flag and optional image. `save()` trims the name.
- **`PurchaseOrder`** — Stores supplier, status, dates, notes and creator. `save()` generates `PO-...` using an Oracle sequence if the number is empty. Status choices are draft, ordered, partially received, received and cancelled.
- **`PurchaseOrderItem`** — Connects a PO to a product and stores ordered quantity, received quantity and unit cost. Constraints require positive ordered quantity and prevent received quantity exceeding ordered quantity.

### `backend/apps/purchasing/serializers.py`

**Purpose:** Validates supplier/PO input and shapes PO responses.

- **`SupplierSerializer`** — Used by supplier endpoints; validates fields and trims supplier name.
- **`PurchaseOrderLineSerializer`** — Requires an active product, positive ordered quantity and nonnegative unit cost; received quantity is read-only.
- **`PurchaseOrderResponseSerializer`** — Reads a PO and returns supplier name, lines, line count, outstanding quantity and total cost.
- **`PurchaseOrderCreateSerializer`** — Checks active supplier, dates, nonempty unique-product lines and order date before expected date.
- **`PurchaseOrderUpdateSerializer`** — Accepts optional editable draft fields and lines, rejects an empty update, and validates dates/unique products.

### `backend/apps/purchasing/services.py`

**Purpose:** Owns PO workflows. Views call these functions.

- **`create_po(...)`** — Called after the create serializer succeeds. Checks admin, dates, active supplier/products, unique product lines and quantities. Creates a draft PO and its lines; returns the PO.
- **`update_po(po, actor, validated_data)`** — Checks admin and locks the PO. Only permits changes while DRAFT; protects status, number, creator and received quantities. Replaces lines when supplied and returns the locked PO.
- **`mark_ordered(po)`** — Locks a draft PO, changes status to ORDERED, saves and returns it.
- **`cancel(po)`** — Locks a PO; permits cancellation from DRAFT, ORDERED or PARTIALLY_RECEIVED; sets status to CANCELLED and returns it. Received stock remains recorded elsewhere.

Each main workflow is atomic. The service, rather than the view, enforces role and lifecycle rules.

### `backend/apps/purchasing/views.py`

**Purpose:** Serves supplier and PO HTTP endpoints.

- **`SupplierViewSet`** — Lists/retrieves suppliers for active users; create and update require admin. Uses the supplier serializer and shared image behavior.
- **`PurchaseOrderViewSet.get_permissions`** — Returns `IsAdmin` for create, update, mark ordered and cancel; returns `IsActiveUser` for read actions.
- **`PurchaseOrderViewSet.get_serializer_class`** — Chooses create serializer for create, update serializer for partial update, response serializer otherwise.
- **`create`** — Validates JSON, calls `create_po`, reloads related response data and returns 201.
- **`partial_update`** — Validates editable input, calls `update_po`, reloads and returns updated PO.
- **`mark_ordered_action` / `cancel_action`** — Get the PO, call the corresponding service and return the updated PO.

### `backend/apps/purchasing/urls.py`

**Purpose:** Uses a DRF router for supplier and purchase-order viewsets.

- **`router.register(...)`** — Creates list/detail route patterns for `suppliers` and `purchase-orders`.
- **`urlpatterns`** — Includes the router patterns under the prefix added by `config/urls.py`.

## 3. Accounts and login

### `backend/apps/accounts/models.py`

**Purpose:** Defines the custom authenticated user stored by Django.

- **`User.Role`** — Defines `ADMIN` and `STOREKEEPER` values.
- **`User`** — Extends `AbstractBaseUser`; stores username, full name, email, role and active state. `UserManager` creates users and hashes passwords. `USERNAME_FIELD` tells Django to authenticate by username.
- **`Meta` constraint** — Limits role values to the two declared roles.

### `backend/apps/accounts/serializers.py`

**Purpose:** Validates login, password and user data and controls returned fields.

- **`LoginSerializer`** — Accepts username and write-only password.
- **`LogoutSerializer` / `RefreshSerializer`** — Accept refresh token input.
- **`ChangePasswordSerializer.validate`** — Checks old password, requires a different new password, and runs Django password validators. `save()` hashes and saves the new password.
- **`CreateUserSerializer`** — Checks username/name/password and creates user through `User.objects.create_user`.
- **`UpdateUserSerializer`** — Allows selected profile/role/active fields and rejects empty update input.
- **`UserSerializer`** — Returns safe user fields; all output fields are read-only.

### `backend/apps/accounts/views.py`

**Purpose:** Handles login and user account requests.

- **`LoginThrottle`** — Applies the configured anonymous login rate limit.
- **`LoginView.post`** — Validates credentials, calls Django `authenticate`, rejects missing/inactive user with 401, and returns access and refresh JWT strings for a valid user.
- **`RefreshView.post`** — Inherits SimpleJWT refresh behavior. It accepts a refresh token and returns a new access token; settings enable refresh rotation and blacklist-after-rotation.
- **`LogoutView.post`** — Authenticated user submits refresh token; attempts to blacklist it and returns success or an invalid-token response.
- **`MeView.get`** — Returns the current authenticated user through `UserSerializer`.
- **`ChangePasswordView.post`** — Validates and saves the authenticated user’s new password.
- **`UserViewSet`** — Admin-only user list/retrieve/create/patch. `get_serializer_class()` picks input serializers for create/update. `perform_update()` calls the account service; DELETE is not in `http_method_names`.

**Confusing login/refresh lines:** `RefreshToken.for_user(user)` makes a refresh token for the authenticated user; `refresh.access_token` creates the access token returned at login. `RefreshView` does not write a custom refresh algorithm: the superclass handles it under `SIMPLE_JWT` settings. Rotation means a refresh response has a replacement refresh token, and the old token is blacklisted.

### `backend/apps/accounts/services.py`

**Purpose:** Applies safe account updates.

- **`update_user(...)`** — Called by `UserViewSet.perform_update`. Checks admin, protects against invalid self-deactivation/last-admin transitions, applies allowed validated fields and returns the user.

### `backend/apps/accounts/urls.py`

**Purpose:** Defines login, refresh, logout, current-user, password and user routes.

- **`urlpatterns`** — Maps `auth/login/`, `auth/refresh/`, `auth/logout/`, `auth/me/`, and `auth/change-password/`; includes router-generated `/users/` routes.

## 4. Catalog and reports

### `backend/apps/catalog/models.py`

**Purpose:** Defines categories and products.

- **`Category`** — Stores a unique name, optional description/image and timestamps.
- **`Product`** — Stores SKU, name, category, prices, reorder level, cached quantity, serial flag, active flag and optional image. `save()` trims and uppercases SKU. Constraints protect unique SKU and nonnegative cost, price, reorder level and stock.

### `backend/apps/catalog/serializers.py`

**Purpose:** Validates category and product API input and shapes output.

- **`CategorySerializer`** — Validates category data, rejects unknown fields and uses shared image serializer behavior.
- **`ProductSerializer.get_stock_status`** — Called while serializing a product; returns its display stock state.
- **`validate_sku`** — Called by DRF during input validation; trims and uppercases the SKU.
- **`validate_tracks_serial`** — Checks that the flag is either `0` or `1`. The service checks whether changing the flag is allowed for an already-stocked product.
- **`update(instance, validated_data)`** — Called by DRF for product updates; delegates to `catalog.services.update_product` so locking and serial-flag constraints are applied.

### `backend/apps/catalog/views.py`

**Purpose:** Serves category and product routes.

- **`CategoryViewSet.get_permissions` / `ProductViewSet.get_permissions`** — Allow active users to read; require admin for writes.
- **`ProductViewSet.get_queryset`** — Applies product filters and defers image BLOB data from list queries.
- **`create` / `partial_update`** — Validate data and call catalog service functions for changes.

### `backend/apps/catalog/services.py`

**Purpose:** Provides catalog write behavior and low-stock query conditions.

- **`update_product(product, validated_data)`** — Called by `ProductSerializer.update`. Locks the product; prevents changing serial tracking after stock, ledger transactions or serial rows exist; applies validated values and returns the updated product.
- **`LOW_STOCK_Q` / `OUT_OF_STOCK_Q`** — Reusable ORM conditions for positive stock at/below reorder level and zero stock.

### `backend/apps/catalog/urls.py`

**Purpose:** Registers category and product viewsets with a DRF router.

- **`urlpatterns`** — Includes router URLs for `categories` and `products`.

### `backend/apps/reports/services.py`

**Purpose:** Builds read-only dashboard/report queries and response data.

- **`get_stock_on_hand_queryset` / `get_low_stock_queryset`** — Return product querysets, with optional category filtering and image BLOBs deferred.
- **`serialize_stock_on_hand_row` / `serialize_low_stock_row`** — Turn a product into report fields; stock value uses quantity times unit cost.
- **`get_dashboard_summary(period_days)`** — Aggregates stock value, low/out counts, open PO totals and loss measure for the requested period.
- **`get_dashboard_movement(period_days)`** — Groups receipt and issue quantities into day or week buckets in business timezone.
- **Other `get_dashboard_*` functions** — Produce category value, low-stock, open PO and recent activity data.
- **`stream_report_csv(...)`** — Iterates rows and yields CSV bytes. `_safe_csv_cell` prefixes potentially active spreadsheet formula cells with an apostrophe.

### `backend/apps/reports/views.py`

**Purpose:** Validates report parameters and calls report service functions.

- **Dashboard views** — Each view validates relevant period input, calls one `get_dashboard_*` service function and returns JSON. They require an active user.
- **`ReportStockOnHandView` / `ReportLowStockView`** — Validate optional category, call query/serialization helpers and return report data.
- **CSV export views** — Call the same query helpers and stream CSV responses.

### `backend/apps/reports/urls.py`

**Purpose:** Maps dashboard and report paths to their views.

- **`urlpatterns`** — Declares separate dashboard widget endpoints and stock-on-hand/low-stock report and export endpoints.

## 5. Shared backend permissions and routes

### `backend/core/permissions.py`

**Purpose:** Reusable DRF role checks.

- **`IsActiveUser.has_permission`** — Called by DRF before a view. Checks user exists, is authenticated and active; returns true/false.
- **`IsAdmin.has_permission`** — Performs the same checks and also requires role `ADMIN`.

### `backend/config/urls.py`

**Purpose:** Connects application URL modules to the root Django URL table.

- **`urlpatterns`** — Includes account, catalog, inventory, purchasing, reports and core URLs under `api/v1/`; also mounts schema and Swagger documentation routes.

### `backend/core/exceptions.py`

**Purpose:** Converts expected DRF exceptions into Inv’s consistent API error shape.

- **`custom_exception_handler`** — Called by DRF for raised API exceptions. Maps known errors to code/message/details and status; unexpected errors are handled without returning internal exception details.

## 6. Frontend request and auth files

### `frontend/src/app/router.tsx`

**Purpose:** Declares React Router paths and wraps pages in guest, protected and admin guards.

- **`appRoutes`** — Consumed by the router setup. Maps paths to lazy page components. `/purchase-orders/new`, product create/edit, stock adjustment and users are wrapped in `AdminRoute`; receiving and issuing are inside the protected app area.

### `frontend/src/app/routeGuards.tsx`

**Purpose:** Controls which page frame to render based on `useAuth()` state.

- **`ProtectedRoute`** — Shows restore status during initialization; sends signed-out users to login; otherwise renders nested route via `<Outlet />`.
- **`AdminRoute`** — Waits for auth restoration, sends signed-out users to login and non-admin users to dashboard, otherwise renders children.
- **`GuestRoute`** — Sends signed-in users to dashboard; otherwise renders nested guest routes.
- **`RootRedirect`** — Sends `/` to dashboard or login based on auth state.

These guards control navigation only; Django permissions protect API calls.

### `frontend/src/lib/apiClient.ts`

**Purpose:** Creates the shared Axios client, adds access token headers, refreshes after eligible 401 responses and normalizes errors.

- **`toApiError` / `resolveApiError`** — Called when requests fail; convert Axios and blob errors into `ApiError` with code, message, details and status.
- **`refreshAccessToken`** — Uses refresh token to post to `/auth/refresh/`; stores returned tokens. A shared promise prevents parallel requests from refreshing at once. On failure, clears tokens and dispatches logout event.
- **Request interceptor** — Reads in-memory access token and adds `Authorization: Bearer ...`.
- **Response interceptor** — Ignores non-401, excluded auth paths and already retried requests. Otherwise refreshes once and retries the original request.

### `frontend/src/lib/authTokens.ts`

**Purpose:** Holds token storage helpers.

- **`getAccessToken` / `setAccessToken`** — Read/write the access token held in a module variable, not browser storage.
- **`getRefreshToken` / `setRefreshToken`** — Read/write the refresh token in localStorage or sessionStorage depending on persistence choice.
- **`clearTokens`** — Clears in-memory access token and both stored refresh token locations.

### `frontend/src/features/auth/api.ts`

**Purpose:** Sends auth requests through `apiClient` and converts backend role values to frontend role values.

- **`normalizeAuthRole`** — Maps ADMIN/STOREKEEPER uppercase or lowercase values; throws `ApiError` for unknown values.
- **`login` / `refreshSession` / `getCurrentUser`** — Post login, use shared refresh helper and get `/auth/me/` respectively; return typed data.
- **`logout`** — Posts refresh token to logout when present, and clears token storage in `finally`.
- **`changePassword`** — Posts old/new password input and returns the response.

### `frontend/src/features/auth/context.tsx`

**Purpose:** Stores current auth user and exposes login/logout through React context.

- **`AuthProvider`** — Called near the app root. At mount, restores session from refresh token, gets `/auth/me/`, and marks initialization complete. `login()` stores returned tokens and then fetches current user. `logout()` calls server logout and always clears local tokens/user. Provides `user`, `role`, status and actions to descendants.

## 7. Frontend stock and purchase-order files

### `frontend/src/features/stock/api.ts`

**Purpose:** Typed HTTP functions for stock endpoints.

- **`receiveStock(input)`** — Posts typed receipt input to `/stock/receipts/`; returns response data.
- **`issueStock(input)`** — Posts issue input to `/stock/issues/`; returns response data.
- **`adjustStock(input)`** — Posts adjustment input to `/stock/adjustments/`; returns response data.
- **Read functions** — Fetch document lists/details and transaction lists with optional query parameters.

### `frontend/src/features/stock/hooks.ts`

**Purpose:** Wraps stock API calls in TanStack Query hooks.

- **`useReceiveStock` / `useIssueStock` / `useAdjustStock`** — Mutation hooks call matching API function. On success, `invalidateStockSuccess` invalidates stock, product, dashboard and report queries; receipts also invalidate PO queries.
- **`useStockDocuments` / `useStockDocument` / `useStockTransactions`** — Query hooks call read API functions and use query keys; detail query is enabled only for a positive integer ID.

### `frontend/src/features/stock/useRequestKey.ts`

**Purpose:** Creates and renews a UUID key for an individual stock submission.

- **`useRequestKey`** — Gives the form a key and a callback to regenerate after success, supporting backend idempotency.

### `frontend/src/features/stock/pages/IssueStockPage.tsx`

**Purpose:** Collects an issue reason, products, quantities and serials, then submits an issue.

- **`IssueStockPage`** — Uses React Hook Form with Zod resolver, product search and `useIssueStock`. `prepareIssue` converts selected product objects to IDs and prepares a confirmation payload. `confirmSubmit` sends the stable request key, handles API errors, renews the key after success, resets the form and shows feedback.

### `frontend/src/features/stock/pages/AdjustStockPage.tsx`

**Purpose:** Lets an admin enter counted stock and a note for adjustment.

- **`AdjustStockPage`** — Uses the adjustment schema/form and `useAdjustStock`; prepares lines and submits key/note/count data. Shows validation or API errors and refreshes through mutation invalidation.

### `frontend/src/features/stock/pages/StockHistoryPage.tsx`

**Purpose:** Shows stock documents and ledger transactions with filters and paging.

- **`positivePage(value)`** — Parses a page string and falls back to a valid page number.
- **`StockHistoryPage`** — Reads filters from URL search parameters, calls `useStockTransactions` and `useStockDocuments`, and lets the user switch between ledger and document views.

### `frontend/src/features/stock/pages/StockDocumentDetailPage.tsx`

**Purpose:** Shows one stock document and its transaction details.

- **`StockDocumentDetailPage`** — Reads the document ID from the route, validates it, calls `useStockDocument`, and renders loading/error/detail state.

### `frontend/src/features/purchase-orders/api.ts`

**Purpose:** Typed HTTP functions for PO reads and actions.

- **`getPurchaseOrders` / `getPurchaseOrder`** — GET list/detail with filters or ID.
- **`createPurchaseOrder` / `updatePurchaseOrder`** — POST new PO or PATCH a draft PO.
- **`markPurchaseOrderOrdered` / `cancelPurchaseOrder`** — POST action endpoints; status transitions are backend decisions.

### `frontend/src/features/purchase-orders/hooks.ts`

**Purpose:** Gives PO pages query and mutation hooks.

- **`usePurchaseOrders` / `usePurchaseOrder`** — Query list/detail; detail is enabled for a valid positive ID.
- **`useCreatePurchaseOrder` / `useUpdatePurchaseOrder` / `useMarkPurchaseOrderOrdered` / `useCancelPurchaseOrder`** — Call their API functions and invalidate PO list/detail, dashboard and report data on success.

### `frontend/src/features/purchase-orders/pages/PurchaseOrdersListPage.tsx`

**Purpose:** Displays and filters PO rows.

- **`PurchaseOrdersListPage`** — Reads paging/status/supplier from URL search parameters; calls PO and supplier hooks; builds table columns and renders loading/error/empty states. Shows the create link only when frontend role is admin.

### `frontend/src/features/purchase-orders/pages/PurchaseOrderFormPage.tsx`

**Purpose:** Creates a draft PO or edits an existing draft.

- **`PurchaseOrderFormPage`** — Reads optional PO ID, loads PO/supplier/product data, validates the form with the PO Zod schema, and chooses create or update mutation on submit. Backend repeats the authoritative checks.

### `frontend/src/features/purchase-orders/pages/PurchaseOrderDetailPage.tsx`

**Purpose:** Shows one PO and its actions/receipt history.

- **`PurchaseOrderDetailPage`** — Reads the route ID, calls PO detail and status-action hooks, and manages confirmation/receipt dialogs. Mark-ordered and cancel actions call the matching mutation hooks.

### `frontend/src/features/purchase-orders/pages/PurchaseOrderReceivePage.tsx`

**Purpose:** Builds and submits a receipt for one PO.

- **`PurchaseOrderReceivePage`** — Loads PO data, uses receive form/hook, builds PO-item receipt lines and sends a request key. Backend still decides whether status, quantities and serials are valid.

## 8. Explain the full path aloud

For an issue, say: “The router opens `IssueStockPage`. The page validates user input and calls `useIssueStock`. The hook calls `issueStock` in the API module. Axios adds the access token. Django maps `/api/v1/stock/issues/` to `StockIssueView`. The view validates JSON with `IssueRequestSerializer` and calls `issue_stock`. The service locks products and atomically writes a document, ledger rows and balances. The view returns a document response. On success, the frontend invalidates stock-related queries so the new quantities load.”

For a PO receipt, replace the issue API/view/service with `receiveStock`, `StockReceiptView` and `receive_stock`; explain that the service also locks the PO lines, checks remaining quantity, and updates PO received counts/status.
