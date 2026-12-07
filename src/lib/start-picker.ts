// Step 1 on /start: the app the learner uses Vibe in (Web, Desktop, the CLI
// or the VS Code extension) and, on Web and Desktop, the mode (Work or
// Code). Each pair is one Surface: the id saved on the profile and opened by
// lesson pages. Work mode is the same surface on Web and Desktop, so the app
// is also kept in this browser ("school:app") to tell the two apart. The
// pre-paint script in src/pages/start.astro has its own copy of
// decomposeStartSurface, and start-picker.test.ts keeps the two in step.

import type { Surface } from "./tracks";

export const START_APPS = ["web", "desktop", "cli", "vscode"] as const;
export type StartApp = (typeof START_APPS)[number];

export const START_MODES = ["work", "code"] as const;
export type StartMode = (typeof START_MODES)[number];

/** Web and Desktop have Work and Code modes; the CLI and VS Code are Code. */
export function hasModes(
  app: string | null | undefined,
): app is "web" | "desktop" {
  return app === "web" || app === "desktop";
}

/** The surface an app and mode lead to. Any mode but Work is Code. */
export function resolveStartSurface(
  app: string | null | undefined,
  mode: string | null | undefined,
): Surface {
  if (hasModes(app)) {
    if (mode === "work") return "work";
    return app === "web" ? "code-web" : "desktop";
  }
  return app === "vscode" ? "vscode" : "cli";
}

/** A saved surface as the app and mode to show. Work mode is on Web and
 * Desktop, so `savedApp` picks between them: Web, unless it says Desktop. */
export function decomposeStartSurface(
  surface: string | null | undefined,
  savedApp?: string | null,
): { app: StartApp; mode: StartMode } {
  switch (surface) {
    case "work":
      return { app: savedApp === "desktop" ? "desktop" : "web", mode: "work" };
    case "code-web":
      return { app: "web", mode: "code" };
    case "desktop":
      return { app: "desktop", mode: "code" };
    case "vscode":
      return { app: "vscode", mode: "code" };
    default:
      return { app: "cli", mode: "code" };
  }
}

/**
 * The mode to select once the learner picks `app`. A mode they chose
 * (clicked, or saved before) stays, and the CLI and VS Code leave the mode
 * alone for the way back. Otherwise knowledge workers get Work mode, a move
 * between Web and Desktop keeps the mode on screen, and from the CLI or VS
 * Code, Web opens on Work and Desktop on Code.
 */
export function modeForApp(
  app: string | null | undefined,
  now: {
    /** The app selected before this pick. */
    from?: string | null;
    /** The mode selected now, shown or not. */
    mode?: string | null;
    /** Whether the learner chose that mode. */
    picked?: boolean;
    role?: string | null;
  } = {},
): StartMode {
  const mode: StartMode = now.mode === "work" ? "work" : "code";
  if (!hasModes(app) || now.picked) return mode;
  if (now.role === "knowledge-worker") return "work";
  if (hasModes(now.from)) return mode;
  return app === "desktop" ? "code" : "work";
}
