import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  decomposeStartSurface,
  hasModes,
  modeForApp,
  resolveStartSurface,
  START_APPS,
  START_MODES,
} from "./start-picker";
import { SURFACES } from "./tracks";

describe("resolveStartSurface", () => {
  it("maps each app and mode to one surface", () => {
    expect(resolveStartSurface("cli", "code")).toBe("cli");
    expect(resolveStartSurface("vscode", "code")).toBe("vscode");
    expect(resolveStartSurface("web", "work")).toBe("work");
    expect(resolveStartSurface("web", "code")).toBe("code-web");
    expect(resolveStartSurface("desktop", "work")).toBe("work");
    expect(resolveStartSurface("desktop", "code")).toBe("desktop");
  });

  it("ignores the mode on the CLI and VS Code", () => {
    expect(resolveStartSurface("cli", "work")).toBe("cli");
    expect(resolveStartSurface("vscode", "work")).toBe("vscode");
  });

  it("falls back to the CLI, and to Code mode", () => {
    expect(resolveStartSurface(null, null)).toBe("cli");
    expect(resolveStartSurface("nope", "work")).toBe("cli");
    expect(resolveStartSurface("web", null)).toBe("code-web");
  });

  it("reaches every surface", () => {
    const reached = START_APPS.flatMap((app) =>
      START_MODES.map((mode) => resolveStartSurface(app, mode)),
    );
    expect(new Set(reached)).toEqual(new Set(SURFACES));
  });
});

describe("decomposeStartSurface", () => {
  it("splits each surface into an app and a mode", () => {
    expect(decomposeStartSurface("code-web")).toEqual({
      app: "web",
      mode: "code",
    });
    expect(decomposeStartSurface("desktop")).toEqual({
      app: "desktop",
      mode: "code",
    });
    expect(decomposeStartSurface("vscode")).toEqual({
      app: "vscode",
      mode: "code",
    });
    expect(decomposeStartSurface("cli")).toEqual({ app: "cli", mode: "code" });
  });

  it("puts Work mode on Desktop only when that's the saved app", () => {
    expect(decomposeStartSurface("work", "desktop")).toEqual({
      app: "desktop",
      mode: "work",
    });
    for (const saved of ["web", "cli", "vscode", null, undefined]) {
      expect(decomposeStartSurface("work", saved)).toEqual({
        app: "web",
        mode: "work",
      });
    }
  });

  it("reads the saved app for Work mode only", () => {
    expect(decomposeStartSurface("code-web", "desktop")).toEqual({
      app: "web",
      mode: "code",
    });
    expect(decomposeStartSurface("cli", "desktop")).toEqual({
      app: "cli",
      mode: "code",
    });
  });

  it("falls back to the CLI", () => {
    expect(decomposeStartSurface(null)).toEqual({ app: "cli", mode: "code" });
    expect(decomposeStartSurface("nope", "web")).toEqual({
      app: "cli",
      mode: "code",
    });
  });

  it("undoes resolveStartSurface when the app is saved", () => {
    for (const app of START_APPS) {
      for (const mode of START_MODES) {
        if (!hasModes(app) && mode === "work") continue;
        expect(
          decomposeStartSurface(resolveStartSurface(app, mode), app),
        ).toEqual({ app, mode });
      }
    }
  });
});

describe("modeForApp", () => {
  it("keeps a mode the learner chose", () => {
    expect(
      modeForApp("desktop", { from: "cli", mode: "work", picked: true }),
    ).toBe("work");
    expect(
      modeForApp("web", {
        from: "vscode",
        mode: "code",
        picked: true,
        role: "knowledge-worker",
      }),
    ).toBe("code");
  });

  it("gives knowledge workers Work mode until they pick one", () => {
    for (const from of ["cli", "vscode", "web", "desktop"]) {
      for (const app of ["web", "desktop"]) {
        expect(
          modeForApp(app, { from, mode: "code", role: "knowledge-worker" }),
        ).toBe("work");
      }
    }
  });

  it("keeps the mode on screen between Web and Desktop", () => {
    expect(modeForApp("desktop", { from: "web", mode: "work" })).toBe("work");
    expect(modeForApp("web", { from: "desktop", mode: "code" })).toBe("code");
    expect(modeForApp("web", { from: "web", mode: "code" })).toBe("code");
  });

  it("opens Web on Work and Desktop on Code from the CLI or VS Code", () => {
    for (const from of ["cli", "vscode", null]) {
      expect(modeForApp("web", { from, mode: "code" })).toBe("work");
      expect(modeForApp("desktop", { from, mode: "work" })).toBe("code");
    }
  });

  it("leaves the mode alone on the CLI and VS Code", () => {
    expect(
      modeForApp("cli", {
        from: "web",
        mode: "work",
        role: "knowledge-worker",
      }),
    ).toBe("work");
    expect(modeForApp("vscode", { from: "desktop", mode: "code" })).toBe(
      "code",
    );
  });

  it("follows a learner who tries the CLI and comes back", () => {
    // Web defaults to Work, the CLI keeps it hidden, Desktop opens on Code.
    let mode = modeForApp("web", { from: "cli", mode: "code" });
    expect(mode).toBe("work");
    mode = modeForApp("cli", { from: "web", mode });
    expect(mode).toBe("work");
    expect(modeForApp("desktop", { from: "cli", mode })).toBe("code");
    // A clicked mode survives the same trip.
    expect(modeForApp("desktop", { from: "cli", mode, picked: true })).toBe(
      "work",
    );
  });
});

describe("the pre-paint script on /start", () => {
  // It runs before the bundle loads, so it can't import the helper: this
  // keeps its copy of decomposeStartSurface in step.
  const page = readFileSync("src/pages/start.astro", "utf8");
  const copy =
    /function decompose\(surface, savedApp\) \{[\s\S]*?\n\s*\}\n/.exec(
      page,
    )?.[0];

  it("restores the same app and mode as decomposeStartSurface", () => {
    expect(copy).toBeDefined();
    const decompose = new Function(`${copy}return decompose;`)();
    for (const surface of [...SURFACES, null, "nope"]) {
      for (const saved of [...START_APPS, null, "nope"]) {
        expect(decompose(surface, saved), `${surface} on ${saved}`).toEqual(
          decomposeStartSurface(surface, saved),
        );
      }
    }
  });
});
