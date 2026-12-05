import { beforeEach, describe, expect, it } from "vitest";
import {
  createStudent,
  getProfile,
  getProgress,
  markExerciseComplete,
  markExerciseIncomplete,
  markLessonComplete,
  markLessonIncomplete,
  mergeStudentProgress,
  resetProgress,
  updateActiveSession,
  updateProfile,
  withPathSummary,
} from "./progress";

// Minimal in-memory stand-in for the subset of KVNamespace this module uses.
function createFakeKv(): KVNamespace {
  const store = new Map<string, string>();
  return {
    get: async (key: string, type?: string) => {
      const raw = store.get(key) ?? null;
      if (raw === null) return null;
      return type === "json" ? JSON.parse(raw) : raw;
    },
    put: async (key: string, value: string) => {
      store.set(key, value);
    },
  } as unknown as KVNamespace;
}

describe("createStudent", () => {
  let kv: KVNamespace;

  beforeEach(() => {
    kv = createFakeKv();
  });

  it("creates empty progress for a given student id", async () => {
    const progress = await createStudent(kv, "curious-hacker-2019");
    expect(progress.completedLessons).toEqual([]);
    expect(progress.completedExercises).toEqual([]);
    expect(progress.createdAt).toBe(progress.updatedAt);
  });

  it("stores an optional device id", async () => {
    await createStudent(kv, "curious-hacker-2019", "device-abc");
    const progress = await getProgress(kv, "curious-hacker-2019");
    expect(progress?.deviceId).toBe("device-abc");
  });

  it("persists progress so it can be read back", async () => {
    await createStudent(kv, "curious-hacker-2019");
    const progress = await getProgress(kv, "curious-hacker-2019");
    expect(progress).not.toBeNull();
    expect(progress?.completedLessons).toEqual([]);
  });
});

describe("getProgress", () => {
  it("returns null for an unknown student", async () => {
    const kv = createFakeKv();
    expect(await getProgress(kv, "nobody-here-0000")).toBeNull();
  });
});

describe("markLessonComplete", () => {
  it("adds a lesson entry with source and timestamp", async () => {
    const kv = createFakeKv();
    await createStudent(kv, "curious-hacker-2019");

    const progress = await markLessonComplete(
      kv,
      "curious-hacker-2019",
      "installation",
      "agent",
      "mistral-large-4",
    );
    expect(progress?.completedLessons).toHaveLength(1);
    expect(progress?.completedLessons[0]).toMatchObject({
      slug: "installation",
      source: "agent",
      model: "mistral-large-4",
    });
  });

  it("defaults to browser source", async () => {
    const kv = createFakeKv();
    await createStudent(kv, "curious-hacker-2019");
    const progress = await markLessonComplete(
      kv,
      "curious-hacker-2019",
      "installation",
    );
    expect(progress?.completedLessons[0].source).toBe("browser");
  });

  it("is idempotent", async () => {
    const kv = createFakeKv();
    await createStudent(kv, "curious-hacker-2019");

    await markLessonComplete(kv, "curious-hacker-2019", "installation");
    const progress = await markLessonComplete(
      kv,
      "curious-hacker-2019",
      "installation",
    );
    expect(progress?.completedLessons).toHaveLength(1);
  });

  it("returns null for an unknown student", async () => {
    const kv = createFakeKv();
    expect(
      await markLessonComplete(kv, "nobody-here-0000", "installation"),
    ).toBeNull();
  });
});

describe("markLessonIncomplete", () => {
  it("removes a completed lesson", async () => {
    const kv = createFakeKv();
    await createStudent(kv, "curious-hacker-2019");
    await markLessonComplete(kv, "curious-hacker-2019", "installation");

    const progress = await markLessonIncomplete(
      kv,
      "curious-hacker-2019",
      "installation",
    );
    expect(progress?.completedLessons).toEqual([]);
  });
});

describe("markExerciseComplete / markExerciseIncomplete", () => {
  it("adds and removes an exercise entry", async () => {
    const kv = createFakeKv();
    await createStudent(kv, "curious-hacker-2019");

    const added = await markExerciseComplete(
      kv,
      "curious-hacker-2019",
      "build-a-website",
    );
    expect(added?.completedExercises).toHaveLength(1);

    const removed = await markExerciseIncomplete(
      kv,
      "curious-hacker-2019",
      "build-a-website",
    );
    expect(removed?.completedExercises).toEqual([]);
  });
});

describe("resetProgress", () => {
  it("clears lessons and exercises but keeps profile and createdAt", async () => {
    const kv = createFakeKv();
    await createStudent(kv, "curious-hacker-2019");
    await markLessonComplete(kv, "curious-hacker-2019", "installation");
    await markExerciseComplete(kv, "curious-hacker-2019", "build-a-website");
    await updateProfile(kv, "curious-hacker-2019", { os: "macos" });

    const before = await getProgress(kv, "curious-hacker-2019");
    const progress = await resetProgress(kv, "curious-hacker-2019");

    expect(progress?.completedLessons).toEqual([]);
    expect(progress?.completedExercises).toEqual([]);
    expect(progress?.profile?.os).toBe("macos");
    expect(progress?.createdAt).toBe(before?.createdAt);
  });
});

describe("getProfile / updateProfile", () => {
  it("returns an empty object when no profile has been set", async () => {
    const kv = createFakeKv();
    await createStudent(kv, "curious-hacker-2019");
    expect(await getProfile(kv, "curious-hacker-2019")).toEqual({});
  });

  it("merges partial profile updates", async () => {
    const kv = createFakeKv();
    await createStudent(kv, "curious-hacker-2019");

    await updateProfile(kv, "curious-hacker-2019", { os: "macos" });
    const profile = await updateProfile(kv, "curious-hacker-2019", {
      terminalComfort: "very",
    });

    expect(profile).toEqual({ os: "macos", terminalComfort: "very" });
  });

  it("returns null for an unknown student", async () => {
    const kv = createFakeKv();
    expect(await getProfile(kv, "nobody-here-0000")).toBeNull();
  });
});

describe("getProgress legacy records", () => {
  it("migrates string entries to objects with source browser", async () => {
    const kv = createFakeKv();
    await kv.put(
      "student:curious-hacker-2019",
      JSON.stringify({
        completedLessons: ["installation"],
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-02T00:00:00.000Z",
      }),
    );
    const progress = await getProgress(kv, "curious-hacker-2019");
    expect(progress?.completedLessons).toEqual([
      {
        slug: "installation",
        completedAt: "2026-01-02T00:00:00.000Z",
        source: "browser",
      },
    ]);
    expect(progress?.completedExercises).toEqual([]);
  });
});

describe("completion extras", () => {
  it("stores surface and artifacts, and reset clears them", async () => {
    const kv = createFakeKv();
    await createStudent(kv, "steady-mistral-4821");
    const p = await markLessonComplete(
      kv,
      "steady-mistral-4821",
      "skills",
      "agent",
      {
        model: "mistral-large-4",
        surface: "vscode",
        artifacts: [{ kind: "skill", name: "new-command" }],
      },
    );
    expect(p?.completedLessons[0]).toMatchObject({
      slug: "skills",
      surface: "vscode",
      model: "mistral-large-4",
    });
    expect(p?.artifacts).toMatchObject([
      {
        kind: "skill",
        name: "new-command",
        lesson: "skills",
        surface: "vscode",
      },
    ]);
    expect(p?.surfacesUsed).toEqual(["vscode"]);

    const r = await resetProgress(kv, "steady-mistral-4821");
    expect(r?.artifacts).toEqual([]);
    expect(r?.surfacesUsed).toEqual([]);
  });

  it("still accepts a model string as the fifth argument", async () => {
    const kv = createFakeKv();
    await createStudent(kv, "steady-mistral-4821");
    const p = await markLessonComplete(
      kv,
      "steady-mistral-4821",
      "skills",
      "agent",
      "m1",
    );
    expect(p?.completedLessons[0].model).toBe("m1");
  });
});

describe("withPathSummary", () => {
  it("computes activePath, pathLessons, and nextLesson from profile", async () => {
    const kv = createFakeKv();
    await createStudent(kv, "steady-mistral-4821");
    await updateProfile(kv, "steady-mistral-4821", {
      role: "developer",
      surfaces: ["cli"],
    });
    await markLessonComplete(kv, "steady-mistral-4821", "installation");
    const progress = await getProgress(kv, "steady-mistral-4821");
    expect(progress).not.toBeNull();
    const all = [
      "installation",
      "interview",
      "surfaces",
      "cli",
      "vscode",
      "mcp",
      "plugins",
    ];
    // biome-ignore lint/style/noNonNullAssertion: asserted above
    const summary = withPathSummary(progress!, all);
    expect(summary.activePath).toBe("cli");
    expect(summary.pathLessons).toEqual([
      "installation",
      "interview",
      "surfaces",
      "cli",
      "mcp",
      "plugins",
    ]);
    expect(summary.nextLesson).toBe("interview");
  });
});

describe("updateActiveSession & mergeStudentProgress", () => {
  it("tracks active surface/lesson without resetting progress", async () => {
    const kv = createFakeKv();
    await createStudent(kv, "steady-mistral-4821");
    await markLessonComplete(kv, "steady-mistral-4821", "installation");

    const updated = await updateActiveSession(kv, "steady-mistral-4821", {
      surface: "vscode",
      lessonSlug: "skills",
    });
    expect(updated?.activeSession?.surface).toBe("vscode");
    expect(updated?.activeSession?.lessonSlug).toBe("skills");
    expect(updated?.completedLessons).toHaveLength(1);
    expect(updated?.surfacesUsed).toContain("vscode");
  });

  it("merges completions and surfaces non-destructively across student IDs", async () => {
    const kv = createFakeKv();
    await createStudent(kv, "steady-mistral-4821");
    await createStudent(kv, "swift-bise-1911");
    await markLessonComplete(
      kv,
      "steady-mistral-4821",
      "installation",
      "browser",
    );
    await markLessonComplete(kv, "swift-bise-1911", "skills", "agent", {
      surface: "cli",
      artifacts: [{ kind: "skill", name: "new-command" }],
    });

    const merged = await mergeStudentProgress(
      kv,
      "steady-mistral-4821",
      "swift-bise-1911",
    );
    expect(merged?.completedLessons.map((l) => l.slug).sort()).toEqual([
      "installation",
      "skills",
    ]);
    expect(merged?.surfacesUsed).toContain("cli");
    expect(merged?.artifacts).toHaveLength(1);
  });
});
