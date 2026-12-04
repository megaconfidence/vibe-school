import { describe, expect, it, vi } from "vitest";
import {
  FEEDBACK_KINDS,
  type FeedbackRecord,
  forwardFeedbackToNotion,
  saveFeedbackToD1,
  validateFeedbackInput,
} from "./feedback";

describe("validateFeedbackInput", () => {
  it("accepts a valid submission with optional fields", () => {
    const res = validateFeedbackInput({
      kind: "outdated",
      message: "The API key link moved to Code > Vibe CLI > Advanced.",
      lessonSlug: "installation",
      page: "/lessons/installation",
      surface: "cli",
      studentId: "steady-mistral-4821",
      rating: 4,
      contact: "dev@example.com",
    });
    expect(res).toEqual({
      ok: true,
      spam: false,
      data: {
        kind: "outdated",
        message: "The API key link moved to Code > Vibe CLI > Advanced.",
        lessonSlug: "installation",
        page: "/lessons/installation",
        surface: "cli",
        studentId: "steady-mistral-4821",
        rating: 4,
        contact: "dev@example.com",
      },
    });
  });

  it("silently flags honeypot submissions as spam", () => {
    expect(
      validateFeedbackInput({
        kind: "bug",
        message: "Buy cheap clicks",
        website: "https://spam.example",
      }),
    ).toEqual({ ok: true, spam: true });
  });

  it("rejects invalid kind, short message, and bad optional values", () => {
    const res = validateFeedbackInput({
      kind: "nope",
      message: "hi",
      surface: "fax",
      studentId: "bad-id",
      rating: 9,
      lessonSlug: "../etc",
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toContain("Invalid kind");
      expect(res.error).toContain("at least 5 characters");
      expect(res.error).toContain("Invalid surface");
      expect(res.error).toContain("Invalid studentId");
      expect(res.error).toContain("Invalid rating");
      expect(res.error).toContain("Invalid lessonSlug");
    }
  });

  it("supports every declared feedback kind", () => {
    for (const kind of FEEDBACK_KINDS) {
      const res = validateFeedbackInput({
        kind,
        message: "Clear and helpful lesson!",
      });
      expect(res.ok).toBe(true);
    }
  });
});

describe("saveFeedbackToD1", () => {
  it("creates the table and inserts bound parameters", async () => {
    const calls: { sql: string; args: unknown[] }[] = [];
    const fakeDb = {
      prepare: (sql: string) => ({
        bind: (...args: unknown[]) => ({
          run: async () => {
            calls.push({ sql, args });
            return { success: true };
          },
        }),
        run: async () => {
          calls.push({ sql, args: [] });
          return { success: true };
        },
      }),
    } as unknown as D1Database;

    const record: FeedbackRecord = {
      id: "fb-123",
      kind: "idea",
      message: "Add a dark mode certificate option.",
      lessonSlug: "skills",
      surface: "vscode",
      rating: 5,
      notionSynced: false,
      createdAt: "2026-12-04T20:00:00.000Z",
    };

    await saveFeedbackToD1(fakeDb, record);
    expect(calls).toHaveLength(2);
    expect(calls[0].sql).toContain("CREATE TABLE IF NOT EXISTS feedback");
    expect(calls[1].sql).toContain("INSERT INTO feedback");
    expect(calls[1].args).toEqual([
      "fb-123",
      "idea",
      "Add a dark mode certificate option.",
      null,
      "skills",
      "vscode",
      null,
      5,
      null,
      null,
      0,
      "2026-12-04T20:00:00.000Z",
    ]);
  });
});

describe("forwardFeedbackToNotion", () => {
  const sample: FeedbackRecord = {
    id: "fb-456",
    kind: "bug",
    message: "Timeout when starting fetch_server.",
    lessonSlug: "mcp",
    surface: "cli",
    notionSynced: false,
    createdAt: "2026-12-04T20:00:00.000Z",
  };

  it("skips when Notion credentials are not configured", async () => {
    const fetchMock = vi.fn();
    const synced = await forwardFeedbackToNotion(
      sample,
      {},
      fetchMock as unknown as typeof fetch,
    );
    expect(synced).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("posts to Notion API when configured and fails soft on errors", async () => {
    const okFetch = vi.fn(async () => new Response("{}", { status: 200 }));
    expect(
      await forwardFeedbackToNotion(
        sample,
        { token: "secret", databaseId: "db-id" },
        okFetch as unknown as typeof fetch,
      ),
    ).toBe(true);
    expect(okFetch).toHaveBeenCalledTimes(1);

    const errFetch = vi.fn(async () => {
      throw new Error("network down");
    });
    expect(
      await forwardFeedbackToNotion(
        sample,
        { token: "secret", databaseId: "db-id" },
        errFetch as unknown as typeof fetch,
      ),
    ).toBe(false);
  });
});
