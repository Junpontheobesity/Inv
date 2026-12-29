# Update product branding in README and related documentation

## Goal

Update user-facing product-name references from SHARK to Inv in the root README and related project documentation so the newest product name is consistent. Preserve literal SHARK values that are technical identifiers or describe the existing Oracle schema, script names, paths, environment values, or internal symbols.

## Skills and design documents read

- `AGENTS.md` (provided in the session)
- `docs/DESIGN.md`
- `docs/ARCHITECTURE.md`
- `docs/api/README.md`
- No applicable documentation skill is installed in the repository `.agents/skills/` folder.

## Existing files and references inspected

- `README.md`: product headings/prose, project tree label, and Oracle setup/backup instructions.
- `frontend/README.md`: product heading.
- `docs/ARCHITECTURE.md`: product heading and description.
- `docs/DESIGN.md`: product heading, product description, and architecture/design wording.
- `docs/UI-GUIDELINES.md`: product references throughout design principles.
- `docs/STUDY-GUIDE.md` and `docs/CODE-WALKTHROUGH.md`: user-facing product wording.
- `docs/RUNBOOK.md`: product prose mixed with literal Oracle schema, Data Pump, and script identifiers.
- `docs/api/README.md`: generated API artifact documentation heading.
- `AGENTS.md`: product definition and workflow text.
- Other `SHARK` matches occur in Oracle usernames/schema/backup identifiers, script/path names, code symbols, storage/event keys, test fixtures, and API title/copy. These require separate technical or application-copy scope and are not part of this docs-focused change unless they are documentation prose.

## Decisions and assumptions

- Replace product-name prose/headings with `Inv` in the root README and related documentation: `frontend/README.md`, `docs/ARCHITECTURE.md`, `docs/DESIGN.md`, `docs/UI-GUIDELINES.md`, `docs/STUDY-GUIDE.md`, `docs/CODE-WALKTHROUGH.md`, `docs/RUNBOOK.md`, `docs/api/README.md`, and `AGENTS.md`.
- Keep existing Oracle schema/user values (`SHARK`), backup directory and dump examples, script and folder names, route paths, environment/storage/event identifiers, code symbols, test fixtures, and quoted database identifiers unchanged.
- Preserve wording and business rules other than the product name. Do not change UI code, API metadata/artifacts, schema, routes, or runtime behavior in this documentation request.
- Preserve unrelated worktree changes and line endings where possible.

## Files likely to change

- `README.md`
- `frontend/README.md`
- `AGENTS.md`
- `docs/ARCHITECTURE.md`
- `docs/DESIGN.md`
- `docs/UI-GUIDELINES.md`
- `docs/STUDY-GUIDE.md`
- `docs/CODE-WALKTHROUGH.md`
- `docs/RUNBOOK.md`
- `docs/api/README.md`

## Business rules

This is a documentation-only rename. Preserve every approved business rule, permission, API contract, and Oracle schema detail.

## Security

Do not read or modify `.env` or credentials. Preserve secret-handling instructions and schema-targeting safeguards verbatim except for product-name prose outside literal identifiers.

## Acceptance criteria

- User-facing product-name references in the README and related documentation use `Inv`.
- Literal technical identifiers remain unchanged, including Oracle schema/user values, backup names, filenames, paths, environment variables, storage/event keys, and code symbols.
- Documentation content, links, business rules, and technical instructions remain accurate.
- No runtime files, API titles, generated API artifacts, database objects, or unrelated worktree changes are modified.

## Checks

- Search the scoped Markdown files case-insensitively for `SHARK` and review each remaining hit to confirm it is a protected identifier or intentional technical reference.
- Run `git diff --check`.
- No frontend/backend runtime checks are needed because the change is documentation-only.

## Manual review

1. Read the changed README and docs headings/prose and confirm the displayed product name is Inv.
2. Check Oracle setup and backup sections and confirm the schema, SQL script, directory, dump, and path examples still contain their existing technical names.
3. Confirm links and Markdown formatting remain intact.
