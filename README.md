# SHARK Inventory Management System

SHARK is a full-stack inventory management application for one electronics or gadgets warehouse or store. It tracks catalog items, suppliers, purchase orders, stock movements, serial numbers, low-stock conditions, reports, and basic inventory analytics.

The backend is Django REST Framework with Oracle Database. The frontend is React and TypeScript with Vite. The application does not record sales, customers, invoices, payments, revenue, or profit.

## Table of Contents

- [Project Purpose and Objectives](#project-purpose-and-objectives)
- [Key Features](#key-features)
- [User Roles and Permissions](#user-roles-and-permissions)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Project Directory Structure](#project-directory-structure)
- [Prerequisites](#prerequisites)
- [Installation and Setup](#installation-and-setup)
- [Environment Configuration](#environment-configuration)
- [Database Configuration](#database-configuration)
- [Running the Application](#running-the-application)
- [API Documentation](#api-documentation)
- [Testing](#testing)
- [Authentication and Authorization](#authentication-and-authorization)
- [Backup and Data Management](#backup-and-data-management)
- [Implementation Status](#implementation-status)
- [Known Limitations](#known-limitations)
- [Future Improvements](#future-improvements)

## Project Purpose and Objectives

SHARK provides a controlled workflow for managing stock in a single location:

- maintain categories, suppliers, and products;
- purchase stock through purchase orders and receive it in partial shipments;
- issue stock with a required reason;
- correct counts through stock adjustments;
- preserve an append-only stock ledger;
- monitor low and out-of-stock products;
- provide inventory reports and dashboard summaries.

Oracle Database is the source of truth. Django performs service-layer validation and database transactions for stock changes; React renders API data and does not calculate stock quantities.

## Key Features

- JWT login, logout, token refresh, profile access, and password changes
- Admin-managed users and Storekeeper accounts
- category, supplier, and product management
- product search, filtering, active/deactivated state, and catalog images
- low-stock and out-of-stock filtering
- purchase order creation, editing while in DRAFT, ordered and cancelled states
- partial receiving against purchase orders
- admin-only stock adjustments
- stock issues for damaged/lost stock, returns to suppliers, internal use, and other non-sales reasons
- immutable stock documents and ledger transactions
- serial-number tracking for products flagged as serialized
- dashboard summaries, stock movement, category value, low stock, open POs, and recent activity
- stock-on-hand and low-stock reports
- Swagger UI, exported OpenAPI YAML, and a Postman collection
- Oracle Data Pump backup and restore scripts

## User Roles and Permissions

| Capability | ADMIN | STOREKEEPER |
|---|---:|---:|
| Log in and view profile | Yes | Yes |
| Change own password | Yes | Yes |
| View dashboard and reports | Yes | Yes |
| View categories, products, and suppliers | Yes | Yes |
| Create or update categories, products, and suppliers | Yes | No |
| Manage users and roles | Yes | No |
| Create, edit, mark ordered, or cancel purchase orders | Yes | No |
| View purchase orders | Yes | Yes |
| Receive stock against open purchase orders | Yes | Yes |
| Issue stock | Yes | Yes |
| Post stock adjustments | Yes | No |
| View stock documents, ledger entries, and history | Yes | Yes |

Frontend route guards provide navigation behavior, but authorization is enforced by Django permissions on every protected endpoint.

## Technology Stack

### Backend

- Python
- Django
- Django REST Framework
- Simple JWT
- django-filter
- drf-spectacular
- django-cors-headers
- python-oracledb / Django Oracle backend

### Frontend

- React 19
- TypeScript
- Vite
- React Router
- TanStack Query
- Axios
- React Hook Form
- Zod
- Tailwind CSS
- shadcn-style shared components
- Recharts
- Vitest and React Testing Library

### Database and Operations

- Oracle Database
- SQL Developer
- Oracle Data Pump
- Windows PowerShell and Command Prompt

Docker is not part of this project.

## System Architecture

```text
React / TypeScript client
        |
        | HTTP /api/v1
        v
Django REST Framework
        |
        | Django ORM
        v
Oracle Database
```

The backend separates responsibilities by app:

- `core/` contains permissions, pagination, exceptions, image mixins, health checks, and shared API behavior.
- `apps/accounts/` contains the custom user model and JWT authentication.
- `apps/catalog/` contains categories and products.
- `apps/purchasing/` contains suppliers and purchase orders.
- `apps/inventory/` contains stock documents, ledger transactions, serial numbers, and stock workflows.
- `apps/reports/` contains dashboard and report queries.

The request path is view, serializer, service, then ORM/model. Views authenticate and validate requests, services enforce stock and purchase-order rules in database transactions, and models define persistence and constraints.

The frontend:

- route and page composition lives in `frontend/src/app/`;
- authenticated navigation shells live in `frontend/src/layouts/`;
- feature code lives in `frontend/src/features/<feature>/`;
- reusable UI lives in `frontend/src/components/shared/` and `frontend/src/components/ui/`;
- the shared Axios client and JWT refresh logic live in `frontend/src/lib/`;
- TanStack Query owns server state and cache invalidation.

## Project Directory Structure

```text
SHARK/
├── backend/
│   ├── apps/
│   │   ├── accounts/
│   │   ├── catalog/
│   │   ├── inventory/
│   │   ├── purchasing/
│   │   └── reports/
│   ├── config/
│   ├── core/
│   ├── requirements/
│   └── manage.py
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   ├── features/
│   │   ├── layouts/
│   │   └── lib/
│   └── package.json
├── docs/
│   ├── ARCHITECTURE.md
│   ├── DESIGN.md
│   ├── RUNBOOK.md
│   └── api/
├── scripts/
│   ├── oracle/
│   └── backup_shark.cmd / restore_shark.cmd
├── .env.example
└── README.md
```

## Prerequisites

Install or prepare:

- Windows 10 or 11
- Python 3.12 or a compatible Python 3 release
- Node.js and npm
- Oracle Database and Oracle Listener
- SQL Developer
- Oracle Data Pump utilities (`expdp` and `impdp`) for backup and restore
- Git

Use a dedicated SHARK schema in the intended Oracle PDB. Do not connect as `SYS`, `SYSTEM`, or an account in `CDB$ROOT`.

## Installation and Setup

### 1. Create the local Python environment

From the repository root:

```powershell
python -m venv .venv
Set-ExecutionPolicy -Scope Process Bypass
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r backend\requirements\dev.txt
```

You can omit activation and run `.venv\Scripts\python.exe` directly if PowerShell policy blocks the virtual environment.

### 2. Prepare the Oracle user

In SQL Developer:

1. connect to the intended PDB with a DBA or appropriately privileged account;
2. open `scripts/oracle/01_create_shark_user.sql`;
3. review the target PDB and SHARK schema settings;
4. run the script only after confirming the target.

The script provisions or grants the application account. Do not run it in `CDB$ROOT`. Oracle test runs require additional privileges for temporary test users and tablespaces.

### 3. Configure environment variables

```powershell
Copy-Item .env.example .env
notepad .env
```

See [Environment Configuration](#environment-configuration) before starting either server.

### 4. Verify Oracle connectivity

```powershell
.\.venv\Scripts\python.exe backend\manage.py check_oracle_connection
```

This is a read-only `SELECT 1 FROM DUAL` check.

### 5. Apply migrations

```powershell
.\.venv\Scripts\python.exe backend\manage.py migrate
```

For migration and model consistency:

```powershell
.\.venv\Scripts\python.exe backend\manage.py showmigrations
.\.venv\Scripts\python.exe backend\manage.py makemigrations --check --dry-run
```

Do not run migrations against an unknown or production database.

### 6. Create the first admin

```powershell
.\.venv\Scripts\python.exe backend\manage.py create_admin
```

Enter the username, full name, password, and password confirmation interactively.

### 7. Install frontend dependencies

```powershell
cd frontend
npm install
cd ..
```

Use `npm install` from `frontend/` to install or restore the package dependencies declared in `package.json`.

## Environment Configuration

The root `.env` is local and ignored by Git. `.env.example` is the variable list:

| Variable | Purpose |
|---|---|
| `DJANGO_SECRET_KEY` | Django signing secret |
| `DJANGO_ALLOWED_HOSTS` | comma-separated allowed Django hosts |
| `DJANGO_DEBUG` | set to `true` or `false` |
| `CORS_ALLOWED_ORIGINS` | exact comma-separated frontend origins |
| `BUSINESS_TIME_ZONE` | application timezone, for example `UTC` or `Asia/Manila` |
| `VITE_API_BASE_URL` | frontend API base URL |
| `ORACLE_HOST` | Oracle host |
| `ORACLE_PORT` | Oracle listener port |
| `ORACLE_SERVICE_NAME` | Oracle PDB/service name |
| `ORACLE_USERNAME` | dedicated SHARK schema user |
| `ORACLE_PASSWORD` | SHARK schema password |

Example local values:

```dotenv
DJANGO_DEBUG=true
DJANGO_ALLOWED_HOSTS=127.0.0.1,localhost
CORS_ALLOWED_ORIGINS=http://127.0.0.1:5173,http://localhost:5173
BUSINESS_TIME_ZONE=UTC
VITE_API_BASE_URL=http://localhost:8000/api/v1

ORACLE_HOST=localhost
ORACLE_PORT=1521
ORACLE_SERVICE_NAME=FREE
ORACLE_USERNAME=SHARK
```

Set `DJANGO_SECRET_KEY` and `ORACLE_PASSWORD` locally. Do not commit `.env`, credentials, JWT values, or real passwords.

## Database Configuration

The Django settings build the Oracle connection from:

```text
ORACLE_HOST:ORACLE_PORT/ORACLE_SERVICE_NAME
```

For example:

```text
localhost:1521/FREE
```

The schema name comes from `ORACLE_USERNAME`. The application connects only with that dedicated account and does not use SQLite or a second database.

The approved schema and business rules are in [docs/DESIGN.md](docs/DESIGN.md). Important tables include:

- `accounts_user`
- `categories`
- `suppliers`
- `products`
- `purchase_orders`
- `purchase_order_items`
- `stock_documents`
- `stock_transactions`
- `product_serials`

Schema changes require Django migrations and corresponding design/documentation updates. Verify stored results in SQL Developer rather than assuming an API response proves database state.

To seed development data after creating an admin:

```powershell
.\.venv\Scripts\python.exe backend\manage.py seed_demo
```

The seed command creates repeatable demo catalog and stock records. It is repeat-safe and should only be run in a development database.

## Running the Application

Start the Django server in one terminal:

```powershell
cd backend
..\.venv\Scripts\python.exe manage.py runserver
```

The backend normally runs at `http://127.0.0.1:8000`.

Start the Vite frontend in a second terminal:

```powershell
cd frontend
npm run dev
```

The frontend normally runs at `http://127.0.0.1:5173`. If a port is changed, update `CORS_ALLOWED_ORIGINS` and `VITE_API_BASE_URL` consistently.

Useful running URLs:

- frontend: `http://127.0.0.1:5173`
- Swagger UI: `http://127.0.0.1:8000/api/docs/`
- OpenAPI schema: `http://127.0.0.1:8000/api/schema/`
- protected health check: `http://127.0.0.1:8000/api/v1/health/`

The health endpoint requires a valid JWT.

## API Documentation

The live Swagger UI and generated OpenAPI schema are available while Django is running:

- Swagger UI: `http://127.0.0.1:8000/api/docs/`
- OpenAPI JSON/YAML source: `http://127.0.0.1:8000/api/schema/`
- exported YAML: [docs/api/openapi.yml](docs/api/openapi.yml)
- Postman collection: [docs/api/postman_collection.json](docs/api/postman_collection.json)

Import the collection into Postman and set `baseUrl` to `http://127.0.0.1:8000`. Login first; the collection stores access and refresh tokens in local collection variables.

Main route groups:

| Route | Purpose |
|---|---|
| `/api/v1/auth/*` | login, refresh, logout, current user, password |
| `/api/v1/users/*` | admin user management |
| `/api/v1/categories/*` | category CRUD with admin writes |
| `/api/v1/products/*` | product CRUD with admin writes |
| `/api/v1/suppliers/*` | supplier CRUD with admin writes |
| `/api/v1/purchase-orders/*` | purchase orders and lifecycle actions |
| `/api/v1/stock/*` | receipts, issues, adjustments, documents, and ledger |
| `/api/v1/products/{id}/history/` | product stock history |
| `/api/v1/products/{id}/serials/` | serial numbers for a product |
| `/api/v1/dashboard/*` | dashboard widgets |
| `/api/v1/reports/*` | stock and low-stock reports |

Example login request:

```http
POST /api/v1/auth/login/
Content-Type: application/json

{
  "username": "admin",
  "password": "<local-password>"
}
```

Example protected request:

```http
GET /api/v1/dashboard/summary/
Authorization: Bearer <access-token>
```

Protected API responses use:

```json
{
  "code": "permission_denied",
  "message": "You do not have permission to perform this action.",
  "details": {}
}
```

Missing or invalid credentials return `401`; authenticated users without the required role normally return `403`; validation and business-rule failures use `400` or `409` according to the endpoint contract.

To regenerate API artifacts from the repository root:

```powershell
.\.venv\Scripts\python.exe backend\manage.py spectacular --file docs\api\openapi.yml
.\.venv\Scripts\python.exe scripts\export_postman.py
```

## Testing

### Backend

Run Django checks and the Oracle-backed test suite from the repository root:

```powershell
.\.venv\Scripts\python.exe backend\manage.py check
.\.venv\Scripts\python.exe backend\manage.py makemigrations --check --dry-run
.\.venv\Scripts\python.exe backend\manage.py test
```

Run a focused test area from `backend/`:

```powershell
cd backend
..\.venv\Scripts\python.exe manage.py test apps.accounts.tests.test_permission_matrix apps.inventory.tests.test_services
```

Django tests use Oracle test objects and require the application schema to have test-run privileges. They do not use SQLite.

Stock cache verification:

```powershell
cd backend
..\.venv\Scripts\python.exe manage.py verify_stock
```

Use `--repair` only after verifying that mismatches should be rebuilt from the ledger:

```powershell
..\.venv\Scripts\python.exe manage.py verify_stock --repair
```

Do not run tests or verification against an unknown or production database.

### Frontend

From `frontend/`:

```powershell
npm run typecheck
npm run lint
npm test -- --run
npm run build
```

The frontend test suite uses Vitest and React Testing Library.

## Authentication and Authorization

Django uses JWT access and refresh tokens through Simple JWT:

- access token lifetime: 15 minutes;
- refresh token lifetime: 1 day;
- refresh rotation is enabled;
- rotated refresh tokens are blacklisted;
- protected requests use `Authorization: Bearer <access-token>`.

The login and refresh endpoints are public. Other API routes require an authenticated active user unless an endpoint has an explicit admin-only permission class.

The React access token is held in memory. The refresh token is stored by browser storage policy: the login page can choose local or session storage, and logout removes it. Login and refresh responses update the token pair, while an expired access token triggers one refresh attempt and retry.

The user roles are `ADMIN` and `STOREKEEPER`, stored on the custom user model. Frontend guards improve navigation but do not replace backend role checks.

## Backup and Data Management

SHARK is local-development software backed by Oracle. Oracle Data Pump schema backup and restore procedures are documented in [docs/RUNBOOK.md](docs/RUNBOOK.md).

Create the database-server directory object through `scripts/oracle/02_backup_directory.sql` with a DBA or appropriately privileged account.

Create a schema backup from the repository root:

```cmd
scripts\backup_shark.cmd SCHEMA=SHARK USER=SHARK CONNECT=localhost:1521/FREEPDB1 DIRECTORY=SHARK_BACKUPS DUMP_PATH=C:\Oracle\backups\SHARK
```

The backup script prompts securely for the database password and keeps the newest seven dump sets.

Restore is destructive. Stop application writes, create a fresh backup, and confirm the target PDB and schema before running:

```cmd
scripts\restore_shark.cmd DUMPFILE=SHARK_20261217_120000.dmp SCHEMA=SHARK SOURCE_SCHEMA=SHARK USER=SHARK CONNECT=localhost:1521/FREEPDB1 DIRECTORY=SHARK_BACKUPS DUMP_PATH=C:\Oracle\backups\SHARK --confirm
```

After restore, verify table objects and row counts in SQL Developer, run `verify_stock`, and restart Django and Vite only after the expected state is confirmed.

## Implementation Status

The repository contains implemented frontend and backend modules for:

- authentication and user management;
- categories, suppliers, and products;
- purchase orders and receiving;
- stock issue, adjustment, documents, and ledger history;
- serialized product records and serial-number workflows;
- low-stock and out-of-stock indicators;
- dashboard widgets;
- stock-on-hand and low-stock reports;
- CSV exports for report views;
- Oracle test and integrity commands;
- OpenAPI and Postman exports;
- Oracle Data Pump backup and restore tooling.

The implementation may be incomplete relative to broad future ideas, but this README documents behavior present in the current source tree rather than planned-only work.

## Known Limitations

- the project serves one warehouse or store only;
- no customer, sales, invoice, payment, revenue, or profit module exists;
- product variants are not modeled; use one product record per model or configuration;
- categories are flat;
- stock changes are append-only and cannot be reversed or edited;
- there is no Docker deployment workflow;
- Oracle must be installed and reachable locally or through the configured host;
- report export behavior should be verified against the live API and exported OpenAPI/Postman definitions;
- backup and restore require Oracle Data Pump utilities, database-server directory configuration, and a controlled maintenance window;
- the refresh-token browser-storage behavior should not be changed casually from its local/session storage policy;
- the requested separate implementation-progress and frontend-plan filenames were not present as of this review, so status was derived from source code and the available architecture/design documents.

## Future Improvements

The following are not currently documented as implemented features and should not be assumed available:

- stocktake workflow;
- barcode scanning;
- supplier portal;
- batch and expiry tracking;
- additional movement analytics or valuation reporting;
- change history for products and users;
- POS, customer, invoice, and payment workflows;
- multi-currency, multiple warehouses, and transfers.
