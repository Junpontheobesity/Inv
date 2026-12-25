# Inv study guide

This guide follows the code that is in the repository. Paths are relative to the repository root. The snippets are short examples copied from those files.

## 1. Overview and roles

Inv is an inventory app for one store or warehouse. It records products, suppliers, purchase orders, stock receipts, issues, adjustments, and reports. It is not a sales checkout system.

**Files:** `backend/apps/accounts/models.py`, `backend/core/permissions.py`, `frontend/src/app/router.tsx`, `frontend/src/app/routeGuards.tsx`.

```python
class Role(models.TextChoices):
    ADMIN = "ADMIN", "Admin"
    STOREKEEPER = "STOREKEEPER", "Storekeeper"
```

The user role is a field on the user record. Admin routes are guarded in React for navigation, and API permissions check roles on the server. A storekeeper can read catalog data and can receive or issue stock. Backend PO management and adjustments are admin-only; receipt and issue services allow both roles.

**Why it works this way:** two roles keep the workflow simple. The server checks permissions because a hidden UI button alone cannot protect an API.

**Likely teacher questions**

1. **Q: What is Inv for?** A: Tracking inventory for one warehouse or store.
2. **Q: Where are the roles stored?** A: In the `role` field on `User`; there is no separate role table in this implementation.
3. **Q: Can a storekeeper change stock?** A: Yes. The code allows storekeepers to receive against POs and issue stock, but adjustments and PO management require admin access.

## 2. How React, Django and Oracle connect

React runs in the browser. Feature API modules call Django over HTTP under `/api/v1/`. Django REST Framework authenticates the request, calls application code, and uses Django ORM models. Django's database setting selects Oracle.

**Files:** `frontend/src/lib/apiClient.ts`, `backend/config/urls.py`, `backend/config/settings/base.py`.

```python
"ENGINE": "django.db.backends.oracle",
```

```python
path("api/v1/", include("apps.inventory.urls")),
```

```typescript
export const apiClient = axios.create({ baseURL })
```

Feature modules import the shared Axios client. Django mounts each app's URL patterns under the API prefix. The ORM maps models to Oracle tables; the environment supplies the connection values.

**Why it works this way:** the frontend does not connect directly to Oracle. Django is the controlled boundary for validation, permissions, and database work.

**Likely teacher questions**

1. **Q: Does React query Oracle itself?** A: No. It sends HTTP requests to Django, and Django accesses Oracle.
2. **Q: Where is the database engine chosen?** A: In `backend/config/settings/base.py`, in `DATABASES["default"]`.
3. **Q: Where does the API prefix come from?** A: `backend/config/urls.py` includes the app URLs under `api/v1/`.

## 3. Folder structure and main files

The frontend groups code by feature. A feature usually has pages, API functions, hooks, types, schemas, and components. Shared UI is in `frontend/src/components/shared/`; low-level UI primitives are in `frontend/src/components/ui/`.

The backend groups code by Django app: `accounts`, `catalog`, `purchasing`, `inventory`, and `reports`. Each app separates models, serializers, views, services, URLs, and tests. Shared API infrastructure is in `backend/core/`.

**Files:** `frontend/src/app/router.tsx`, `frontend/src/features/stock/api.ts`, `frontend/src/features/stock/hooks.ts`, `backend/config/urls.py`, `backend/apps/inventory/`.

```typescript
import { apiClient } from '@/lib/apiClient'
```

```python
from .services import adjust_stock, issue_stock, receive_stock
```

Routes compose pages; feature API modules call the common client; hooks manage server data and cache; views validate HTTP input and call services; services contain workflows.

**Why it works this way:** feature ownership keeps related code together, while shared client and backend service layers prevent duplicated request and stock rules.

**Likely teacher questions**

1. **Q: Where should I look for a stock issue page?** A: `frontend/src/features/stock/pages/IssueStockPage.tsx`.
2. **Q: Where are stock business rules?** A: `backend/apps/inventory/services.py`.
3. **Q: What is in `backend/core/`?** A: Shared API concerns such as permissions, exceptions, pagination, and health checks.

## 4. Database tables and relationships

The main application models correspond to these Oracle-backed tables (Django may apply its configured table naming). `User` is in `accounts`; `Category` and `Product` are in `catalog`; `Supplier`, `PurchaseOrder`, and `PurchaseOrderItem` are in `purchasing`; `StockDocument`, `StockTransaction`, and `ProductSerial` are in `inventory`.

**Files:** `backend/apps/accounts/models.py`, `backend/apps/catalog/models.py`, `backend/apps/purchasing/models.py`, `backend/apps/inventory/models.py`.

```python
category = models.ForeignKey(
    Category,
    on_delete=models.PROTECT,
    related_name="products",
    db_index=True,
)
```

```python
po = models.ForeignKey(
    PurchaseOrder,
    on_delete=models.PROTECT,
    related_name="items",
    db_index=True,
)
```

```python
doc = models.ForeignKey(StockDocument, on_delete=models.PROTECT, related_name="transactions", db_index=True)
```

Relationships: a category has many products; a supplier has many POs; a PO has many PO items; each PO item points to one product; a stock document has ledger transactions; a transaction points to one product and may point to a PO item; a serial belongs to a product and links to its incoming and optional outgoing transactions. Documents also record their creator. `PROTECT` prevents deleting referenced records.

**Why it works this way:** foreign keys preserve links between records. PO items carry ordered and received quantities. Stock document headers group immutable transaction rows.

**Likely teacher questions**

1. **Q: Why does a PO need `PurchaseOrderItem`?** A: One PO can contain multiple products, and each line stores its own quantities and cost.
2. **Q: What is the difference between `StockDocument` and `StockTransaction`?** A: A document is the header/action; transactions are per-product quantity changes.
3. **Q: Why use `on_delete=PROTECT`?** A: It blocks deleting a record while other records still reference it.

## 5. Login, tokens and permissions

Login is public and checks username/password through Django authentication. It returns an access and refresh JWT. The access token is held in memory in the frontend; the refresh token is held in local or session storage according to the remember-device choice. Axios attaches the access token. On a 401, it tries one refresh and retries the original request.

**Files:** `backend/apps/accounts/views.py`, `backend/config/settings/base.py`, `backend/core/permissions.py`, `frontend/src/features/auth/context.tsx`, `frontend/src/lib/authTokens.ts`, `frontend/src/lib/apiClient.ts`, `frontend/src/app/routeGuards.tsx`.

```python
"ACCESS_TOKEN_LIFETIME": timedelta(minutes=15),
"REFRESH_TOKEN_LIFETIME": timedelta(days=1),
```

```python
return bool(user and user.is_authenticated and user.is_active)
```

```typescript
config.headers.Authorization = `Bearer ${accessToken}`
```

The refresh token is rotated and blacklisted after rotation in the Django JWT settings. Logout blacklists the submitted refresh token. `IsActiveUser` checks active authentication; `IsAdmin` also checks the role. Views declare their permission classes, while stock services also check the actor role. React guards improve navigation but do not replace server authorization.

**Why it works this way:** short-lived access tokens limit their lifetime. Refresh tokens let the app obtain a new access token without asking the user to log in each time. Server-side permissions are the actual security boundary.

**Likely teacher questions**

1. **Q: Which token is sent on normal API calls?** A: The access token in the `Authorization: Bearer ...` header.
2. **Q: What happens when an access token expires?** A: The Axios response interceptor attempts refresh, stores the rotated tokens, then retries once.
3. **Q: Does an `AdminRoute` secure an endpoint?** A: No. The Django permission class and service role checks secure the endpoint.

## 6. One request traced end to end

Example: issuing stock. The page uses a stock hook, the feature API posts to Django, and the server creates a document and ledger transactions in a service.

**Files:** `frontend/src/features/stock/pages/IssueStockPage.tsx`, `frontend/src/features/stock/hooks.ts`, `frontend/src/features/stock/api.ts`, `frontend/src/lib/apiClient.ts`, `backend/config/urls.py`, `backend/apps/inventory/urls.py`, `backend/apps/inventory/views.py`, `backend/apps/inventory/serializers.py`, `backend/apps/inventory/services.py`, `backend/apps/inventory/models.py`.

```python
path("stock/issues/", StockIssueView.as_view(), name="stock-issues"),
```

```python
serializer = IssueRequestSerializer(data=request.data)
serializer.is_valid(raise_exception=True)
```

```python
document = issue_stock(
    actor=request.user,
    **serializer.validated_data,
)
```

```typescript
return apiClient.post<StockDocument>('/stock/issues/', payload)
```

Trace: the user submits the issue form; the hook calls the API function; the shared client adds the access token; Django routes `/api/v1/stock/issues/` to `StockIssueView`; the view validates the body with `IssueRequestSerializer`; the view calls `issue_stock`; that service checks role, request key, reason, quantities, and available stock, then locks products and writes `StockDocument`, `StockTransaction`, and new cached balances in a transaction; the view serializes the document and returns HTTP 201; the frontend mutation invalidates affected queries so views can reload current server data.

**Why it works this way:** the serializer checks request shape, while the service checks changing business facts such as available stock. The database write belongs in the service transaction so related stock records stay consistent.

**Likely teacher questions**

1. **Q: Why validate in both serializer and service?** A: The serializer checks the HTTP input; the service rechecks rules that must remain true when the write happens.
2. **Q: Where does stock quantity get changed?** A: In `issue_stock` in `backend/apps/inventory/services.py`.
3. **Q: Why invalidate frontend queries?** A: To fetch the changed server state instead of showing stale cached stock.

## 7. Purchase orders and receiving

Admin users create and manage POs. A PO has statuses `DRAFT`, `ORDERED`, `PARTIALLY_RECEIVED`, `RECEIVED`, and `CANCELLED`. PO lines record ordered and received quantities. Lines can be edited only while a PO is a draft. Receiving is available to both roles for an ordered or partially received PO.

**Files:** `backend/apps/purchasing/models.py`, `backend/apps/purchasing/services.py`, `backend/apps/purchasing/views.py`, `backend/apps/inventory/views.py`, `backend/apps/inventory/services.py`, `frontend/src/features/purchase-orders/`.

```python
outstanding = item.quantity_ordered - item.quantity_received
if quantity > outstanding:
    raise OverReceipt(
```

```python
PurchaseOrder.Status.ORDERED,
PurchaseOrder.Status.PARTIALLY_RECEIVED,
```

Receiving locks the PO and its lines, checks that every submitted line belongs to that PO, and rejects an amount above the outstanding quantity. It creates a receipt stock document and ledger entries, updates the PO line received amounts and product balances, and sets the PO status based on completion. A partially received PO can have its remainder cancelled by an admin. The already received stock remains recorded.

**Why it works this way:** stock enters the system through a PO receipt, which links incoming quantities and costs to what was ordered. Locking helps avoid two simultaneous receipts using the same outstanding quantity.

**Likely teacher questions**

1. **Q: Can a receipt be bigger than the outstanding amount?** A: No. The service raises `OverReceipt` when requested quantity exceeds ordered minus received.
2. **Q: Can a storekeeper create a PO?** A: No. PO management is admin-only, but the storekeeper can receive stock against an open PO.
3. **Q: What happens if an admin cancels a partly received PO?** A: The PO is cancelled and only its remaining quantity is cancelled; received stock stays in the ledger.

## 8. Stock adjustments, ledger, serial numbers and idempotency

An adjustment takes a counted quantity and a required note. The service compares the count with cached on-hand quantity and writes a signed difference. A negative adjustment cannot make stock negative. Posted stock documents and transactions have no update or delete API.

`stock_transactions` is the ledger. Each stock change writes a transaction and updates the product's cached quantity in the same database transaction. The ledger's `quantity_change` values can be summed to rebuild the cached quantity. Services lock affected products in ascending ID order.

For products with `tracks_serial`, each unit has a serial record. Receiving creates `IN_STOCK` serials, issuing changes named serials to `OUT`, and adjustments validate/create or move serials to match the count. Serial values are normalized and unique.

Stock writes require a `request_key`. The service hashes a canonical request payload. Repeating the same key and payload returns the existing document; reusing a key for a different document type or payload raises an idempotency conflict. A unique database constraint handles competing requests.

**Files:** `backend/apps/inventory/services.py`, `backend/apps/inventory/models.py`, `backend/apps/inventory/views.py`, `frontend/src/features/stock/useRequestKey.ts`, `frontend/src/components/shared/SerialInput.tsx`.

```python
with transaction.atomic():
```

```python
request_key = models.CharField(max_length=64, unique=True)
```

```python
quantity_change = models.IntegerField()
balance_after = models.IntegerField()
```

```typescript
return crypto.randomUUID()
```

**Why it works this way:** atomic writes keep the balance, document, ledger, PO and serial changes together. Idempotency protects against duplicate submissions after a timeout or retry. The ledger preserves the history needed to explain stock changes.

**Likely teacher questions**

1. **Q: How do you correct a wrong stock entry?** A: Post an adjustment; the implementation has no reversal operation.
2. **Q: What does idempotency mean here?** A: Repeating the same keyed request does not create a second stock document; a different payload under the key is rejected.
3. **Q: How can Inv check the cached stock?** A: `verify_stock` compares product cache to ledger totals, and for serialized products also compares with the count of `IN_STOCK` serials.

## 9. Dashboard and reports

Dashboard data is read-only and split into endpoints for summary, movement, value by category, low stock, open POs, and recent activity. The frontend has matching dashboard API functions and TanStack Query hooks. Reports include stock on hand and low stock; the report views also expose CSV export routes.

**Files:** `backend/apps/reports/urls.py`, `backend/apps/reports/views.py`, `backend/apps/reports/services.py`, `frontend/src/features/dashboard/api.ts`, `frontend/src/features/dashboard/hooks.ts`, `frontend/src/features/reports/`.

```python
path(
    "dashboard/summary/",
    DashboardSummaryView.as_view(),
    name="dashboard-summary",
),
```

```python
Product.objects.filter(is_active=True)
```

The service layer builds read queries and response values. For example, stock value uses on-hand quantity times current unit cost. Low stock uses the catalog's low-stock condition and includes shortfall and open order quantity. CSV output is streamed and escapes cells that start with spreadsheet formula characters. The architecture document records CSV as implemented despite the older design's deferred label.

**Why it works this way:** each widget can load and refresh independently. Querying reports on the server keeps the calculations close to database data and avoids making the browser the source of inventory totals.

**Likely teacher questions**

1. **Q: What reports are currently implemented?** A: Stock on hand and low stock, with CSV export routes.
2. **Q: Does the dashboard show sales profit?** A: No. Inv has no sales records and the dashboard reports inventory measures.
3. **Q: What is inventory value based on?** A: The report and dashboard multiply current on-hand quantity by the product's current unit cost.

## 10. Weak points and limitations

These are scope limits visible in docs and code, not claims that the application is broken. Inv supports one warehouse/store, not multiple locations. It has no POS, customer, invoice, payment, revenue, or profit workflow. The current report set is stock on hand and low stock; top movers, slow stock, and other report types are not exposed. The app stores a cached quantity as well as ledger rows, so consistency depends on stock writes using the services and can be checked with `verify_stock`.

One implementation detail to explain carefully: `StockDocument` and `StockTransaction` define no model-level `save()` or `delete()` prohibition. The API exposes read operations for posted documents and transactions, while service code appends rows. Therefore the append-only rule is enforced by the available API/workflow, not by a model override in these files.

**Files:** `docs/ARCHITECTURE.md`, `docs/DESIGN.md`, `backend/apps/inventory/models.py`, `backend/apps/inventory/urls.py`, `backend/apps/inventory/management/commands/verify_stock.py`.

```python
http_method_names = ("get", "head", "options")
```

The read-only method declaration appears on stock history/list endpoints. The service layer is the intended write path. The design also says the ledger is the only audit trail in v1; there is no product or user change-history feature.

**Why it works this way:** the project keeps the capstone scope focused on inventory. A single source of ledger history is simpler to reason about, while cache verification helps detect a balance mismatch.

**Likely teacher questions**

1. **Q: Is this a POS system?** A: No. It records inventory movements, not sales, customers, invoices, or payments.
2. **Q: Can the same app manage multiple warehouses?** A: No. The documented and implemented scope is one warehouse or store.
3. **Q: What is one design limitation in stock immutability?** A: Read APIs do not expose updates or deletes, but the models themselves do not override `save()` or `delete()` to make rows immutable at the model layer.
