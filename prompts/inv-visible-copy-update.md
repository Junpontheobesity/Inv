# Update remaining visible product branding to Inv

## Goal

Finish the user-facing brand rename by changing remaining application copy and API display titles from SHARK to Inv. The README and documentation wording has already been updated. Preserve technical identifiers and all runtime behavior.

## Skills and design docs read

- `AGENTS.md` (provided in the session)
- `docs/DESIGN.md`
- `docs/ARCHITECTURE.md`
- `docs/api/README.md`
- No applicable implementation skill is installed in the repository `.agents/skills/` folder.

## Existing code inspected

- `frontend/index.html`: browser title still says `SHARK — Inventory Management`; favicon already points to `/inv-icon.svg`.
- `frontend/src/features/auth/pages/LoginPage.tsx`: `san.gif` alt text, login supporting text, and footer still say SHARK.
- `frontend/src/features/products/pages/ProductFormPage.tsx`: product-pricing note still names SHARK.
- `backend/config/settings/base.py`: drf-spectacular API title still says `SHARK API`.
- `docs/api/openapi.yml`, `docs/api/postman_collection.json`, and `scripts/export_postman.py`: exported and generated API collection titles still say `SHARK API`.
- Earlier search found SHARK in Oracle schema and backup values, internal package/component names, storage/event keys, seed identifiers, and test fixture data; preserve these.

## Decisions and assumptions

- Change visible product wording to `Inv`, including the page title `Inv — Inventory Management`, login copy, relevant product-form help text, and API documentation title `Inv API`.
- Keep the existing supplied Inv logo and icon usage, layout, and color tokens unchanged.
- Keep the `san.gif` asset; update only its alt description so it names Inv rather than SHARK.
- Update Django API title, checked-in OpenAPI/Postman title metadata, and the Postman exporter so regenerated artifacts stay aligned.
- Preserve behavior, route names, response schemas, Oracle/schema identities, environment and storage keys, event names, file/folder names, internal Python/TypeScript symbols, seed tags, and test fixture data.

## Files likely to change

- `frontend/index.html`
- `frontend/src/features/auth/pages/LoginPage.tsx`
- `frontend/src/features/products/pages/ProductFormPage.tsx`
- `backend/config/settings/base.py`
- `docs/api/openapi.yml`
- `docs/api/postman_collection.json`
- `scripts/export_postman.py`
- Tests only if they assert visible brand copy or API title.

## Business rules

No inventory, purchasing, authentication, authorization, API route, or data behavior changes. Preserve approved business rules and response contracts.

## Security

Do not access or edit `.env`, tokens, credentials, or secret settings. Preserve all current schema safeguards and secret-handling behavior.

## Acceptance criteria

- Browser tab title reads `Inv — Inventory Management`.
- Remaining visible UI copy names Inv, including login and product-form copy; `san.gif` remains in use.
- Swagger/OpenAPI and Postman display `Inv API`, and exporter output uses the same title.
- Oracle schema/user values, technical identifiers, internal names, and behavior remain unchanged.
- Existing Inv logos, sidebar, and theme styling remain intact.

## Checks

From `frontend/`:

- `npm run typecheck`
- `npm run lint`
- `npm test -- --run`
- `npm run build`

From the repository root:

- `python backend/manage.py check`
- `git diff --check`
- Search source/docs and review remaining SHARK hits as intentional technical identifiers, test data, or protected names.

## Manual verification

1. Open the login page and verify the browser title and all visible copy use Inv; confirm the Inv logo and `san.gif` remain visible.
2. Open a product form and confirm its pricing note uses Inv.
3. Open `/api/docs/` and confirm the page title shows `Inv API`.
4. Regenerate the Postman collection and verify its collection title is `Inv API` without changing routes or request definitions.
5. Confirm technical schema and script names remain unchanged.
