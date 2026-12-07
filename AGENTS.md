# vibe-school

A free, self-paced course for learning [Mistral Vibe](https://docs.mistral.ai/vibe)
on every surface: the CLI, the VS Code extension, Vibe Desktop, Vibe Code Web
and Vibe Work. The enrollment flow, agent API and lesson format come from
[pi-school](https://github.com/agentschools/pi-school) and
[opencode.school](https://github.com/agentschools/opencode.school) (both
Apache-2.0); the design, onboarding, plugin and project-based curriculum are
Vibe School's own. Keep it that way: don't reintroduce the colour picker,
credit-card student ID, confetti or left sidebar.

## Design system

Read `DESIGN.md` (and load the repo skill `.vibe/skills/vibe-school-ui/SKILL.md`)
before changing any page, component, or stylesheet. Automated regressions are
enforced by `src/lib/ui-guardrails.test.ts` (`npm test`).

- Tokens live in `src/styles/main.css` (`--bg`, `--text`, `--text-muted`,
  `--accent`, `--accent-text`, `--hair`, `--shadow-pop`). Use them, not
  Tailwind's gray, stone, slate, zinc or neutral palettes.
- Building blocks: `.label` (Space Mono caps at `0.8125rem`; nothing goes
  below the `0.78rem` floor, never `text-xs`), `.panel`, `.popover`,
  `.menu-item`, `.field` (every text input, select and textarea), `.choice`
  (selectable cards only), `.back-link`, `.btn btn-primary`, `.btn-ghost`,
  `.icon-btn`, `.chip`, `.callout`, `.sunset-bar`.
- No curved left-border accents (`border-l-*` / `box-shadow: inset Npx 0 0`) on
  UI elements; use soft tints, crisp full borders, or a 6px pixel square.
- Headings use `font-display` (ALT Mistral, falls back to Inter 500).
- Pixel icons from `public/pixel/` with the `pixel` class and `alt=""`.
  Sunset gradient only for signature moments (top bar, Vibe Pass).
- Light and dark: test both. `#FA500F` is decorative; text uses
  `--accent-text`.
- Motion: use the tokens (`--ease-out`, `--dur-1/2/3`) and the helpers in
  `main.css`: `.rise` with `style="--d:N"` for a staggered entrance, `.lift`
  for hoverable cards, `.banner-in`, `.nudge`. `<details>` open smoothly on
  their own. Page changes cross-fade (`@view-transition`). Keep it small:
  under 0.5s, no motion on scroll, and everything turns off under
  `prefers-reduced-motion`.
- Feedback: `school.celebrate(el)` (a burst of sunset squares) only when
  something is finished; `school.toast(text)` for quick confirmations such
  as copying.

## How the course works

Students enroll on `/start` by picking a main surface and a role, and get
a Vibe Pass with a student ID. The Code lessons build one project,
`vibe-todo` (starter at `/examples/starter.zip`, source in `starter/`). Lesson 1 (Installation)
is done in the browser. After that, each lesson page shows a **prompt** the
student copies into Vibe: Vibe Work (web or Desktop), the CLI, the VS Code
extension, or a local session in Vibe Desktop. The agent reads `/llms.txt`,
opens the lesson's start link (`/api/tutor/<id>/lessons/<slug>`), teaches it,
quizzes (thorough pace only), verifies the result, then opens the lesson's
complete link with `surface` and `artifacts` (what the student built, see
`src/lib/artifacts.ts`) and carries straight on with the next lesson the
response returns. The tutor links are plain GETs (`src/lib/tutor.ts`), so
Vibe Work, which has no shell, records progress and moves on too. The
browser polls progress, ticks the lesson, moves its page to the next lesson
and fills in the "Your Vibe setup" panel. Students can also install the
`vibe-school` plugin (`plugin/vibe-school/`, page `/plugin`) and run
`/vibe-school:next`; the plugin's skills just point the agent at `/llms.txt`.

Core UX rule: on every surface, Vibe records each lesson and starts the next
one itself. No lesson, tutor note or API text may tell the student to click
Mark complete or to go back to the website for the next prompt. When the
next lesson happens somewhere else (Vibe Work reaching a Code lesson, or the
new vibe-todo session after Configuration), the complete response's
`next.handoff.prompt` is what the tutor hands over.

When a lesson adds to vibe-todo, its verification step names the artifacts
to report (one short line). If the student skipped a lesson, the tutor
creates missing prerequisites. After editing `plugin/`, `starter/` or
`src/examples/agents-skills-instructions/`, run `npm run zips`.

Vibe Work and Vibe Code Web lessons happen in the browser at
chat.mistral.ai. The tutor is either Vibe Work itself (it teaches the Work
lessons right in the chat) or the student's local Vibe Code session: it
explains, quizzes, and verifies what it can (for example with `gh` for a
pull request), then asks the student to confirm the rest.

## Stack

- Astro 7, `@astrojs/cloudflare` adapter, `output: "server"`
- MDX content collections: `lessons`, `exercises`, `pages` (`src/content.config.ts`)
- Tailwind CSS v4 via `@tailwindcss/vite` and `@tailwindcss/typography`,
  themed by the semantic tokens in `src/styles/main.css` (dark mode is the
  `.dark` class on `<html>`)
- Cloudflare KV for student progress (binding `PROGRESS`). Local dev uses
  Miniflare's local KV, no account needed.
- Biome for lint/format, Vitest for unit tests

## Scripts

All scripts live in `package.json`; there is no `script/` folder.

| Script | What it does |
|---|---|
| `npm run dev` | `astro dev` on http://localhost:4321 |
| `npm run build` | `astro build` |
| `npm run lint` | `biome check .` + `astro check` |
| `npm test` | `vitest run` |
| `npm run zips` | Rebuild the zips in `public/` from their sources |

Run `npm run lint` and `npm test` before committing. Keep test files in
`src/lib/`: anything under `src/pages/` becomes a public route.

## Content authoring

### Lesson frontmatter

```yaml
---
title: "Skills"                 # sentence case, short (1-2 words ideal)
slug: skills                    # URL + API key, never change once published
description: "One sentence, what the student will be able to do."
order: 10                       # global order across all tracks
track: code                     # start | surfaces | code | work | team (src/lib/tracks.ts)
surfaces: [cli, vscode, desktop] # where the hands-on part works
quiz: true                      # teach -> quiz -> verify (thorough pace)
agentOnly: false                # true = only the agent can mark it complete
goals:                          # 3-4 short "What you'll learn" bullets, shown above the fold
  - "Write a SKILL.md Vibe loads on demand"
minutes: 15                     # rough time with a tutor
checklist: []                   # browser steps, only for Work and Code Web lessons
selfPaced: false                # true = done by reading (Installation), no tutor prompt
agentInstructions: |
  Cover these four topics:

  1. ...
  2. ...
  3. ...
  4. ...

  After teaching, verify completion by ...
---
```

- `agentInstructions` always uses a YAML literal block (`|`).
- For `quiz: true` lessons, list **four topics** (one or two sentences each)
  and **one verification step**. Do not write quiz boilerplate, the API adds it
  (`src/lib/quiz-instructions.ts`) for thorough-pace students only.
- The API also appends shared notes (`src/lib/formatting-instructions.ts`):
  how to use the tutor links (curl, or Open URL in Vibe Work), how to carry
  on to the next lesson, and formatting rules. Don't repeat them: end a
  lesson's instructions with "Then mark the lesson complete."
- Keep the course about Vibe: never name, compare with, recommend or credit
  other companies' products in lessons, tutor instructions, profile options
  or UI copy. That covers other AI tools, and also apps, terminals,
  frameworks, hosting and model services a lesson doesn't need. Relate to
  general ideas instead (chat assistants, custom assistants, prompt files,
  coding agents), and use placeholders such as `example.com` in examples.
  Name a third-party product only when Vibe works with it or a lesson can't
  be done without it: editors Vibe runs in (VS Code, JetBrains, Zed),
  connectors, GitHub and GitLab for cloud sessions, file formats Vibe
  exports to. Technical standards (OpenAI-compatible APIs) are fine.
  Credits for reused code stay in the README and license headers, not on
  the site.
- Use `{origin}` for the site origin in `agentInstructions`; the API replaces
  it at serve time. Never hardcode a domain.
- Verification should check real state on the student's machine whenever
  possible (a file exists, `vibe --version` works, a skill folder has a
  `SKILL.md`). When it can't (web-only features), ask the student to confirm
  or paste what they see.

### Lesson body

The page template renders the header, the "What you'll learn" bullets, the
"Start in Vibe" card (or the browser checklist) and the bottom navigation. The
MDX body is the **lesson notes**: a reference shown folded under the start
card. So in the body:

- Don't add `<AgentPrompt>`; the template renders it once.
- Import only what you use:

  ```mdx
  import SurfaceTabs from '../../components/SurfaceTabs.astro'
  import SurfaceTab from '../../components/SurfaceTab.astro'
  ```

- Start with one intro paragraph, then reference sections.
- Use `<SurfaceTabs>` with `<SurfaceTab surface="cli|vscode|desktop|code-web|work">`
  when the steps differ by surface. Leave a blank line after the opening tag
  and before the closing tag so the markdown inside renders.
- Link terms to the glossary (`/glossary#skill`) and to the official docs
  (`https://docs.mistral.ai/vibe/...`) for depth.
- Sentence case for every title and heading.
- Be concrete: real paths (`~/.vibe/config.toml`), real commands, real keys.
  Every fact must come from the official docs, the `mistral-vibe` source, or
  the installed CLI. If a source doesn't confirm it, leave it out.
- Voice: short, direct, friendly. No em dashes. No "comprehensive",
  "leverage", "seamless", "unlock", "powerful".

### UI principles

- Show only what's needed now. Visitors enroll on `/start` and can browse a
  clean syllabus preview on `/`; the enrolled homepage leads with one "Up next"
  card above a flat numbered syllabus for the active path; the Vibe Pass and
  Disenroll live in the top-right navbar popover; lesson notes stay folded;
  exercises for other surfaces fold under "Other exercises".
- One line of meta per page header, one row of navigation at the bottom
  (Previous, then the finish-and-continue button: Mark complete, then Next on
  the same spot). Secondary pages start with a single "← Course" link.
- Always show progress on the student's path (navbar Vibe Pass meter, full-path
  lesson rail, lesson bar, completion banner with how many are left).
- Navigation never marks anything complete. Completion is Vibe's job, or the
  finish button's first click.

### Vibe facts that apply everywhere

- Vibe has two modes: **Work** (productivity, chat.mistral.ai web/mobile and
  Desktop) and **Code** (CLI, VS Code extension, Vibe Desktop, Vibe Code Web).
- The CLI and VS Code extension share config and sessions (`~/.vibe/`).
  Desktop local sessions share the CLI's core engine and session logs.
- User config: `~/.vibe/config.toml` (`VIBE_HOME` overrides `~/.vibe`).
  Project config: `.vibe/config.toml`, loaded only in a **trusted folder**.
- Global instructions: `~/.vibe/AGENTS.md`. Project: `AGENTS.md` from the
  project root, plus subfolder `AGENTS.md` files loaded lazily when the agent
  reads a file there.
- There is no `/init` command. Ask Vibe to write the `AGENTS.md`.
- Built-in agents: `ask`, `accept-edits` (default), `smart-approve`,
  `auto-approve`; subagent `explore`; installable `lean`. `Shift+Tab` cycles.

### Exercises

Same frontmatter minus `track`, `quiz`, `agentOnly`. `agentInstructions`
describes the steps and how to know it's done. Exercises are open-ended
projects done after the lessons, in any order.

## Agent-facing API

- `/llms.txt` (`src/pages/llms.txt.ts`) is the entry point for agents.
- `/api/openapi.json` (`src/pages/api/openapi.json.ts`) documents every route.
- When adding or changing a route, update both in the same commit.
- Anything a tutor needs to write goes through a GET tutor link under
  `src/pages/api/tutor/` (logic in `src/lib/tutor.ts`), so it works with Open
  URL in Vibe Work as well as with curl. Responses are `no-store` and
  `noindex`. Prompts students paste come from `src/lib/prompts.ts`, so the
  start card, the vibe-todo handoff and the API's handoffs stay identical.
