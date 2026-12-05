import { describe, expect, it } from "vitest";
import { getAdminStats } from "./analytics";

describe("getAdminStats", () => {
  it("aggregates totals, paths, surfaces, funnel, and recent feedback", async () => {
    const now = new Date().toISOString();
    const learnerRows = [
      {
        active_path: "cli",
        primary_surface: "cli",
        active_surface: "cli",
        mistral_user_id: "usr-1",
        lessons_completed: 2,
        path_completed: 1,
        completed_lessons_json: JSON.stringify(["installation", "interview"]),
        surfaces_used_json: JSON.stringify(["cli", "vscode"]),
        updated_at: now,
      },
      {
        active_path: "vscode",
        primary_surface: "vscode",
        active_surface: null,
        mistral_user_id: null,
        lessons_completed: 1,
        path_completed: 0,
        completed_lessons_json: JSON.stringify(["installation"]),
        surfaces_used_json: JSON.stringify(["vscode"]),
        updated_at: "2020-01-01T00:00:00.000Z",
      },
    ];

    const fakeDb = {
      prepare: (sql: string) => ({
        run: async () => ({ success: true }),
        all: async () => {
          if (sql.includes("FROM learners")) return { results: learnerRows };
          return {
            results: [
              {
                id: "fb-1",
                kind: "praise",
                message: "Loved it!",
                lesson_slug: "installation",
                page: "/lessons/installation",
                surface: "cli",
                rating: 5,
                contact: null,
                student_id: "steady-mistral-4821",
                created_at: now,
              },
            ],
          };
        },
        first: async () => ({ cnt: 1 }),
      }),
    } as unknown as D1Database;

    const stats = await getAdminStats(fakeDb, [
      { slug: "installation", title: "Installation", order: 1, track: "start" },
      { slug: "interview", title: "Interview", order: 2, track: "start" },
    ]);

    expect(stats.totals.totalLearners).toBe(2);
    expect(stats.totals.activeLast7d).toBe(1);
    expect(stats.totals.pathCompletions).toBe(1);
    expect(stats.totals.completionRatePct).toBe(50);
    expect(stats.totals.linkedAccounts).toBe(1);
    expect(stats.totals.feedbackCount).toBe(1);
    expect(stats.lessonFunnel[0]).toMatchObject({
      slug: "installation",
      completions: 2,
      pctOfLearners: 100,
    });
    expect(stats.lessonFunnel[1]).toMatchObject({
      slug: "interview",
      completions: 1,
      pctOfLearners: 50,
    });
    expect(stats.bySurface).toEqual([
      { surface: "vscode", learners: 2 },
      { surface: "cli", learners: 1 },
    ]);
    expect(stats.recentFeedback).toHaveLength(1);
  });
});
