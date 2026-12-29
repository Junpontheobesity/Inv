# Implementation prompt: Rename visible app branding to Inv

## Goal

Finish the user-requested visible rename from SHARK to Inv without changing application identity, data, behavior, or project structure. Update user-facing titles and wording, the browser tab title, favicon reference, README and documentation (including `STUDY-GUIDE.md` and `CODE-WALKTHROUGH.md`), and the API documentation title.

## Skills and design documents read

- Repository workflow and constraints: `AGENTS.md`
- `docs/ARCHITECTURE.md`
- `docs/DESIGN.md`
- `docs/UI-GUIDELINES.md`
- `docs/api/README.md`
- `README.md`, `docs/RUNBOOK.md`, `docs/STUDY-GUIDE.md`, and `docs/CODE-WALKTHROUGH.md`
- Brainstorming and `using-superpowers` workflow skills
- No applicable implementation skill was found in `.agents/skills/`; the change is a bounded brand-copy/documentation update.

## Existing code and worktree inspected

- Frontend title and favicon link: `frontend/index.html`
- Login brand and copy: `frontend/src/features/auth/pages/LoginPage.tsx`
- Sidebar and mobile/topbar brand: `frontend/src/layouts/Sidebar.tsx`, `frontend/src/layouts/TopBar.tsx`
- Not-found brand mark: `frontend/src/app/NotFoundPage.tsx`
- Product-form informational copy: `frontend/src/features/products/pages/ProductFormPage.tsx`
- Existing Inv logo assets and references: `frontend/public/inv-icon.svg`, `frontend/public/inv-logo.svg`
- Current API title and exported API artifacts: `backend/config/settings/base.py`, `docs/api/openapi.yml`, `docs/api/postman_collection.json`, `scripts/export_postman.py`
- Root/frontend READMEs, agent guidance, architecture/design/UI/runbook docs, study guide, and code walkthrough
- Existing tests and the existing prompt `prompts/inv-branding.md`

The current worktree already contains user changes, including some Inv logo/text integrations, UI theme work, and untracked documentation/assets. Preserve all of those edits. Do not revert unrelated theme or inventory changes.

## Decisions and approaches

1. **Copy/docs plus favicon only:** keep the old in-app mark. This is the narrowest approach, but would leave the supplied Inv logo unused in some visible brand placements.
2. **Use supplied Inv assets consistently at visible brand placements (selected):** retain the existing Inv icon/logo references in the favicon, login, sidebar, topbar, and not-found screen; update remaining product branding text and docs. Do not change palette/tokens, SVG contents, asset paths/names, or layout.

The selected approach follows the user’s requested scope and the supplied assets already present in the worktree. The broader palette changes and asset/file renames described by `prompts/inv-branding.md` are excluded.

## Scope and assumptions

- Update remaining visible references to the product name to `Inv`, including login copy, browser title, and API docs title.
- Update product-brand wording in README/docs while retaining literal `SHARK` values where they identify the existing Oracle schema/user, Data Pump objects, SQL scripts, or paths.
- Keep supplied assets at their current paths (`/inv-icon.svg`, `/inv-logo.svg`) and leave their SVG contents unchanged.
- Update the API title string in Django settings and the checked-in OpenAPI/Postman titles; update the Postman exporter title so regenerated output stays consistent.
- Preserve internal symbol and file names such as `SharkLogoMark`; update tests only when they assert visible brand copy.
- Do not modify generated `frontend/dist` files or ignored local files.
- Use a new branch named `branding/rename-to-inv`, based on current branch `redesign/v3`, carrying the current uncommitted changes without committing them.

## Protected identifiers and non-goals

Do not rename or alter:

- Oracle schema/database user `SHARK`, `SHARK_BACKUPS`, tables, sequences, migrations, database objects, or SQL identifiers.
- Environment variable names or local `.env` values.
- Browser storage keys `shark.refreshToken` and `shark.desktop-sidebar.collapsed`, or event name `shark:auth-logout`.
- Seed tag `SHARK_SEED_V2`.
- Existing file/folder names, including the repository folder, scripts, and `SharkLogoMark` component/test files.
- Routes, API response schemas, authorization, business rules, token behavior, stock behavior, theme tokens, colors, or layout.

No database schema or stored data is changed. No migration, API route, response shape, role policy, or business rule changes are in scope.

## Files likely to change

- Frontend visible copy/title where SHARK remains: `frontend/index.html`, `frontend/src/features/auth/pages/LoginPage.tsx`, and `frontend/src/features/products/pages/ProductFormPage.tsx`. Preserve the already-applied Inv artwork/wordmarks in login, navigation, topbar, and not-found screen.
- Brand prose and headings: `AGENTS.md`, `README.md`, `frontend/README.md`, `docs/ARCHITECTURE.md`, `docs/CODE-WALKTHROUGH.md`, `docs/DESIGN.md`, `docs/RUNBOOK.md`, `docs/STUDY-GUIDE.md`, and `docs/UI-GUIDELINES.md`. Keep protected schema/path examples intact.
- API titles: `backend/config/settings/base.py`, `docs/api/README.md`, `docs/api/openapi.yml`, `docs/api/postman_collection.json`, and `scripts/export_postman.py`.
- Developer-facing package docstrings/CLI help may be updated only where the text names the product; preserve test fixture data and identifiers.
- Create this implementation prompt; do not overwrite `prompts/inv-branding.md`.

## Business and security requirements

- No inventory, purchasing, authentication, or authorization behavior changes.
- No role permissions or endpoints change.
- Do not expose or modify secrets. Do not read or change the local `.env`.
- Preserve Oracle compatibility and all database identities/schema.

## Acceptance criteria

- Remaining visible product branding reads `Inv`; browser tab reads `Inv — Inventory Management`.
- Favicon continues to use the existing Inv icon asset; supplied Inv logo artwork and references remain intact.
- Login and sidebar/topbar brand text and logo marks are consistent with Inv.
- API docs display `Inv API` in Django Swagger/OpenAPI, exported OpenAPI YAML, and Postman collection; the exporter emits the same title.
- Product-brand prose in the requested README/docs is updated, while all protected schema/user/table/sequence/migration/environment/storage/file/folder identifiers remain unchanged.
- No unrelated worktree changes are reverted or reformatted.

## Checks

From `frontend/`:

- `npm run typecheck`
- `npm run lint`
- `npm test -- --run`
- `npm run build`

From the repository root:

- `.\.venv\Scripts\python.exe backend\manage.py check`
- `git diff --check`
- Re-scan source/docs case-insensitively and verify that remaining SHARK matches are only protected identifiers, internal names, test fixtures, local/ignored artifacts, or intentionally retained references.

Do not run migrations or database-backed tests; this change does not touch models or data.

## Manual verification

1. Start the frontend and backend dev servers and open `/login`; confirm the Inv logo and copy appear.
2. Sign in and inspect the desktop sidebar, mobile drawer, and topbar; confirm Inv branding remains intact.
3. Confirm the browser tab title and favicon use Inv.
4. Open `/api/docs/` and confirm the API title reads `Inv API`.
5. Review the README and named docs, confirming product wording changed while Oracle schema, script, path, and storage identifiers remain unchanged.
6. Watch both server terminals for errors.
