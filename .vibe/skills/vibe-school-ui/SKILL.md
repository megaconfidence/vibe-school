---
name: vibe-school-ui
description: Load this skill before creating, editing, or reviewing any Astro page, layout, UI component, or stylesheet in vibe-school. Enforces Vibe School's Mistral paper-and-ink design system, shell IA, typography floor, and anti-clutter rules.
---

# Vibe School UI workflow

Read `DESIGN.md` at the repo root before making UI changes. It is the source of truth for tokens, typography, component classes, and shell architecture.

## Before writing UI code

1. Inspect `src/styles/main.css` and `src/layouts/Base.astro` so you reuse existing primitives (`.panel`, `.popover`, `.field`, `.choice`, `.btn`, `.back-link`, `.callout`, `.theme-banner`, `.label`, `.chip`) instead of inventing ad-hoc styles.
2. Check whether the feature belongs in an existing surface before adding a new nav item:
   - Top bar stays at **3 items** (`Course`, `Exercises`, `Reference` dropdown). Put reference/tool links inside the `Reference` menu.
   - Account, pass, sync, trophy, and disenroll actions live in the top-right **Vibe Pass popover** (`#pass-popover`).
   - Footer stays a **single calm row** (`Docs`, `Discord`, `Feedback`, `About` — never `Disenroll`).

## Hard rules (enforced by `src/lib/ui-guardrails.test.ts`)

- **No micro-text:** never use `text-xs`, `text-[0.6*]`, `text-[0.7*]`, or CSS `font-size` below `0.78rem`. Body is `16px`, secondary/hints/descriptions are `text-sm` (`14px`) or `15px`.
- **No side-border accents on UI elements:** never use `border-l-2`, `border-left: ... var(--accent)`, or `box-shadow: inset Npx 0 0 var(--accent)` on rounded menus, banners, callouts, rail items, or error alerts. Use soft tints (`--bg-sunk`, `--accent-soft`), crisp 1px full borders, or a `6px` orange pixel square instead.
- **No cramped grids:** never put text cards in `grid-cols-5` or `grid-cols-6`; use 2–3 columns (`sm:grid-cols-2 lg:grid-cols-3`) with comfortable padding (`p-5`).
- **Use `.field` for inputs** (`<input>`, `<select>`, `<textarea>`) and `.choice` strictly for selectable radio/toggle cards.
- **Use `.back-link`** for the top `← Course` link on secondary pages.
- **No em dashes** (`—`) in UI copy; use sentence case for all headings and keep copy concise (cut explainer filler).
- **Light + dark parity:** use semantic CSS variables (`--bg`, `--bg-raised`, `--bg-sunk`, `--text`, `--text-muted`, `--hair`, `--accent`, `--accent-text`, `--accent-soft`), never hardcoded Tailwind gray/stone classes.
- **No visitor/enrolled flash:** use `.is-enrolled` / `enrolled:hidden` / `hidden enrolled:block` so state resolves before first paint.

## Verification checklist

Run these before finishing any UI change:

```bash
npx biome check --write .
npm run lint
npm test
npm run build
```

All tests (including `src/lib/ui-guardrails.test.ts`) must pass with 0 errors and 0 warnings.
