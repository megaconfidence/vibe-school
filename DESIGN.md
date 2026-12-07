# Vibe School design system

Visual, typographic, and information-architecture rules for every page and component in Vibe School. Tokens and component classes live in `src/styles/main.css`, the page shell in `src/layouts/Base.astro`. `src/lib/ui-guardrails.test.ts` (`npm test`) enforces the hard rules, and the repo skill `.vibe/skills/vibe-school-ui/SKILL.md` is the short checklist.

## Philosophy

- **Whitespace and hairlines over boxes.** Structure pages with spacing and 1px hairlines (`var(--hair)`, or the `.hairline` border colour). Keep `.panel` for focal surfaces: the Vibe launch card, the onboarding or certificate showcase, a single main dashboard card. Never wrap every row, hint, or helper paragraph in its own bordered card.
- **One focal point per screen.** Each page leads with one primary action and folds secondary details away.
- **Restraint with pixel art.** Pixel sprites (`public/pixel/`, with the `.pixel` class and `alt=""`) mark surfaces and signature moments: the Vibe Pass, surface pickers, the completion trophy, the live session strip, and the footer's sitting cat. Don't repeat tiny icons on every list row or meta line.
- **Short, human copy.** Say it once in plain language. No em dashes, no multi-sentence explainer blocks, no filler ("comprehensive", "seamless", "leverage", "unlock", "powerful").
- **Let state speak.** A control's look and short label show what it does now (an empty box to tick off, a checked box with **Next →**). Don't add helper lines that explain how to use a control.

## Tokens (`src/styles/main.css`)

Use the semantic CSS variables, never Tailwind's neutral palettes (`gray`, `stone`, `slate`, `zinc`, `neutral`). Light values sit on `:root`; dark values on `.dark`, which the theme toggle sets on `<html>`. Check both.

### Colour

| Token | Light (paper) | Dark (ink) | Role |
|---|---|---|---|
| `--bg` | `#fbfbf8` | `#171722` | Page background |
| `--bg-raised` | `#ffffff` | `#1d1d2a` | Panels, popovers, fields, choice cards, the session strip |
| `--bg-sunk` | `#f5f4ef` | `#242433` | Subtle fills, hover washes, callouts, code |
| `--text` | `#171722` | `#f5f4ef` | Primary ink |
| `--text-muted` | `#58586f` | `#b8b8cc` | Secondary copy, nav links, hints |
| `--text-label` | `#5e5e74` | `#9a9ab0` | Eyebrows (`.label`), tab labels, rail numbers, placeholders |
| `--hair` | `rgba(23, 23, 34, 0.12)` | `rgba(245, 244, 239, 0.1)` | Dividers and panel borders |
| `--hair-strong` | `rgba(23, 23, 34, 0.22)` | `rgba(245, 244, 239, 0.2)` | Interactive borders: fields, choices, ghost buttons, popovers |
| `--grid-line` | `rgba(23, 23, 34, 0.05)` | `rgba(245, 244, 239, 0.035)` | The `.grid-bg` drafting grid |
| `--accent` | `#fa500f` | `#fa500f` (not overridden) | Decorative only: bars, dots, rings, the focus outline |
| `--accent-text` | `#c93a00` | `#ff9a4d` | Text-safe orange for links and highlights (4.7:1 on paper) |
| `--accent-soft` | `#fff1e8` | `rgba(250, 80, 15, 0.12)` | Current rail item, selected choice, banners, the next lesson |
| `--btn-bg` / `--btn-text` | `#171722` / `#fbfbf8` | `#f5f4ef` / `#171722` | Primary buttons and the toast |
| `--btn-hover` | `#343446` | `#ebe9e0` | Primary button hover |
| `--prose-body` | `#343446` | `#d6d6e0` | Body text in `.prose` |
| `--prose-bullets` | `#b8b8cc` | `#6f6f84` | List markers in `.prose` |

### Shadow

| Token | Light | Dark | Use |
|---|---|---|---|
| `--shadow-pop` | `0 1px 2px rgba(23, 23, 34, 0.06), 0 12px 32px -12px rgba(23, 23, 34, 0.24)` | `0 1px 2px rgba(0, 0, 0, 0.4), 0 16px 40px -12px rgba(0, 0, 0, 0.75)` | `.popover`, `.panel-float`, `.toast` |

Hoverable cards (`.lift`) get `0 8px 24px -16px rgba(23, 23, 34, 0.35)` on hover (`rgba(0, 0, 0, 0.8)` in dark).

### Brand colours

`@theme` also exposes fixed brand colours as Tailwind colours (`bg-crimson`, `text-paper`): `paper` `#fbfbf8`, `cream` `#f5f4ef`, `cream-200` `#ebe9e0`, `ink` `#171722`, `ink-2` `#242433`, `ink-3` `#343446`, `muted` `#58586f`, `label` `#6f6f84`, and the sunset `sun` `#ffaf01`, `tangerine` `#ff8204`, `orange` `#fa500f`, `red` `#e51300`, `crimson` `#c4001d`. They don't follow the theme, so prefer the semantic tokens and keep these for fixed moments such as the crimson Disenroll button.

### Type, shape, and motion

| Token | Value |
|---|---|
| `--font-sans` | `"Inter", ui-sans-serif, system-ui, sans-serif` (body) |
| `--font-display` | `"ALT Mistral", "Inter", ui-sans-serif, system-ui, sans-serif` (headings, buttons) |
| `--font-label` | `"Space Mono", ui-monospace, Menlo, monospace` (labels, chips, tabs) |
| `--font-mono` | `ui-monospace, "SF Mono", "Cascadia Code", Menlo, Monaco, Consolas, monospace` (code) |
| `--radius` | `10px`: panels, popovers, choices, callouts, banners, the session strip |
| `--radius-sm` | `6px`: buttons, fields, menu items, nav links, rail links |
| `--header-h` | `4rem`: the `h-16` top bar; offsets the sticky rail and heading anchors |
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` |
| `--ease-in-out` | `cubic-bezier(0.65, 0, 0.35, 1)` |
| `--dur-1` / `--dur-2` / `--dur-3` | `120ms` / `220ms` / `420ms` |

Chips, lesson status boxes, and inline code use a `4px` radius; the finish button's box `3px`; prose code blocks use `8px`.

## Typography

- **Headings (`h1`, `h2`, `h3`, `.font-display`):** `--font-display` at weight `500`, sentence case. Page titles typically use `font-display text-4xl leading-[1.05] tracking-[-0.02em] sm:text-5xl`; section headings `font-display text-2xl tracking-tight`.
- **Body:** Inter at `1rem` (16px) with `line-height: 1.6`.
- **Prose (lesson notes, reference pages):** `class="prose dark:prose-invert max-w-none"`, `line-height: 1.7`, `--prose-body` text, `--accent-text` links. Each `h2` (`1.5em`) opens on a hairline; `h3` is `1.25em`, `h4` `1.0625em`.
- **Secondary (meta, hints, descriptions):** `text-sm` (14px) or `text-[0.9375rem]` (15px).
- **Buttons:** `.btn-sm` 14px, `.btn-md` 15px, `.btn-lg` 16px, in `--font-display` 500.
- **Space Mono caps:** `.label`, `.pass-count`, `.surface-tab-button`, and `.launch-tab` at `0.8125rem` (13px).
- **Floor: `0.78rem` (about 12.5px).** Only `.chip`/`.surface-chip`, `.rail-mark`, `.copy-code`, and `.prose thead th` sit on it. In templates, never use `text-xs` (12px), an arbitrary size under `0.8rem` (`text-[0.75rem]`), or `text-[8px]` to `text-[11px]`. In CSS, never set a `font-size` (or `font` shorthand) under `0.78rem` or `12px`.

## Component primitives

| Class | Use for |
|---|---|
| `.label` | A quiet eyebrow: Space Mono caps, `0.8125rem`, `letter-spacing: 0.05em`, `--text-label`. Not for links, buttons, or body copy. |
| `.back-link` | The one `← Course` (or `← Exercises`) link at the top of a secondary page and of the lesson rail: `0.875rem`, `--text-muted`, `--text` on hover, sized to its text. |
| `.panel` | A focal surface: `--bg-raised`, `1px solid var(--hair)`, `--radius`. |
| `.popover` | Menus that drop from a trigger (`#ref-menu`, `#pass-popover`, the path picker on `/`): `--bg-raised`, `1px solid var(--hair-strong)`, `--radius`, `--shadow-pop`, `z-index: 50`. Drops in (`pop-in`) when un-hidden. |
| `.panel-float` | The same lift for anything else that floats, on `/` (the specimen Vibe Pass) and `/trophy`. |
| `.menu-item` | Rows in a popover or the mobile menu: `0.9375rem`, `--radius-sm`, a `--bg-sunk` wash on hover. `aria-current="page"` adds weight and a 6px `--accent` square; `.menu-item-desc` adds a muted second line; `.is-quiet` mutes a secondary action (Disenroll); `.is-accent` marks the one to take now. |
| `.btn` with `.btn-primary` or `.btn-ghost`, sized `.btn-sm`, `.btn-md`, or `.btn-lg` | Buttons, 32, 40, or 48px tall: `--radius-sm`, `--font-display` 500, and a 1px border on every variant so sizes line up. Primary is `--btn-bg` ink with an orange `.arrow` that slides on hover; ghost is a `--hair-strong` outline whose border turns `--text` on hover. |
| `.finish` (`FinishButton.astro`) | The finish-and-continue button that ends every lesson and exercise page, at the right end of the navigation row: one `btn btn-primary btn-lg`, two clicks on the same spot. Its look says which, with nothing written beside it. **Not done:** an empty `.finish-box` (1em square, a 1.5px `--btn-text` outline at 60%, 3px radius, full `--btn-text` on hover) left of **Mark complete**, no arrow. **Saving:** the same label, so the width holds (`aria-busy`, `aria-disabled`, focus kept), while the box pulses softly (a still tint under reduced motion). **Just finished:** the box fills with `--accent` as an ink check pops in, the burst fires from the box, and the same control eases to its new width as the label crossfades to **Next: Skills** and the arrow slides in; once it settles, the arrow nudges right twice. Clicks in the next 400ms are ignored, so a double-click can't skip ahead, and a polite live region says "Lesson complete." once. **Done** (on load, or when Vibe finishes it while the page is open): the same checked box and **Next: Skills →**, with no pop or nudge. The box carries sr-only "Lesson complete." (or "Exercise complete."), so the link reads "Lesson complete. Next: Skills". The check is ink on `--accent` in both themes. A path ends on **Claim your certificate →** (`/trophy`) or **Back to your course →** (`/`), exercises on **Next: {exercise} →** or **All exercises →**. A failed save toasts "Couldn't save. Try again." and shows the empty box again. Visitors, and lessons only Vibe can mark, get the plain Next link with no box. Pages wire it with `school.finishButton(el, { kind, target, save, saved })`. Never add a separate Mark complete button beside a Next button, or a line under it explaining the clicks. |
| `.icon-btn` | Square `2.25rem` top bar buttons (`#theme-toggle`, `#menu-toggle`): `--text-muted`, `--radius-sm`; `--text` on a `--bg-sunk` wash on hover or when `aria-expanded="true"`. |
| `.theme-link` | Inline text links: `--accent-text`, always underlined (1px, 3px offset). |
| `.choice` | Selectable cards only: `role="radio"` with `aria-checked`, or `aria-pressed`. `--hair-strong` border, `--bg-raised`, `--radius`; selected adds an `--accent` border, an `--accent-soft` wash, and a 1px ring (`inset 0 0 0 1px`). Never on `<input>`, `<select>`, or `<textarea>`. |
| `.field` | Every text `<input>`, `<select>`, and `<textarea>`: full width, `min-height: 2.75rem` (44px), 16px text so phones don't zoom, a `--hair-strong` border (`--text-muted` on hover and focus), `--radius-sm`, `--bg-raised`, and `--text-label` placeholders. `select.field` swaps the native arrow for the pixel chevron; `textarea.field` resizes vertically. |
| `.chip` / `.surface-chip` | Compact tags: Space Mono caps at the `0.78rem` floor, a `--hair-strong` border, `4px` radius, `--text-muted`. |
| `.callout` | A note in lesson MDX (`<div class="callout">`): `1px solid var(--hair-strong)`, `--bg-sunk`, `--radius`, `0.9375rem`. |
| `.theme-banner` | Completion banners: an `--accent-soft` wash inside a full 1px border of `--accent` at 28%, `--radius`. |
| `.sunset-bar` | The 3px, five-band sunset strip (`#ffaf01`, `#ff8204`, `#fa500f`, `#e51300`, `#c4001d`; one empty `<span>` per band). Signature moments only: the top edge of every page, the Vibe Pass popover, the specimen pass on `/`, and the Up next card once the path is done (`#done-bar`). |
| `.progress-track` / `.progress-fill` | Progress meters: a 4px `--hair` track and an `--accent` fill that grows over 700ms. |
| `.hairline` / `.sunk` / `.sunk-soft` | Helpers: the `--hair` border colour, a `--bg-sunk` fill, and a lighter sunk fill (45% `--bg-sunk` into `--bg-raised`). |
| `.grid-bg` | A 40px `--grid-line` drafting grid behind signature art. |
| `.pixel` | Pixel-art images (`image-rendering: pixelated`), always with `alt=""`. |

## Shell (`src/layouts/Base.astro`)

| Class | Part |
|---|---|
| `.site-header` | The sticky top bar: frosted `--bg` (86%, `blur(14px)`), a `--hair` bottom border, `z-index: 40`. It stays put across page transitions. |
| `.brand` | The gradient symbol and the `Vibe School` wordmark (screen-reader only below 22.5rem). |
| `.nav-link` / `.nav-chevron` | Primary nav: `0.9375rem`, `--text-muted`. The current section (`aria-current`, `.is-active`, or an open menu) sits on a `--bg-sunk` wash. The 12px pixel chevron flips when its menu opens. |
| `.pass-trigger` / `.pass-count` | The Vibe Pass button (`#header-progress`): `2.25rem` tall, a `--hair-strong` border, `--radius-sm`, a `w-16` progress meter (from `sm`), the `done/total` count in Space Mono `0.8125rem`, and a chevron. Hover or open: `--text`, a `--text-muted` border, a `--bg-sunk` wash. |
| `.mobile-menu` | The menu below `md`: primary nav, the Reference links, and Get started for visitors, scrolling within the viewport under the header. |
| `.rail-inner` / `.rail-list` | The sticky lesson rail (`top: calc(var(--header-h) + 2.5rem)`); the list scrolls on its own when the path is long. |
| `.rail-link` / `.rail-mark` / `.rail-title` | Rail rows: `0.9375rem`, `--text-muted`, `--radius-sm`, a `--bg-sunk` wash on hover. The current lesson is `--text`, weight 500, on `--accent-soft`, with an `--accent-text` mark. `.rail-mark` is Space Mono `0.78rem` with a `1.5rem` min width, so every title starts on the same line. |
| `.sync-strip` | The live session strip (`#session-sync-bar`) at the top of `<main>`: a wrapping row, `0.75rem 1rem` padding, `1px solid var(--hair-strong)`, `--radius`, `--bg-raised`, `0.875rem` text. Enters with `.banner-in`. |
| `.site-footer` / `.footer-link` | The footer: a `--hair` top border, and `--text-muted` links that turn `--text` on hover. |

### Layout

- **Top edge:** a `Skip to content` link, then a `.sunset-bar` above the header on every page.
- **Header (`h-16`):** `.brand` on the left, then a primary nav of exactly **3 items**: `Course`, `Exercises`, and the `Reference` menu (`#ref-toggle` opens `#ref-menu`) with Cheatsheet, Glossary, Example project, Vibe School plugin, Tips, and Troubleshooting, each with a one-line blurb. On the right, visitors get a `Get started` ghost button (`btn btn-ghost btn-sm`, from `sm`, not on `/` or `/start`) and enrolled students the Vibe Pass trigger; everyone gets `#theme-toggle`, plus `#menu-toggle` below `md`.
- **Vibe Pass popover (`#pass-popover`, `w-80`):** a `.sunset-bar`; the `Vibe Pass` label and `Since <date>`; PixelM, the pass ID, and a Copy button (toast: "Copied Vibe Pass ID."); the path and `N of M lessons`; one `.surface-dot` per surface, faded until used. Then `.menu-item` links to Sync surfaces (`/link`), Preferences (`/start`), and Certificate & sticker (`/trophy`, `.is-accent` with a trophy icon once the path is done). **Disenroll** (`/disenroll`) sits alone in the last section as `.menu-item is-quiet` and appears nowhere else in the shell.
- **Lesson rail (`rail` prop, from `lg`):** a `.back-link` to the course, the path name (`#rail-path-label`), then every lesson. Before first paint, `school.updateRail()` hides lessons off the student's path and numbers the rest `01..N` along it. A finished lesson shows a tick (read out as "done"); an off-path lesson shows only while it's open, marked `+` ("extra, not on your path").
- **Live session strip (`#session-sync-bar`):** shown only when Vibe or another browser is on a different lesson in the last two hours: the surface icon, "Active in {surface}: {lesson}", a `Go to lesson` primary button, and Dismiss.
- **Footer (one row):** the sitting pixel cat, `Vibe School`, and "Taught by Mistral Vibe" on the left; exactly four links on the right: `Docs` and `Discord` (new tab), `Feedback`, `About`. Never add `Disenroll` or a link wall.

## Page templates

- **Landing (`/`, visitors):** a calm hero (what the course is, in plain words; time, modes and outcomes stay in "What to expect", not repeated in the hero) with a `Start the course` button (`btn btn-primary btn-lg`) and a decorative specimen Vibe Pass on `.grid-bg`, then "What to expect" (`#explainer`) and a read-only syllabus preview (`#visitor-lessons`). Visitors haven't met Vibe's features yet, so this copy names outcomes, not features. Enrollment happens on `/start`, never inline on `/`.
- **Course home (`/`, enrolled, `#dashboard`):** one **Up next** card (`#up-next`, a `.panel`) above a flat numbered syllabus (`01..N`) for the active path, with a quiet path picker (`#path-picker`, a `.popover` of `.menu-item` rows). No nested track accordions or stacked dashboard widgets.
- **Onboarding (`/start`):** `.choice` cards (`role="radio"`, `p-5`): the four apps (Web, Desktop, CLI, VS Code extension) in a 2x2 `sm:grid-cols-2` grid, a Work or Code mode question shown only under Web and Desktop, and roles in `sm:grid-cols-3`. Then a hairline action bar with one helper line and the button; no path previews or feature lists.
- **Lesson pages (`/lessons/[slug]`):** header (`N of M`, title, description, one meta line, goals in `sm:grid-cols-2`) → a `.theme-banner` once done → one action card (`AgentPrompt`, the browser checklist, or self-paced steps) → folded notes (`<details id="notes" class="notes">`, open for self-paced lessons) → one row of navigation (Previous, then the finish-and-continue button: an empty box and **Mark complete**, then a checked box and **Next →** on the same spot) → a quiet "Send feedback" `.theme-link`.
- **Secondary pages** (`/exercises`, `/exercises/[slug]`, `/start`, `/link`, `/trophy`, `/feedback`, `/disenroll`, `/admin`, `/about`, `/contributing`, and the Reference pages): one `.back-link` at the top, one clean header, generous spacing, `.field` for inputs, and `.btn` for actions. Exercise pages end with the same finish-and-continue button as lessons.

## Active states and selection

- **Do:** soft washes (`--bg-sunk`, `--accent-soft`), crisp 1px full borders (`--accent`, `--hair-strong`), weight contrast, a 2px bottom border on tabs (`.surface-tab-button`, `.launch-tab`), or a 6px `--accent` square (`.menu-item[aria-current="page"]::after`).
- **Don't (the guardrail test fails on these):**
  - **Left-border accents:** no `border-l`, `border-l-*`, or `border-s-*` utilities, no `border-left*` or `border-inline-start*` declarations, and no `inset Npx 0 0` side-stripe shadows on menus, banners, callouts, rail items, or alerts. The 2px prose `blockquote` rule is the only left border on the site.
  - **Micro-text** under the floor (see Typography).
  - **Cramped grids:** `grid-cols-5` or more equal columns. Use `sm:grid-cols-2 lg:grid-cols-3`.
  - **Neutral palettes:** `gray-*`, `stone-*`, `slate-*`, `zinc-*`, or `neutral-*` colour classes. `dark:prose-invert` on `.prose` is fine.
  - **Form controls:** a text input, select, or textarea without `.field`, or with `.choice`.
  - **Hand-rolled back links:** the top `← Course` link is always `.back-link`.
  - **Em dashes** in rendered copy: the character, `&mdash;`, `&#8212;`, or `\u2014`.
  - **Helper text on a control:** anything visible beside `FinishButton`'s control (only `.sr-only` parts, such as its live region), or "Click again" style copy anywhere in the UI.
- **Don't (caught in review):** nested card-inside-card stacks, verbose explainer paragraphs, title case headings.

## Motion and feedback

- Use the tokens (`--ease-out`, `--ease-in-out`, `--dur-1/2/3`) and the helpers: `.rise` with `style="--d:N"` (a 60ms stagger), `.lift` for hoverable cards (up 2px with a soft shadow), `.banner-in`, and `.nudge` (two small bounces and an `--accent` border). Popovers drop in, `<details>` open smoothly, the finish button changes in place (its check pops in as the box fills, the label crossfades, the arrow slides in, and the button eases to its new width, all `--dur-2`: `.finish-pop`, `.finish-in` and `.finish-out`, `.finish-arrow-in`, `.is-morphing`), and page changes cross-fade (`@view-transition`, `--dur-2`).
- Keep entrances and hovers under `0.5s` (`--dur-3` is 420ms) and never animate on scroll. The longer ones are deliberate: `.nudge` (600ms, twice), the finish arrow's `.finish-nudge` (`--dur-3`, twice, only after the learner's own click), the finish box's saving pulse (`--dur-3` each way, until saved), the progress fill (700ms), and the finish burst (900ms). Everything turns off under `prefers-reduced-motion`.
- Feedback: `school.toast(text)` for quick confirmations such as copying; `school.celebrate(el)` (a burst of sunset squares) only when something is finished.
