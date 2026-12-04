# Changelog

All notable changes to Vibe School are documented here and mirrored in [GitHub Releases](https://github.com/megaconfidence/vibe-school/releases).

## [Unreleased]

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
