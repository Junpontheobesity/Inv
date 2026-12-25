# Inv architecture and development guide

This document describes the implemented application boundaries and the conventions that keep changes understandable. For product rules, permissions, schema, and API behavior, see [DESIGN.md](DESIGN.md). For generated API artifacts, see [api/README.md](api/README.md).

## System shape

Inv is a single-warehouse inventory application. The React + TypeScript client uses the Django REST Framework API, which uses Oracle as its sole application database.

```text
frontend/src                 backend/
  app/                         config/
  layouts/                     core/
  components/                  apps/accounts/
  features/                    apps/catalog/
    auth/                      apps/purchasing/
    catalog features           apps/inventory/
    purchasing                 apps/reports/
    stock and reports
        |                            |
        +------ HTTP /api/v1/ -------+
                      |
                   Oracle
```

There is no Docker, SQLite, POS, customer, invoice, payment, revenue, or profit workflow. Each application installation serves one warehouse or store. The database schema and deployed route/response contracts are stable unless an approved design change says otherwise.

## Frontend boundaries

- `src/app/` composes providers, route definitions, lazy loading, and role-aware route guards.
- `src/layouts/` owns authenticated and guest page framing, navigation, and responsive shell behavior.
- `src/features/<feature>/` owns feature pages, API functions, query hooks, schemas, types, and feature components. Keep feature-specific code close to its use.
- `src/components/shared/` contains cross-feature components. `src/components/ui/` contains low-level shadcn-style primitives.
- `src/lib/apiClient.ts` is the shared Axios client and token refresh boundary. Feature API modules use it; components should not create their own clients or call fetch directly.
- TanStack Query owns remote data and cache invalidation. React context owns authentication. Component state is for transient local interaction state. Keep filters and pagination in URL search parameters when appropriate.
- React Hook Form and Zod provide user-facing form feedback. The backend remains authoritative for validation and business decisions.

Use explicit response and form types, narrow component props, and small named helpers for repeated behavior. Prefer feature-level reuse over creating generic abstractions for one caller. Preserve the existing design tokens and accessible keyboard/focus behavior.

## Backend boundaries

- `config/` selects settings and mounts API routes.
- `core/` holds cross-app API concerns such as permissions, pagination, exceptions, image response mixins, and health checks. Keep it independent of feature-specific workflows.
- `apps/accounts/` owns users, authentication, and account workflows.
- `apps/catalog/` owns categories and products. `Supplier` intentionally remains in `apps/purchasing/`.
- `apps/purchasing/` owns suppliers and purchase orders.
- `apps/inventory/` owns stock documents, ledger models, and all stock mutation workflows.
- `apps/reports/` owns read-only dashboard and report queries.

The request path is **view → serializer → service → ORM/model**. Views authenticate, apply explicit permission classes, validate, call a service, and shape the HTTP response. Serializers validate request fields and define response shapes. Services enforce workflows and transactional invariants. Models define persistence and database constraints, not multi-step stock behavior.

All receipt, issue, and adjustment writes go through inventory services. A service performs the document, ledger, cached balance, and applicable PO or serial updates in one database transaction. Product and PO rows are locked in deterministic ID order where needed. The ledger is append-only; corrections use adjustments. Do not introduce an alternate write path in views, management commands, or model hooks.

Use the Django ORM and retain Oracle compatibility. List queries for image-bearing catalog records defer BLOB columns and use the shared image endpoint/mixins. Keep query count and pagination in mind for list and report endpoints. Every API endpoint must have an explicit role policy and follow the documented error response shape.

## Security and data invariants

- Oracle is the source of truth. Never add another database, rename tables, or change columns without approval and corresponding design/migration work.
- JWT access/refresh behavior and refresh-token localStorage policy are documented in `DESIGN.md`; do not change them casually. Frontend role guards improve navigation but never replace server authorization.
- `.env` is local and ignored. `.env.example` lists variable names without real values. Frontend bundles may contain public configuration only.
- CORS is restricted to configured frontend origins. Unexpected errors must not return exception details to clients.
- Do not hard-delete referenced catalog or user records. Do not update or delete posted stock documents or transactions.
- Validate input at the API boundary and re-check data-dependent rules inside the service transaction. Database constraints remain the final protection for supported invariants.

## Change workflow

1. Read `AGENTS.md`, this guide, `DESIGN.md`, and relevant API docs before changing a feature. For UI work also read `UI-GUIDELINES.md`.
2. Inspect the owning feature and its tests, then make the smallest cohesive change that improves behavior or maintainability.
3. Preserve API contracts, business behavior, schema, and unrelated worktree edits. Explain meaningful architectural decisions and non-obvious invariants in documentation.
4. Add or update tests for changed behavior. Do not remove tests to make checks pass.
5. Run the relevant checks below and report their exact results. A database-backed check that cannot connect to the intended local Oracle instance is blocked, not passed.
6. Regenerate OpenAPI/Postman exports only when API documentation changes, using the commands in `docs/api/README.md`.

## Local commands

Run commands from the repository root unless a directory change is shown. The README explains Oracle setup, environment configuration, seed data, and server startup.

```powershell
# Backend
.\.venv\Scripts\python.exe backend\manage.py check
.\.venv\Scripts\python.exe backend\manage.py makemigrations --check --dry-run
.\.venv\Scripts\python.exe backend\manage.py test
.\.venv\Scripts\python.exe backend\manage.py verify_stock

# Frontend
Push-Location frontend
npm run typecheck
npm run lint
npm test -- --run
npm run build
Pop-Location
```

The full Django test suite and stock verification use the configured Oracle database. Do not run them against an unknown or production database. When a change affects persisted stock, verify the rows in SQL Developer as described by the feature test steps.

## Current module inventory

Backend apps: `accounts`, `catalog`, `purchasing`, `inventory`, and `reports`; shared infrastructure is in `core`. Frontend features: `auth`, `categories`, `dashboard`, `products`, `purchase-orders`, `reports`, `stock`, `suppliers`, and `users`. Route composition lives in `src/app/router.tsx`, while backend API inclusion is in `config/urls.py`.

The detailed design history and schema live in `DESIGN.md`; this file records the lasting implementation boundaries so developers do not need a temporary phase checklist to orient themselves.
