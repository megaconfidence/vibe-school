# Vibe School Release Plan

Organized from full course walkthrough feedback into 5 focused releases.

- **UI work rule:** Changes touching the course UI (layout, onboarding, sidebar, feedback UI, certificate/trophy card, admin dashboard) are delegated to a Vibe subagent running `claude-opus-5-5` with `thinking = "max"`.
- **Release notes:** Tracked in `CHANGELOG.md` and formatted on GitHub via `.github/release.yml`.
- **Identity decision (#9):** Option **A + C** — keep instant zero-friction enrollment with an opaque course-scoped Vibe Pass token for local agent `curl` calls, add optional Mistral OAuth linking to bind the pass to a Mistral account across devices/surfaces, plus a device-code / `/vibe-school:login` linking flow for CLI/VS Code/Desktop.

---

## Release 1 — Broken-lesson & accuracy hotfixes

Pure content and reference-project fixes with zero schema or UX risk.

- [x] **#4 — API key navigation path (`src/content/lessons/01-installation.mdx`)**
  Update instructions for getting an API key to `Code > Vibe CLI > Advanced`.
- [x] **#2 — Install time estimate (`src/content/lessons/01-installation.mdx`)**
  Lower the overly cautious install time estimate (`minutes: 15` → `minutes: 5`).
- [x] **#13 — MCP `fetch_server` cold-start timeout (`src/content/lessons/16-mcp.mdx`, `src/content/pages/cheatsheet.mdx`)**
  Prevent first-launch timeout when `uvx mcp-server-fetch` downloads ~46 packages (including `lxml` and `cryptography`): have the tutor pre-warm with `uvx mcp-server-fetch --help` and add `startup_timeout_sec = 60` to the `[[mcp_servers]]` snippet.
- [x] **#14 — Vibe 3.2.1 deprecated agent fields (`15-agents.mdx`, `19-automation.mdx`, `src/examples/agents-skills-instructions/.vibe/agents/{builder,reviewer}.toml`, `.vibe/config.toml`)**
  Remove `safety`, `tools.bash.allowlist`, `tools.edit.permission`, and `tools.write_file.permission` from `builder.toml` (and `safety` from `reviewer.toml`), explain the agent vs. approval policy split accurately, and rebuild zips (`npm run zips`).

---

## Release 2 — Onboarding, drop-off & path-sync overhaul

Fixes every major learner drop-off point from landing → install → `vibe-todo` → lesson progression. *(UI changes via `claude-opus-5-5` max thinking subagent.)*

- [x] **#1 — Declutter landing page & separate start flow (`src/pages/index.astro`, `src/pages/start.astro`)**
  Trim dense copy on the landing page. Move "Where will you use Vibe first?" and role selection onto a dedicated `/start` screen after the learner clicks **Start the course**.
- [x] **#5 — Clarify post-install next step & Vibe Pass (`src/content/lessons/01-installation.mdx`, `src/pages/lessons/[slug].astro`)**
  Rewrite "Next: enroll and meet your tutor" so it clearly explains what a Vibe Pass is, how to get one, and gives one unambiguous CTA/next step (enrolling on `/start` if not yet enrolled, or jumping straight to Lesson 2 Interview if already enrolled).
- [x] **#6 — Focus and trim `lessons/installation/` (`src/content/lessons/01-installation.mdx`)**
  Reduce wall-of-text density so learners get through install and into their first Vibe session quickly without dropping off.
- [x] **#10 — Bridge `lessons/configuration/` → `vibe-todo` handoff (`src/content/lessons/08-configuration.mdx`, `src/pages/lessons/[slug].astro`)**
  Give learners a clear, copyable next step / resume prompt (or plugin command) to paste right after reopening Vibe inside `vibe-todo`, so they never land in a blank session wondering what to do next.
- [x] **#12 — Sync active learning path across UI and Agent API (`src/lib/paths.ts`, `src/pages/api/lessons/*`, `src/pages/api/progress/*`, `src/pages/api/profile/*`, `src/pages/llms.txt.ts`, `src/pages/api/openapi.json.ts`, `src/layouts/Base.astro`, `public/school.js`, `plugin/vibe-school/skills/next/SKILL.md`)**
  - Persist and expose the learner's active `path` (`activePath`, `pathLessons`, `nextLesson`, `inPath`, `pathOrder`) in the API so the tutor agent stays on the exact same learning path as the site and stops suggesting skipped lessons.
  - Added `mcp` and `plugins` to the `cli` path and renumbered lessons sequentially per path in the sidebar rail (with an `Extra` label for off-path lessons).

---

## Release 3 — Completion reward & learner feedback

Closes the course loop and captures external learner signal. *(UI changes via `claude-opus-5-5` max thinking subagent.)*

- [x] **#15 — Downloadable completion trophy / certificate / pixel sticker (`src/pages/trophy.astro`, `src/lib/trophy.ts`, `src/lib/trophy.test.ts`, `src/pages/index.astro`, `src/pages/lessons/[slug].astro`)**
  When a learner completes all lessons on their chosen surface/path (framing exercises as extra credit), award a downloadable Mistral-branded certificate (Light/Dark 1600×1000 PNG + SVG) and transparent pixel trophy sticker (800×800 PNG + SVG) celebrating their completed path and surfaces used.
- [x] **#7 — Public in-app feedback form (`migrations/0001_feedback.sql`, `src/lib/feedback.ts`, `src/pages/api/feedback.ts`, `src/pages/feedback.astro`, `wrangler.jsonc`)**
  Add a public feedback form inside Vibe School (accessible to non-employees) backed by a Cloudflare D1 `feedback` table via `POST /api/feedback`, with optional Notion forwarding when `NOTION_TOKEN` and `NOTION_DATABASE_ID` secrets are configured.

---

## Release 4 — Identity, cross-surface sync & admin analytics

Larger architectural release covering Mistral account linking, cross-surface session sync, and internal analytics. *(UI changes via `claude-opus-5-5` max thinking subagent.)*

- [x] **#9 — Link learner Vibe Pass to Mistral account (Option A + C) (`src/lib/{linking,oauth}.ts`, `src/pages/api/{link,auth}/*`, `src/pages/link.astro`, `plugin/vibe-school/skills/link/SKILL.md`)**
  - Keep instant enrollment with a course-scoped opaque Vibe Pass ID so local agent `curl` calls stay simple and safe.
  - Add plug-and-play Mistral OIDC/OAuth2 PKCE sign-in (`/api/auth/*`) to link/restore a Vibe Pass across devices once `MISTRAL_OAUTH_CLIENT_ID` and `MISTRAL_OAUTH_CLIENT_SECRET` are set.
  - Add 6-character device/surface pairing codes (`/link`, `/api/link/*`, `/vibe-school:link`) with non-destructive progress merging across CLI, VS Code, Desktop, and browsers.
- [x] **#8 — Sync active surface/session with browser without resetting progress (`src/pages/api/session/[studentId].ts`, `public/school.js`, `src/layouts/Base.astro`, `src/pages/lessons/[slug].astro`)**
  Track active surface/session state server-side so switching between CLI, VS Code, Desktop, Code Web, and Work keeps the browser synced to the learner's current surface and lesson without ever losing or resetting progress.
- [x] **#11 — Admin dashboard behind Cloudflare Access (`@mistral.ai`) (`migrations/0002_learners_identity_sync.sql`, `src/lib/{admin-auth,analytics}.ts`, `src/pages/api/admin/*`, `src/pages/admin.astro`)**
  Add `/admin` protected server-side by Cloudflare Access allowing `@mistral.ai` emails, showing total learners, active learners (7d/30d), completion rates, per-lesson drop-off funnel, surface distribution, path breakdown, KV → D1 backfill, and recent feedback.

---

## Release 5 — Automated fortnightly content freshness audit

Independent CI/automation track (can ship in parallel after Release 1).

- [x] **#3 — Fortnightly content crawl & drift detection (`src/lib/freshness.ts`, `src/lib/freshness.test.ts`, `.github/workflows/freshness-audit.yml`)**
  Scheduled workflow (1st & 15th of each month + `workflow_dispatch`) that checks all `docs.mistral.ai` links and deprecated Vibe config keys (`npm run audit:freshness`), optionally runs a deep `vibe -p` comparison against live docs and `vibe config schema` when `MISTRAL_API_KEY` is set, and opens/updates a `content-freshness` GitHub issue with findings and proposed fixes.
