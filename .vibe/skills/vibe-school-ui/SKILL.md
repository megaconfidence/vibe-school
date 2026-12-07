---
name: vibe-school-ui
description: Load this skill before creating, editing, or reviewing any Astro page, layout, UI component, or stylesheet in vibe-school. Enforces Vibe School's Mistral paper-and-ink design system, shell IA, typography floor, and anti-clutter rules.
---

# Vibe School UI workflow

Read `DESIGN.md` at the repo root before making UI changes. It is the source of truth for tokens, typography, component classes, and shell architecture.

## Before writing UI code

1. Inspect `src/styles/main.css` and `src/layouts/Base.astro` and reuse what is there instead of inventing ad-hoc styles:
   - Surfaces: `.panel`, `.popover` (menus), `.panel-float` (anything else that floats), `.callout`, `.theme-banner`, `.sunset-bar` (signature moments only).
   - Controls: `.btn` with `.btn-primary` or `.btn-ghost` and `.btn-sm`, `.btn-md`, or `.btn-lg`; `.icon-btn`; `.menu-item`; `.field`; `.choice`.
   - Text: `.label`, `.chip`, `.back-link`, `.theme-link`.
   - Shell parts: `.site-header`, `.nav-link`, `.pass-trigger`, `.rail-link`, `.sync-strip`, `.footer-link`.
2. Style with the semantic tokens, never raw hex or Tailwind palettes: `--bg`, `--bg-raised`, `--bg-sunk`, `--text`, `--text-muted`, `--text-label`, `--hair`, `--hair-strong`, `--accent` (decorative only), `--accent-text` (orange text), `--accent-soft`, `--btn-bg`, `--btn-text`, `--btn-hover`, `--shadow-pop` (floating surfaces), `--prose-body`, `--prose-bullets`, `--radius` (10px), `--radius-sm` (6px), `--header-h` (4rem).
3. Check whether the feature belongs in an existing surface before adding a nav item:
   - The top bar keeps **3 items**: `Course`, `Exercises`, and the `Reference` menu (`#ref-menu`). Reference and tool pages go in that menu.
   - Pass, sync, preferences, certificate, and disenroll actions live in the **Vibe Pass popover** (`#pass-popover`), opened from `#header-progress`.
   - The footer stays **one calm row** of four links: `Docs`, `Discord`, `Feedback`, `About`. Never `Disenroll`.

## Hard rules (enforced by `src/lib/ui-guardrails.test.ts`)

The test reads every `.astro` file under `src/layouts/`, `src/components/`, and `src/pages/`, every `.css` file under `src/styles/`, and `public/school.js`, with comments ignored. The em dash check also reads the MDX under `src/content/`.

- **No micro-text:** no `text-xs`, no arbitrary size under `0.8rem` (`text-[0.75rem]`), no `text-[8px]` to `text-[11px]`, and no CSS `font-size` (or `font` shorthand) under `0.78rem` or `12px`. Body is 16px; hints and descriptions are `text-sm` (14px) or `text-[0.9375rem]` (15px); `.label` is 13px; only `.chip`, `.rail-mark`, `.copy-code`, and prose table headers sit on the `0.78rem` floor.
- **No left-border accents:** no `border-l`, `border-l-*`, or `border-s-*` utilities, no `border-left*` or `border-inline-start*` declarations (the prose `blockquote` is the one exception), and no `inset Npx 0 0` side-stripe shadows. Use soft washes (`--bg-sunk`, `--accent-soft`), crisp 1px full borders, or a 6px `--accent` square.
- **No Tailwind neutral palettes:** no `gray-*`, `stone-*`, `slate-*`, `zinc-*`, or `neutral-*` colour classes, and no `--color-gray-*` style variables. `dark:prose-invert` on `.prose` articles is fine.
- **Form controls:** every text `<input>`, `<select>`, and `<textarea>` has `.field`; `.choice` is only for selectable cards (`role="radio"` with `aria-checked`, or `aria-pressed`), never on a form control. Class strings kept in a frontmatter `const` count too.
- **No cramped grids:** no `grid-cols-5` or more equal columns; use `sm:grid-cols-2 lg:grid-cols-3` with comfortable padding (`p-5`).
- **Back links:** the `← Course` (or `← Exercises`) link at the top of a secondary page uses `.back-link`.
- **No em dashes** in rendered copy: not the character (U+2014), `&mdash;`, `&#8212;`, or `\u2014`.
- **Shell:** `Disenroll` appears only inside `#pass-popover`, and the footer links are exactly Docs, Discord, Feedback, and About.
- **Finish and continue:** lesson and exercise pages end with one `<FinishButton>`, run by `school.finishButton`: an empty box and **Mark complete**, then a checked box and **Next: X →** on the same spot. Reuse it for anything a learner finishes; never add a separate Mark complete button or link beside a Next button.
- **Let state speak:** a control's look and short label show what it does now (an empty box to tick off, a checked box with Next →). Don't add helper lines that explain how to use a control: nothing visible beside `FinishButton`'s control (only `.sr-only` parts), and no "Click again" style copy.

## Also follow (checked in review)

- Sentence case for every heading; short copy with no explainer filler.
- Light and dark parity: check both themes.
- No visitor/enrolled flash: use `.is-enrolled`, `enrolled:hidden`, and `hidden enrolled:block` so state resolves before first paint.
- Motion through the tokens and helpers listed in `DESIGN.md`, all off under `prefers-reduced-motion`.

## Verification checklist

Run these before finishing any UI change:

```bash
npx biome check --write .
npm run lint
npm test
npm run build
```

All tests (including `src/lib/ui-guardrails.test.ts`) must pass with 0 errors and 0 warnings.
