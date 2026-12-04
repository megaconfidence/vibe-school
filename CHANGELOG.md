# Changelog

All notable changes to Vibe School are documented here and mirrored in [GitHub Releases](https://github.com/megaconfidence/vibe-school/releases).

## [Unreleased]

### Release 3 — Completion reward & learner feedback

- **Completion trophy, certificate & sticker (`/trophy`)**:
  - Added `/trophy`, unlocked when a learner finishes all lessons on their chosen path (with exercises framed as optional extra credit) (#15).
  - Generates downloadable Mistral-branded completion certificates (Light & Dark editions, 1600×1000 PNG + SVG) and transparent pixel trophy stickers (800×800 PNG + SVG) with optional client-side display name (#15).
  - Wired dashboard completion cards and final-lesson banners to `/trophy` (#15).
- **Public feedback form (`/feedback`, `POST /api/feedback`)**:
  - Added Cloudflare D1 database binding (`DB`) and `migrations/0001_feedback.sql` for storing public learner feedback (#7).
  - Added `POST /api/feedback` with validation, honeypot spam protection, D1 persistence (KV fallback when unbound), and optional Notion forwarding via `NOTION_TOKEN` + `NOTION_DATABASE_ID` secrets (#7).
  - Added the public `/feedback` page and contextual feedback links in the footer, lesson pages, `/contributing`, and `/llms.txt` (#7).

### Release 2 — Onboarding, drop-off & path-sync overhaul

- **Landing page & onboarding (`/`, `/start`)**:
  - Decluttered the landing page hero and moved the surface + role picker onto a dedicated `/start` onboarding screen with a clear Vibe Pass explanation (#1).
- **Installation (`lessons/installation`)**:
  - Trimmed and focused the lesson copy, folded CLI troubleshooting, clarified what a Vibe Pass is, and added a direct **Get your Vibe Pass** CTA for visitors (#5, #6).
- **Configuration handoff (`lessons/configuration`)**:
  - Added a dedicated `vibe-todo` handoff panel with surface-aware reopen steps and a copyable prompt for the next lesson, plus updated tutor instructions to mark completion and hand off before switching folders (#10).
- **Path sync across UI, API, and tutor (`/api/progress`, `/api/lessons`, `/api/profile`, `/llms.txt`, plugin)**:
  - Persisted `profile.path` and exposed `activePath`, `pathLessons`, `nextLesson`, `inPath`, and `pathOrder` via the API and OpenAPI schema so the tutor stays on the learner's active path (#12).
  - Added `mcp` and `plugins` to the `cli` (Terminal developer) path and renumbered the lesson sidebar rail sequentially per active path (labeling off-path views as `Extra`) (#12).
  - Rebuilt `public/plugin/vibe-school.zip`.

### Release 1 — Broken-lesson & accuracy hotfixes

- **Installation (`lessons/installation`)**:
  - Updated API key navigation path to **Code > Vibe CLI > Advanced** (#4).
  - Adjusted the install time estimate from 15 minutes to 5 minutes (#2).
- **MCP (`lessons/mcp`, `cheatsheet`)**:
  - Added `uvx mcp-server-fetch --help` cache warm-up guidance and `startup_timeout_sec = 60` to `fetch_server` configs to prevent cold-start timeouts while `uvx` installs packages (#13).
- **Agents, Automation & reference project (`lessons/agents`, `lessons/automation`, `examples/agents-skills-instructions`)**:
  - Removed deprecated Vibe 3.2.1 agent fields (`safety`, `permission = "always"`, and `[tools.bash] allowlist`) from `builder.toml` and `reviewer.toml`, keeping tool allowlists in `.vibe/config.toml` and documenting the agent vs. approval policy split accurately (#14).
  - Rebuilt `public/examples/agents-skills-instructions.zip`.
- **Release notes**:
  - Added `.github/release.yml` and `CHANGELOG.md` so each release's changes are captured consistently on GitHub.
