# Inv brand asset integration and color alignment

## Goal

Apply the supplied Inv brand assets and align existing brand-colored frontend elements with the logo palette (`#0f172a`, `#1d4ed8`) without redesigning screens or changing semantic status colors. Keep `frontend/public/san.gif` unchanged.

## Skills and design docs read

- `docs/DESIGN.md` (authoritative tokens and product rules)
- `docs/api/README.md` (checked per repository workflow; no API changes)
- `docs/ARCHITECTURE.md`
- `docs/UI-GUIDELINES.md`
- No applicable frontend skill is installed in the repository `.agents/skills/` folder.

## Existing code inspected

- `frontend/public/`: logo assets currently appear as `inv-logo.svg.svg` and `inv-icon.svg.svg`, alongside `favicon.svg` and `san.gif`.
- `frontend/index.html`: favicon currently references `/favicon.svg`.
- `frontend/src/features/auth/pages/LoginPage.tsx`: current SHARK mark and text in login card.
- `frontend/src/layouts/Sidebar.tsx`: expanded, collapsed, and drawer brand headers currently use the SHARK mark.
- `frontend/src/index.css`: primary/accent tokens remain forest green; sidebar token remains charcoal; status tokens are separate.
- `frontend/src/layouts/TopBar.tsx`, `frontend/src/app/NotFoundPage.tsx`, and `frontend/src/components/shared/SharkLogoMark.tsx`: additional legacy SHARK-mark uses to review for brand consistency.
- Dashboard category chart palette: multiple colors are used to distinguish data categories; preserve these as data-series colors.
- `frontend/package.json`: test script is Vitest.

## Decisions and assumptions

- Use the supplied SVG contents unchanged. Correct the doubled `.svg.svg` filenames to `inv-logo.svg` and `inv-icon.svg` so the paths requested by the user exist.
- Point the favicon directly to `/inv-icon.svg`.
- Show `/inv-logo.svg` on the existing light login surface, at natural aspect ratio, with `alt="Inv"`; preserve `san.gif` and the rest of login layout.
- On the `#0f172a` sidebar, show `/inv-icon.svg` in a small white rounded box with the text `Inv` in white beside it. In collapsed desktop state, show only the boxed icon. Apply the brand consistently in the mobile drawer header.
- Update only non-semantic brand tokens/usages to the existing brand palette: dark `#0f172a` and blue `#1d4ed8`, using tokens rather than new scattered literals where possible. Keep success, warning, danger, inventory-status, and PO-status colors intact.
- Remove or replace remaining SHARK logo marks wherever they are used as product branding, while leaving unrelated wording and behavior unchanged.

## Files likely to change

- `frontend/public/inv-logo.svg.svg` (rename only)
- `frontend/public/inv-icon.svg.svg` (rename only)
- `frontend/public/favicon.svg` (remove from active branding only if no longer referenced; do not edit supplied SVG artwork)
- `frontend/index.html`
- `frontend/src/index.css`
- `frontend/src/features/auth/pages/LoginPage.tsx`
- `frontend/src/layouts/Sidebar.tsx`
- Potentially `frontend/src/layouts/TopBar.tsx` and `frontend/src/app/NotFoundPage.tsx` if their existing logo marks remain visible as brand elements.
- Existing branding tests, if needed.

## Implementation requirements

- Preserve supplied SVG aspect ratios; use `<img>` with explicit responsive dimensions and `width: auto`/object-contain behavior.
- Every rendered logo image must have `alt="Inv"` (decorative duplicate images may be hidden from assistive technology only when an equivalent adjacent accessible label exists).
- The login logo must remain on a light background.
- Sidebar background must use `#0f172a`; the icon must sit in a compact white rounded box; expanded/drawer sidebar text reads `Inv` in white; collapsed sidebar contains only the boxed icon.
- Map generic brand tokens (primary, accent, focus ring, and related hover/subtle variants) to the provided blue palette where appropriate, and align sidebar brand tokens to `#0f172a`. Keep semantic status tokens unchanged.
- Do not change chart category series colors, layout, typography, content, routes, API contracts, business behavior, or `san.gif`.
- Add focused test coverage for sidebar/logo rendering only if existing tests do not already cover it.

## Business rules

No API, data, permissions, or stock behavior changes. Preserve all approved design and business rules.

## Security

No authentication or authorization behavior changes. No secrets or external dependencies.

## Acceptance criteria

- Favicon resolves to `/inv-icon.svg`.
- Login displays the supplied `inv-logo.svg` on a light background with preserved aspect ratio and `alt="Inv"`.
- Expanded and drawer sidebar show the boxed icon and white `Inv`; collapsed desktop sidebar shows only the boxed icon.
- Brand styling uses the logo palette and existing theme tokens; semantic status colors remain unchanged.
- `san.gif` remains present and is still used on login.
- No supplied SVG contents are edited.

## Checks

- From `frontend/`: `npm test -- --run`, `npm run typecheck`, and `npm run lint`.

## Manual verification

1. Run the frontend dev server and open the login page. Confirm `Inv` logo appears on the light login panel, the image is not stretched, and the existing `san.gif` remains visible.
2. Sign in and confirm the expanded sidebar has a dark `#0f172a` surface, white boxed icon, and white `Inv` label.
3. Collapse the desktop sidebar and confirm only the boxed icon is shown.
4. At a mobile viewport, open the navigation drawer and confirm the boxed icon and `Inv` label.
5. Check a page with success, warning, and danger statuses and confirm their colors are unchanged.
6. Watch both Django and frontend terminals for errors while exercising the UI.
