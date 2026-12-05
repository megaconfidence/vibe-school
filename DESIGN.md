# Vibe School design system

Visual, typographic, and information-architecture rules for every page and component in Vibe School. Follow this spec for every new screen, widget, or edit.

## Philosophy

- **Whitespace and hairlines over boxes.** Use spacing and 1px hairlines (`var(--hair)`) to structure pages. Reserve `.panel` for primary focal surfaces (popovers, the Vibe launch card, the onboarding/certificate showcase, or a single main dashboard card) — never wrap every row, hint, or helper paragraph in its own bordered card.
- **One focal point per screen.** Each page leads with one primary action and folds secondary details away.
- **Restraint with pixel art.** Pixel sprites (`public/pixel/` with `.pixel` and `alt=""`) belong to signature moments: the brand mark, Vibe Pass, completion trophy, and footer sitting cat. Do not repeat tiny icons on every list row or meta line.
- **Short, human copy.** Say it once in plain language. No em dashes, no multi-sentence UI explainer blocks, no filler ("comprehensive", "seamless", "leverage", "unlock", "powerful").

## Palette & semantic tokens (`src/styles/main.css`)

Always use semantic CSS variables — never hardcoded Tailwind `gray`/`stone` colors. Test both light (`:root`) and dark (`.dark`) modes.

| Token | Light (Paper) | Dark (Ink) | Role |
|---|---|---|---|
| `--bg` | `#fbfbf8` | `#171722` | Page background |
| `--bg-raised` | `#ffffff` | `#1d1d2a` | Focal panels, popovers, inputs |
| `--bg-sunk` | `#f5f4ef` | `#242433` | Subtle fills, hover pills, callouts |
| `--text` | `#171722` | `#f5f4ef` | Primary ink |
| `--text-muted` | `#58586f` | `#b8b8cc` | Secondary copy, nav links |
| `--text-label` | `#5e5e74` | `#9a9ab0` | Quiet eyebrows, counters |
| `--hair` / `--hair-strong` | `rgba(23,23,34,0.12 / 0.22)` | `rgba(245,244,239,0.10 / 0.20)` | Dividers & interactive borders |
| `--accent` | `#fa500f` | `#fa500f` | Decorative accents only (bars, dots, active rings) |
| `--accent-text` | `#c93a00` | `#ff9a4d` | Accessible text links and highlights (4.7:1+) |
| `--accent-soft` | `#fff1e8` | `rgba(250,80,15,0.12)` | Active pills, banners, next-lesson highlight |
| `--btn-bg` / `--btn-text` | `#171722` / `#fbfbf8` | `#f5f4ef` / `#171722` | Primary ink button |

Shape tokens: `--radius: 10px`, `--radius-sm: 6px`, `--header-h: 4rem`.

## Typography scale

- **Display headings (`h1`, `h2`, `h3`, `.font-display`):** `ALT Mistral` (fallback `Inter 500`), sentence case, tight tracking (`-0.02em` on `h1`).
- **Body (`body`, `.prose`):** `Inter`, `1rem` (`16px`), `line-height: 1.6`.
- **Secondary / metadata / hints / buttons:** `text-sm` (`14px`) or `text-[0.9375rem]` (`15px`).
- **Floor:** `0.78rem` (`12.5px`) for `.label`, `.chip`, and `.rail-mark` only. **Never use `text-xs` (`12px`) or sub-12px micro-text on readable copy, card blurbs, table cells, or hints.**

## Component primitives

| Class | Use for |
|---|---|
| `.label` | Quiet uppercase Space Mono section eyebrow (`0.78rem`). Do not use for links, buttons, or body copy. |
| `.back-link` | Single `← Course` link at the top of secondary pages. |
| `.panel` | Focal raised surface (`--bg-raised`, `1px solid --hair`, `--radius`). |
| `.popover` / `.panel-float` | Floating menus (Reference dropdown, Vibe Pass popover) with `--shadow-pop`. |
| `.btn` + `.btn-primary` / `.btn-ghost` + `.btn-sm` / `.btn-md` / `.btn-lg` | Buttons. Primary buttons are ink with an orange `.arrow`. |
| `.choice` | Selectable radio/option cards (`aria-checked` / `aria-pressed`). Never use `.choice` for text inputs. |
| `.field` | Text `<input>`, `<select>`, and `<textarea>` controls. |
| `.chip` / `.surface-chip` | Compact status or category tags (`0.78rem`). |
| `.callout` / `.theme-banner` | Full-border callouts and completion banners (`--radius`, subtle full border + surface tint). |
| `.sunset-bar` | 5-band Mistral gradient strip reserved for signature moments (top edge, Vibe Pass popover, certificate). |

## Shell & information architecture (`src/layouts/Base.astro`)

- **Header (`h-16`):** Brand mark on the left; **3 top-level nav items** (`Course`, `Exercises`, `Reference` dropdown containing Cheatsheet, Glossary, Example project, Plugin, Tips, Troubleshooting); on the right, visitor `Get started` button OR enrolled **Vibe Pass progress trigger** (`#header-progress`) + `#theme-toggle`.
- **Vibe Pass popover (`#pass-popover`):** Opens from the top-right progress button. Shows Vibe Pass ID + 1-click Copy, enrolled date, active path + progress, surfaces used, and links to Sync surfaces (`/link`), Preferences (`/start`), Certificate & sticker (`/trophy`), and **Disenroll** (`/disenroll`).
- **Lesson sidebar rail:** When `rail` is set, displays the learner's **entire active path** (`01..N` with checkmarks, `+` with sr-only `Extra` when viewing an off-path lesson).
- **Footer (1 row):** Sitting pixel cat + `Vibe School` on the left; 4 links on the right (`Docs`, `Discord`, `Feedback`, `About`). Never add `Disenroll` or link walls to the footer.

## Page templates

- **Landing (`/` visitor):** Calm editorial hero + clean read-only syllabus preview (`#visitor-lessons`). Enrollment happens on `/start`, never inline on `/`.
- **Course home (`/` enrolled):** One focused **Continue** card (`#up-next`) above a **flat numbered syllabus** (`01..N`) for the active path with a quiet path picker. No nested track accordions or stacked dashboard widgets.
- **Onboarding (`/start`):** Spacious 2–3 column grids (`sm:grid-cols-2 lg:grid-cols-3`, never 5-column cards) + hairline action bar.
- **Lesson pages (`/lessons/[slug]`):** Header (breadcrumb/progress, title, description, 1-line meta, compact 2-col goals) → single primary Action card (`AgentPrompt`, checklist, or self-paced steps) → folded `<details id="notes">` → spacious Prev / Mark complete / Next footer + quiet Feedback link.
- **Secondary pages (`/exercises`, `/link`, `/trophy`, `/feedback`, `/admin`, Reference pages):** Start with `.back-link`, one clean header, generous spacing, and consistent `.field` / `.btn` primitives.

## Active-state & selection indicators (Do / Don't)

- **Do:** Use soft surface tints (`--bg-sunk` / `--accent-soft`), crisp 1px full borders (`--accent` / `--hair-strong`), font weight contrast, bottom underlines on tabs, or a clean `6px × 6px` orange pixel square (`::after`).
- **Don't:**
  - **No curved left-border accents** (`border-left` / `border-l-*` / `box-shadow: inset Npx 0 0 var(--accent)` on rounded menus, banners, callouts, rail items, or alerts). Only prose `blockquote` uses a left rule.
  - **No micro-text** (`text-xs`, `text-[0.6*]`, `text-[0.7*]`, or `font-size` below `0.78rem`).
  - **No cramped 5-column card grids** (`grid-cols-5`).
  - **No nested card-inside-card stacks** or verbose AI explainer paragraphs.
  - **No em dashes** in UI copy.

## Motion & feedback

- Keep motion under `0.5s` using `--ease-out`, `--dur-1/2/3`, `.rise`, `.lift`, `.banner-in`, `.nudge`. Everything disables under `prefers-reduced-motion`.
- Use `window.school.toast(text)` for copy/save confirmations and `window.school.celebrate(el)` only when a lesson/path finishes.
