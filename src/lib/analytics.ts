// D1 learner analytics mirror and admin dashboard aggregations (#11).

import { PATH_LABELS, pathSlugs, resolveStudentPath, upNext } from "./paths";
import { getProgress, type StudentProgress } from "./progress";

const CREATE_LEARNERS_SQL = `
  CREATE TABLE IF NOT EXISTS learners (
    student_id TEXT PRIMARY KEY,
    device_id TEXT,
    mistral_user_id TEXT,
    mistral_email TEXT,
    mistral_name TEXT,
    active_path TEXT NOT NULL DEFAULT 'all',
    primary_surface TEXT,
    active_surface TEXT,
    active_lesson TEXT,
    active_session_at TEXT,
    role TEXT,
    pace TEXT,
    lessons_completed INTEGER NOT NULL DEFAULT 0,
    exercises_completed INTEGER NOT NULL DEFAULT 0,
    path_completed INTEGER NOT NULL DEFAULT 0,
    completed_lessons_json TEXT NOT NULL DEFAULT '[]',
    surfaces_used_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )
`;

const CREATE_FEEDBACK_SQL = `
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

/** Upsert a learner's summary row into D1 (fails soft when DB is absent). */
export async function syncLearnerToD1(
  db: D1Database | undefined,
  studentId: string,
  progress: StudentProgress,
  allLessonSlugs: string[],
): Promise<void> {
  if (!db) return;
  try {
    await db.prepare(CREATE_LEARNERS_SQL).run();
    const activePath = resolveStudentPath(progress.profile);
    const doneSlugs = progress.completedLessons.map((l) => l.slug);
    const doneSet = new Set(doneSlugs);
    const pathList = pathSlugs(activePath, allLessonSlugs);
    const pathCompleted =
      pathList.length > 0 &&
      upNext(activePath, allLessonSlugs, doneSet) === null
        ? 1
        : 0;

    await db
      .prepare(
        `INSERT INTO learners (
          student_id, device_id, mistral_user_id, mistral_email, mistral_name,
          active_path, primary_surface, active_surface, active_lesson, active_session_at,
          role, pace, lessons_completed, exercises_completed, path_completed,
          completed_lessons_json, surfaces_used_json, created_at, updated_at
        ) VALUES (
          ?1, ?2, ?3, ?4, ?5,
          ?6, ?7, ?8, ?9, ?10,
          ?11, ?12, ?13, ?14, ?15,
          ?16, ?17, ?18, ?19
        )
        ON CONFLICT(student_id) DO UPDATE SET
          device_id = excluded.device_id,
          mistral_user_id = excluded.mistral_user_id,
          mistral_email = excluded.mistral_email,
          mistral_name = excluded.mistral_name,
          active_path = excluded.active_path,
          primary_surface = excluded.primary_surface,
          active_surface = excluded.active_surface,
          active_lesson = excluded.active_lesson,
          active_session_at = excluded.active_session_at,
          role = excluded.role,
          pace = excluded.pace,
          lessons_completed = excluded.lessons_completed,
          exercises_completed = excluded.exercises_completed,
          path_completed = excluded.path_completed,
          completed_lessons_json = excluded.completed_lessons_json,
          surfaces_used_json = excluded.surfaces_used_json,
          created_at = excluded.created_at,
          updated_at = excluded.updated_at`,
      )
      .bind(
        studentId,
        progress.deviceId ?? null,
        progress.linkedAccount?.mistralUserId ?? null,
        progress.linkedAccount?.email ?? null,
        progress.linkedAccount?.name ?? null,
        activePath,
        progress.profile?.surfaces?.[0] ?? null,
        progress.activeSession?.surface ?? null,
        progress.activeSession?.lessonSlug ?? null,
        progress.activeSession?.updatedAt ?? null,
        progress.profile?.role ?? null,
        progress.profile?.pace ?? null,
        progress.completedLessons.length,
        progress.completedExercises.length,
        pathCompleted,
        JSON.stringify(doneSlugs),
        JSON.stringify(progress.surfacesUsed),
        progress.createdAt,
        progress.updatedAt,
      )
      .run();
  } catch {
    // Analytics mirror never blocks learner requests.
  }
}

/** Backfill existing KV `student:*` records into D1. */
export async function backfillLearnersFromKV(
  kv: KVNamespace,
  db: D1Database,
  allLessonSlugs: string[],
): Promise<{ synced: number }> {
  let cursor: string | undefined;
  let synced = 0;

  do {
    const page = await kv.list({ prefix: "student:", cursor, limit: 100 });
    for (const key of page.keys) {
      const studentId = key.name.slice("student:".length);
      const progress = await getProgress(kv, studentId);
      if (progress) {
        await syncLearnerToD1(db, studentId, progress, allLessonSlugs);
        synced++;
      }
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);

  return { synced };
}

export interface LessonMeta {
  slug: string;
  title: string;
  order: number;
  track: string;
}

export interface AdminStats {
  generatedAt: string;
  totals: {
    totalLearners: number;
    activeLast7d: number;
    activeLast30d: number;
    startedAtLeastOne: number;
    pathCompletions: number;
    completionRatePct: number;
    avgLessonsCompleted: number;
    linkedAccounts: number;
    feedbackCount: number;
  };
  byPath: Array<{
    path: string;
    label: string;
    learners: number;
    completed: number;
    completionRatePct: number;
  }>;
  bySurface: Array<{
    surface: string;
    learners: number;
  }>;
  lessonFunnel: Array<{
    order: number;
    slug: string;
    title: string;
    track: string;
    completions: number;
    pctOfLearners: number;
  }>;
  recentFeedback: Array<{
    id: string;
    kind: string;
    message: string;
    lessonSlug: string | null;
    page: string | null;
    surface: string | null;
    rating: number | null;
    contact: string | null;
    studentId: string | null;
    createdAt: string;
  }>;
}

export async function getAdminStats(
  db: D1Database,
  lessons: LessonMeta[],
): Promise<AdminStats> {
  await db.prepare(CREATE_LEARNERS_SQL).run();
  await db.prepare(CREATE_FEEDBACK_SQL).run();

  const now = Date.now();
  const cutoff7d = new Date(now - 7 * 86_400_000).toISOString();
  const cutoff30d = new Date(now - 30 * 86_400_000).toISOString();

  const learnerRows = await db
    .prepare(
      `SELECT active_path, primary_surface, active_surface, mistral_user_id,
              lessons_completed, path_completed, completed_lessons_json,
              surfaces_used_json, updated_at
       FROM learners`,
    )
    .all<{
      active_path: string;
      primary_surface: string | null;
      active_surface: string | null;
      mistral_user_id: string | null;
      lessons_completed: number;
      path_completed: number;
      completed_lessons_json: string;
      surfaces_used_json: string;
      updated_at: string;
    }>();

  const feedbackCountRow = await db
    .prepare("SELECT COUNT(*) AS cnt FROM feedback")
    .first<{ cnt: number }>();

  const recentFeedbackRows = await db
    .prepare(
      `SELECT id, kind, message, lesson_slug, page, surface, rating, contact, student_id, created_at
       FROM feedback
       ORDER BY created_at DESC
       LIMIT 50`,
    )
    .all<{
      id: string;
      kind: string;
      message: string;
      lesson_slug: string | null;
      page: string | null;
      surface: string | null;
      rating: number | null;
      contact: string | null;
      student_id: string | null;
      created_at: string;
    }>();

  const rows = learnerRows.results ?? [];
  const totalLearners = rows.length;
  let activeLast7d = 0;
  let activeLast30d = 0;
  let startedAtLeastOne = 0;
  let pathCompletions = 0;
  let totalLessonsSum = 0;
  let linkedAccounts = 0;

  const pathCounts = new Map<string, { learners: number; completed: number }>();
  const surfaceCounts = new Map<string, number>();
  const lessonCounts = new Map<string, number>();

  for (const row of rows) {
    if (row.updated_at >= cutoff7d) activeLast7d++;
    if (row.updated_at >= cutoff30d) activeLast30d++;
    if (row.lessons_completed > 0) startedAtLeastOne++;
    if (row.path_completed) pathCompletions++;
    totalLessonsSum += row.lessons_completed;
    if (row.mistral_user_id) linkedAccounts++;

    const pKey = row.active_path || "all";
    const pBucket = pathCounts.get(pKey) ?? { learners: 0, completed: 0 };
    pBucket.learners++;
    if (row.path_completed) pBucket.completed++;
    pathCounts.set(pKey, pBucket);

    const surfaces = new Set<string>();
    if (row.primary_surface) surfaces.add(row.primary_surface);
    if (row.active_surface) surfaces.add(row.active_surface);
    try {
      for (const s of JSON.parse(row.surfaces_used_json || "[]") as string[]) {
        if (s) surfaces.add(s);
      }
    } catch {
      // ignore malformed JSON
    }
    for (const s of surfaces) {
      surfaceCounts.set(s, (surfaceCounts.get(s) ?? 0) + 1);
    }

    try {
      for (const slug of JSON.parse(
        row.completed_lessons_json || "[]",
      ) as string[]) {
        lessonCounts.set(slug, (lessonCounts.get(slug) ?? 0) + 1);
      }
    } catch {
      // ignore malformed JSON
    }
  }

  const byPath = [...pathCounts.entries()]
    .map(([path, stats]) => ({
      path,
      label: PATH_LABELS[path as keyof typeof PATH_LABELS] ?? path,
      learners: stats.learners,
      completed: stats.completed,
      completionRatePct: stats.learners
        ? Math.round((100 * stats.completed) / stats.learners)
        : 0,
    }))
    .sort((a, b) => b.learners - a.learners);

  const bySurface = [...surfaceCounts.entries()]
    .map(([surface, learners]) => ({ surface, learners }))
    .sort((a, b) => b.learners - a.learners);

  const lessonFunnel = [...lessons]
    .sort((a, b) => a.order - b.order)
    .map((l) => {
      const completions = lessonCounts.get(l.slug) ?? 0;
      return {
        order: l.order,
        slug: l.slug,
        title: l.title,
        track: l.track,
        completions,
        pctOfLearners: totalLearners
          ? Math.round((100 * completions) / totalLearners)
          : 0,
      };
    });

  return {
    generatedAt: new Date(now).toISOString(),
    totals: {
      totalLearners,
      activeLast7d,
      activeLast30d,
      startedAtLeastOne,
      pathCompletions,
      completionRatePct: totalLearners
        ? Math.round((100 * pathCompletions) / totalLearners)
        : 0,
      avgLessonsCompleted: totalLearners
        ? Math.round((10 * totalLessonsSum) / totalLearners) / 10
        : 0,
      linkedAccounts,
      feedbackCount: Number(feedbackCountRow?.cnt ?? 0),
    },
    byPath,
    bySurface,
    lessonFunnel,
    recentFeedback: (recentFeedbackRows.results ?? []).map((f) => ({
      id: f.id,
      kind: f.kind,
      message: f.message,
      lessonSlug: f.lesson_slug,
      page: f.page,
      surface: f.surface,
      rating: f.rating,
      contact: f.contact,
      studentId: f.student_id,
      createdAt: f.created_at,
    })),
  };
}
