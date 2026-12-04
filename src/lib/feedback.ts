// Public learner feedback validation, D1 persistence, and optional Notion forwarding.

import { isValidStudentId } from "./student-id";
import { SURFACES, type Surface } from "./tracks";

export const FEEDBACK_KINDS = [
  "bug",
  "unclear",
  "outdated",
  "idea",
  "praise",
] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

export const FEEDBACK_KIND_LABELS: Record<FeedbackKind, string> = {
  bug: "Broken step or bug",
  unclear: "Confusing or unclear",
  outdated: "Outdated info",
  idea: "Suggestion or idea",
  praise: "Something worked great",
};

export const MIN_FEEDBACK_LENGTH = 5;
export const MAX_FEEDBACK_LENGTH = 2000;

export interface FeedbackInput {
  kind: FeedbackKind;
  message: string;
  page?: string;
  lessonSlug?: string;
  surface?: Surface;
  studentId?: string;
  rating?: number;
  contact?: string;
}

export interface FeedbackRecord extends FeedbackInput {
  id: string;
  userAgent?: string;
  notionSynced: boolean;
  createdAt: string;
}

export type FeedbackValidationResult =
  | { ok: true; spam: true }
  | { ok: true; spam: false; data: FeedbackInput }
  | { ok: false; error: string };

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;

export function validateFeedbackInput(
  body: Record<string, unknown>,
): FeedbackValidationResult {
  // Silent honeypot drop for bots.
  if (typeof body.website === "string" && body.website.trim().length > 0) {
    return { ok: true, spam: true };
  }

  const errors: string[] = [];

  const kind = body.kind;
  if (
    typeof kind !== "string" ||
    !(FEEDBACK_KINDS as readonly string[]).includes(kind)
  ) {
    errors.push(`Invalid kind: must be one of ${FEEDBACK_KINDS.join(", ")}`);
  }

  const rawMessage =
    typeof body.message === "string" ? body.message.trim() : "";
  if (rawMessage.length < MIN_FEEDBACK_LENGTH) {
    errors.push(
      `Message must be at least ${MIN_FEEDBACK_LENGTH} characters long`,
    );
  } else if (rawMessage.length > MAX_FEEDBACK_LENGTH) {
    errors.push(`Message must be at most ${MAX_FEEDBACK_LENGTH} characters`);
  }

  let page: string | undefined;
  if (body.page !== undefined && body.page !== null && body.page !== "") {
    if (typeof body.page !== "string" || body.page.trim().length > 200) {
      errors.push("Invalid page: must be a string up to 200 characters");
    } else {
      page = body.page.trim();
    }
  }

  let lessonSlug: string | undefined;
  if (
    body.lessonSlug !== undefined &&
    body.lessonSlug !== null &&
    body.lessonSlug !== ""
  ) {
    if (
      typeof body.lessonSlug !== "string" ||
      !SLUG_RE.test(body.lessonSlug.trim())
    ) {
      errors.push("Invalid lessonSlug: must be a lowercase slug");
    } else {
      lessonSlug = body.lessonSlug.trim();
    }
  }

  let surface: Surface | undefined;
  if (
    body.surface !== undefined &&
    body.surface !== null &&
    body.surface !== ""
  ) {
    if (
      typeof body.surface !== "string" ||
      !(SURFACES as readonly string[]).includes(body.surface)
    ) {
      errors.push(`Invalid surface: must be one of ${SURFACES.join(", ")}`);
    } else {
      surface = body.surface as Surface;
    }
  }

  let studentId: string | undefined;
  if (
    body.studentId !== undefined &&
    body.studentId !== null &&
    body.studentId !== ""
  ) {
    if (
      typeof body.studentId !== "string" ||
      !isValidStudentId(body.studentId.trim())
    ) {
      errors.push("Invalid studentId format");
    } else {
      studentId = body.studentId.trim();
    }
  }

  let rating: number | undefined;
  if (body.rating !== undefined && body.rating !== null && body.rating !== "") {
    if (
      typeof body.rating !== "number" ||
      !Number.isInteger(body.rating) ||
      body.rating < 1 ||
      body.rating > 5
    ) {
      errors.push("Invalid rating: must be an integer between 1 and 5");
    } else {
      rating = body.rating;
    }
  }

  let contact: string | undefined;
  if (
    body.contact !== undefined &&
    body.contact !== null &&
    body.contact !== ""
  ) {
    if (typeof body.contact !== "string" || body.contact.trim().length > 160) {
      errors.push("Invalid contact: must be a string up to 160 characters");
    } else {
      contact = body.contact.trim();
    }
  }

  if (errors.length > 0) {
    return { ok: false, error: errors.join("; ") };
  }

  return {
    ok: true,
    spam: false,
    data: {
      kind: kind as FeedbackKind,
      message: rawMessage,
      ...(page ? { page } : {}),
      ...(lessonSlug ? { lessonSlug } : {}),
      ...(surface ? { surface } : {}),
      ...(studentId ? { studentId } : {}),
      ...(rating !== undefined ? { rating } : {}),
      ...(contact ? { contact } : {}),
    },
  };
}

const CREATE_FEEDBACK_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS feedback (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL,
    message TEXT NOT NULL,
    page TEXT,
    lesson_slug TEXT,
    surface TEXT,
    student_id TEXT,
    rating INTEGER,
    contact TEXT,
    user_agent TEXT,
    notion_synced INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )
`;

/** Persist a feedback submission in Cloudflare D1. */
export async function saveFeedbackToD1(
  db: D1Database,
  record: FeedbackRecord,
): Promise<void> {
  await db.prepare(CREATE_FEEDBACK_TABLE_SQL).run();
  await db
    .prepare(
      `INSERT INTO feedback
        (id, kind, message, page, lesson_slug, surface, student_id, rating, contact, user_agent, notion_synced, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)`,
    )
    .bind(
      record.id,
      record.kind,
      record.message,
      record.page ?? null,
      record.lessonSlug ?? null,
      record.surface ?? null,
      record.studentId ?? null,
      record.rating ?? null,
      record.contact ?? null,
      record.userAgent ?? null,
      record.notionSynced ? 1 : 0,
      record.createdAt,
    )
    .run();
}

/** Mark a D1 feedback row as synced to Notion. */
export async function markFeedbackNotionSynced(
  db: D1Database,
  id: string,
): Promise<void> {
  await db
    .prepare("UPDATE feedback SET notion_synced = 1 WHERE id = ?1")
    .bind(id)
    .run();
}

/**
 * Optionally forward a feedback entry to a Notion database when
 * NOTION_TOKEN and NOTION_DATABASE_ID are configured. Fails soft so learner
 * submissions always succeed even if Notion is unreachable.
 */
export async function forwardFeedbackToNotion(
  record: FeedbackRecord,
  config: { token?: string; databaseId?: string },
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  const token = config.token?.trim();
  const databaseId = config.databaseId?.trim();
  if (!token || !databaseId) return false;

  const target = record.lessonSlug
    ? `lesson:${record.lessonSlug}`
    : record.page || "site";
  const title = `[${record.kind}] ${target}`;

  const metaLines = [
    `Category: ${FEEDBACK_KIND_LABELS[record.kind]} (${record.kind})`,
    record.lessonSlug ? `Lesson: ${record.lessonSlug}` : null,
    record.page ? `Page: ${record.page}` : null,
    record.surface ? `Surface: ${record.surface}` : null,
    record.rating !== undefined ? `Rating: ${record.rating}/5` : null,
    record.studentId ? `Student ID: ${record.studentId}` : null,
    record.contact ? `Contact: ${record.contact}` : null,
    `Submitted: ${record.createdAt}`,
    `Feedback ID: ${record.id}`,
  ].filter(Boolean);

  try {
    const res = await fetchImpl("https://api.notion.com/v1/pages", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Notion-Version": "2022-06-28",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        parent: { database_id: databaseId },
        properties: {
          Name: {
            title: [{ text: { content: title.slice(0, 120) } }],
          },
        },
        children: [
          {
            object: "block",
            type: "paragraph",
            paragraph: {
              rich_text: [{ type: "text", text: { content: record.message } }],
            },
          },
          {
            object: "block",
            type: "callout",
            callout: {
              rich_text: [
                { type: "text", text: { content: metaLines.join("\n") } },
              ],
            },
          },
        ],
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
