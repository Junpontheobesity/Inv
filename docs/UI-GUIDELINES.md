# Inv UI, Motion, and UX Guidelines

**Purpose:** Centralized quality guidelines for creating, modifying, reviewing, and integrating frontend components in Inv.

**Precedence:** [DESIGN.md](DESIGN.md) (v3 — Hybrid Slate & Green) is the single source of truth for design tokens (`IBM Plex Sans`, `IBM Plex Mono`, Slate & Green color palette, spacing, sizing, component standards), motion limits (`120–180ms` state transitions, `prefers-reduced-motion: reduce`), architecture, and business rules. If any guideline here conflicts with `docs/DESIGN.md`, `docs/DESIGN.md` wins.

**How to apply:** All 60 principles below are design guidance, not rigid bans. Never remove a useful element or break usability just to satisfy a checklist item. Every design decision should serve clarity, speed, or accuracy in inventory work.

---

## Section 1: UI Design Quality — 20 AI Design Slop Indicators

Keep Inv looking like an intentional, compact enterprise inventory application. Avoid generic AI-generated aesthetics and visual clutter.

### Typography & Text

1. **Avoid excessive tags and pills**
   - Reserve badges (`StatusBadge`) for meaningful statuses such as PO states (`DRAFT`, `ORDERED`, `PARTIALLY_RECEIVED`, `RECEIVED`, `CANCELLED`), stock health (`IN_STOCK`, `LOW_STOCK`, `OUT_OF_STOCK`), and user roles.
   - Render ordinary values (category names, suppliers, dates, plain counts) as normal text in tables and detail views.

2. **Avoid excessive italics**
   - Use italics sparingly; establish hierarchy with font weight, size, and Slate color tokens from `docs/DESIGN.md`.
   - Keep SKU codes, table cells, and empty-state notes upright for quick scanning.

3. **Avoid unnecessary decorative serif fonts**
   - Stick strictly to the self-hosted `IBM Plex Sans` and `IBM Plex Mono` fonts defined in `docs/DESIGN.md`.
   - Do not introduce decorative or serif fonts on headings, empty states, or login screens.

4. **Avoid negative letter spacing**
   - Keep letter spacing natural and readable across page titles, KPI numbers, and table headers.
   - Do not apply aggressive negative tracking to make headings look stylized.

5. **Avoid overly detailed UI**
   - Show only the fields needed to act (e.g., on the low-stock table: SKU, product, on hand, reorder level, on order).
   - Remove redundant helper blurbs, decorative icons, or secondary metadata that slows down warehouse scanning.

6. **Avoid verbose and redundant text**
   - Keep labels, tooltips, confirmations, and toasts concise and direct (e.g., `"Receipt posted"` instead of repeating PO details already on screen).
   - Do not duplicate the page title inside a card subtitle or alert banner.

### Layout & Visual Structure

7. **Use color shades and opacity intentionally**
   - Use only the approved Slate & Green and semantic status tokens from `docs/DESIGN.md`.
   - Avoid random translucent overlays, frosted-glass haze, or ad-hoc color variations that weaken contrast.

8. **Avoid excessive bordered containers**
   - Not every form group or metric row needs its own bordered card.
   - Use spacing, alignment, and subtle canvas-to-surface contrast (`#F1F5F9` canvas vs `#FFFFFF` cards with `#E2E8F0` borders and `#F8FAFC` table headers) to separate sections; avoid nested cards inside cards.

9. **Avoid overly detailed diagrams**
   - Keep dashboard charts (stock movement, value by category) simple and task-focused using clean axes and direct labels.
   - Omit decorative gridlines, drop shadows, or extra chart series that do not answer an inventory question.

10. **Avoid overusing dividers**
    - Do not place horizontal or vertical rules between every list row, filter control, or form field.
    - Prefer consistent whitespace and column alignment; keep dividers for clear table rows or major section breaks.

### Visual Design Patterns

11. **Avoid unnecessary code breadcrumbs**
    - Do not show developer paths, internal identifiers, or component names in the UI.
    - Topbar breadcrumbs should reflect real user navigation only (e.g., `Purchase Orders / PO-00012 / Receive`).

12. **Avoid unnecessary section numbering**
    - Do not number ordinary dashboard widgets, catalog sections, or settings panels.
    - Use numbers only for genuinely sequential workflows where order matters.

13. **Avoid unnecessary eyebrow headings**
    - Do not put small uppercase labels above every heading or card title.
    - Use direct section headings (`Low stock`, `Open purchase orders`, `Recent activity`) when the heading already communicates the content.

14. **Avoid unnecessary dithering**
    - Avoid noisy textures, artificial grain, or dithered backgrounds on tables, sidebars, or cards.
    - Keep surfaces flat, crisp, and clean.

15. **Avoid ASCII art as UI decoration**
    - Use proper icons, `SharkLogoMark`, Recharts visualizations, or shadcn/ui components.
    - Do not use text characters as arrows, dividers, or visual placeholders.

16. **Avoid excessive squircles**
    - Use the existing Inv border-radius scale consistently across buttons, inputs, dialogs, and cards.
    - Avoid heavily rounded pill shapes on large containers or data cards.

17. **Avoid excessive monospace fonts**
    - Reserve `IBM Plex Mono` for SKUs, PO/document numbers, and serials as specified in `docs/DESIGN.md`.
    - Use `IBM Plex Sans` with `tabular-nums` for money, counts, labels, navigation, descriptions, and body copy.

18. **Avoid excessive ALL-CAPS subtitles**
    - Prefer sentence case or title case for headings, descriptions, and button labels.
    - Reserve short uppercase styling for compact table column labels, sidebar group labels, or status codes where readability stays high.

19. **Avoid unnecessary gradient backgrounds**
    - Use clean, solid surfaces across the dashboard, auth card, and sidebars.
    - Avoid decorative AI-style background gradients on KPI cards, headers, or callouts.

20. **Avoid periods in UI titles**
    - Keep page titles, card titles, dialog headers, and empty-state titles free of trailing periods (e.g., `No open purchase orders`).
    - Use normal punctuation only in sentences and body descriptions.

### Inv Alignment

For all exact typography, color, contrast, layout, and component specifications, follow [DESIGN.md — Visual design system (v3)](DESIGN.md#visual-design-system-v3--hybrid-slate--green) and the existing shared components (`DataTable`, `FilterBar`, `FormField`, `StatusBadge`, `ConfirmDialog`, `PageHeader`, `StatCard`, `DashboardWidget`, `ProductPicker`, `LineItemsEditor`).

---

## Section 2: Motion & Animation Quality — 20 Principles

Adapt these 20 motion principles to Inv's approved constraint in `docs/DESIGN.md`: **crisp `120–180ms` state transitions only**, with **`prefers-reduced-motion: reduce` disabling animations**. Favor compositor-only properties (`transform`, `opacity`) and skip motion on high-frequency data entry. Where a principle's typical web value exceeds `180ms`, clamp it to `150–180ms` unless `docs/DESIGN.md` is updated.

1. **Ease-out for entrances**
   - Use ease-out curves when dialogs, popovers, drawers, or toast notifications enter so they settle promptly under the user's cursor.
   - Example: opening the mobile navigation drawer or a `ConfirmDialog` starts briskly and lands cleanly without overshoot.

2. **Dropdowns at 150–250ms**
   - Keep dropdown menus, `ProductPicker` lists, and select menus responsive.
   - Inv adaptation: stay within `150–180ms` to match `docs/DESIGN.md`'s approved timing ceiling.

3. **Stagger list rows by 30ms**
   - If used for initial reveal of short, bounded lists (e.g., dashboard quick actions or small summary cards), cap total stagger tightly and never delay interactive access.
   - Avoid staggering large `DataTable` pages (products, stock ledger) where users scan immediately.

4. **Scale to 0.97 on press**
   - Subtle press feedback (`scale(0.97)`) works well on primary buttons and icon triggers so warehouse clicks feel acknowledged.
   - Keep it fast and restrained on high-frequency row actions.

5. **Stretch moving knobs 12%**
   - Relevant only if building custom toggle switches or range sliders; standard shadcn/ui switches should keep default accessible behavior.
   - Do not add custom squash-and-stretch to inventory controls where it distracts from form entry.

6. **Stagger as details settle**
   - Use slight sequencing only when revealing secondary detail inside a modal or panel, keeping total duration inside `180ms`.
   - Do not delay primary figures (on-hand quantity, PO status) behind secondary animations.

7. **Arcs for object movement**
   - Reserve curved motion paths for spatial transitions where an element genuinely travels across the viewport.
   - Inv's CRUD tables and stock forms rarely need arc movement; keep them crisp and linear/direct.

8. **Pulse to confirm success**
   - Use a brief, subtle pulse or check state on a completed action (e.g., confirming a posted receipt, issue, or saved category) paired with a toast.
   - Never run continuous looping pulses on normal inventory badges or alerts.

9. **Ease-in-out for moves**
   - Use ease-in-out when an existing element repositions between two visible states, such as the desktop sidebar collapsing between expanded width and icon rail.

10. **Start popovers at 0.95**
    - Scale popovers, dropdown menus, and action menus up slightly from `0.95` with an opacity fade so they feel anchored rather than blinking in.

11. **Enter from the trigger**
    - Set `transform-origin` so `ProductPicker` popovers, row action menus, and tooltips appear to expand from the button or input that opened them.

12. **Exit to the trigger**
    - Reverse the origin on close so menus and dialogs collapse cleanly back toward their trigger, preserving spatial context.

13. **No bounce on everyday UI**
    - Enterprise inventory software should feel precise and calm.
    - Avoid springy bounce on navigation, modals, table filters, PO actions, and stock forms.

14. **Don't tween while held**
    - When dragging or resizing (e.g., a mobile drawer swipe or scrollable panel), track input directly without fighting the pointer via a transition.

15. **Make exits 20% shorter**
    - Dismissing dialogs, menus, or toasts should feel faster than opening them (e.g., `150ms` enter / `120ms` exit), getting out of the user's way immediately.

16. **Overlap old & new states**
    - Briefly crossfade when switching states inside a fixed area (e.g., dashboard date range switch or `StatusBadge` update) so the UI never flashes empty white space.

17. **Masks for reveals & colour**
    - Use clean `clip-path` or overflow masks where needed for reveals (such as progress bars on PO received quantities) instead of animating layout-thrashing width/height/top/left properties.

18. **Crossfade icons + blur**
    - Crossfade swap icons cleanly on stateful buttons (e.g., sidebar collapse toggle, copy SKU, submit loading checkmark).
    - Keep any blur subtle or omit it where `docs/DESIGN.md` prefers zero blur haze and crisp rendering.

19. **Rubber band past bounds**
    - Primarily relevant for touch/mobile drawer edges or scrollable lists; do not add exaggerated overscroll effects on desktop tables or forms.

20. **Reuse the same layoutId**
    - For shared-element transitions such as an active sidebar indicator or segmented date-range selector (`7 / 30 / 90 days`), reuse a single shared layout indicator so it glides smoothly between options rather than remounting.

---

## Section 3: UX Laws & Psychology — 20 Principles

Apply these 20 principles to make Inv fast, predictable, and error-resistant for both Admin and Storekeeper workflows.

1. **Aesthetic-usability effect**
   - A clean, consistent, well-aligned interface feels easier to trust—critical for stock counts and ledger records where users must rely on the data.

2. **Law of proximity**
   - Group related controls together (e.g., search + category + low-stock filter inside `FilterBar`; product + quantity + serials inside each `LineItemsEditor` row).

3. **Von Restorff effect**
   - Reserve strong visual emphasis for the single primary action per screen (`Receive Stock`, `Post Issue`, `New Purchase Order`) and critical alerts (out of stock, overdue PO).

4. **Zeigarnik effect**
   - Surface incomplete work clearly: `DRAFT` and `PARTIALLY_RECEIVED` purchase orders show received vs. ordered progress so staff immediately see what remains to be received or closed.

5. **Tesler's law**
   - Absorb complexity in the backend and shared components rather than pushing it onto users (e.g., auto-generating `po_number`, `doc_number`, and `request_key`, and computing adjustment diffs from counted quantity).

6. **Law of Prägnanz**
   - Keep layouts and dashboard charts simple and easy to parse at a glance—avoid ornamental shapes or unnecessary multi-axis visuals.

7. **Serial position effect**
   - Place the most important items at the start and end of groups (e.g., primary workflow links in the top sidebar groups, account menu and logout anchored at the top-right utility bar; primary submit button consistently anchored in forms).

8. **Progressive disclosure**
   - Keep list views compact and scannable; reveal detailed history, notes, line breakdowns, and serial inputs on detail pages, drawers, or when a product has `tracks_serial` enabled.

9. **Law of common region**
   - Use subtle surfaces, whitespace, or a single border to group related items (e.g., KPI card, filter bar, PO header summary) without wrapping every nested element in its own box.

10. **Goal-gradient effect**
    - Show clear progress during multi-step or partial workflows (e.g., PO line receipt progress `quantity_received / quantity_ordered`) so completion state is unmistakable.

11. **Law of similarity**
    - Keep styling consistent for items with the same role across all pages: every SKU uses `IBM Plex Mono`, every status uses `StatusBadge`, and every table uses `DataTable`.

12. **Recognition over recall**
    - Show searchable `ProductPicker` dropdowns with SKU + name + current stock, clear PO context during receiving, and explicit issue reason options (`SALE`, `DAMAGED_LOST`, `RETURN_TO_SUPPLIER`, `INTERNAL_USE`) instead of asking users to memorize codes.

13. **Pareto principle**
    - Optimize the 20% of workflows used 80% of the time: fast product lookup, low-stock filtering, PO receiving, issuing stock, and scanning recent activity.

14. **Occam's razor**
    - Choose the simplest UI that satisfies the business rule. If a flat list or dialog works (like categories and suppliers), do not add extra routes or wizards.

15. **Parkinson's law**
    - Prevent forms and workflows from sprawling—default sensible filters, limit form fields to what the API requires, and let storekeepers complete receipts and issues quickly with minimal clicks.

16. **Uniform connectedness**
    - Visually tie related states and actions together (e.g., clickable alert strip linking directly to the filtered low-stock product list or overdue POs; connecting a receipt document directly to its source PO).

17. **Paradox of the active user**
    - Users skip manuals and jump straight into tasks. Make labels, empty states, validation errors, and inline hints self-explanatory right where the user acts.

18. **Cognitive load**
    - Limit dense information per row and keep terminology consistent across backend, API, and UI (`on hand`, `reorder level`, `ordered`, `received`). Avoid mixing synonymous labels.

19. **Default effect**
    - Pre-fill safe, common defaults (e.g., dashboard range defaulting to a standard window, active products shown by default, sensible initial pagination) while requiring explicit confirmation for destructive or irreversible actions (adjustments, PO cancellation).

20. **Peak-end rule**
    - Make critical finishing moments clear and reassuring: posting a receipt, issue, or adjustment should end with an immediate confirmation state, updated stock numbers, and a clear link to the created stock document.

### Supplementary Recommendations

Additional practical heuristics useful for Inv (kept separate from the original 20 principles above):

- **Error prevention on irreversible actions:** Disable submit while in flight, show clear validation before submission, and use `ConfirmDialog` for admin-only PO cancellations and stock adjustments (ledger rows cannot be edited or deleted).
- **Keyboard and accessibility baseline:** Maintain logical tab order, visible green focus rings (`#166534` on light surfaces and `#22C55E` on the charcoal sidebar), proper form labels, and WCAG 2.1 AA contrast per `docs/DESIGN.md`.
- **Responsive clarity:** On tablet and mobile (`< 1024px`), collapse the sidebar into a drawer and keep primary actions and key table columns readable without trapping scroll.

---

## Section 4: Agent Review Requirements

Before implementing a new UI, redesigning an existing page, or integrating an external component:

1. Inspect the existing design tokens in `docs/DESIGN.md` and shared components in `frontend/src/components/`.
2. Identify visual inconsistencies, unnecessary decoration, or friction points against Sections 1–3.
3. Evaluate whether each visual or interactive element provides functional value.
4. Recommend improvements aligned with the existing Inv design system.
5. Explain clearly which elements should be removed, simplified, retained, or redesigned.
6. Present the proposed changes and affected files.
7. Wait for explicit approval before modifying code.
8. Implement in small, focused checkpoints without altering unrelated pages.
9. Verify responsive behavior, accessibility, tests, lint, typecheck, and build where appropriate.
