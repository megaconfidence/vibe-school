// GET /api/tutor/:studentId/lessons/:slug?surface=work: start a lesson.
// Reports where the student is, so their browser follows, and returns the
// lesson with its tutor links. A GET, so Vibe Work can open it with Open URL.

import { env } from "cloudflare:workers";
import type { APIRoute } from "astro";
import { syncLearnerToD1 } from "../../../../../lib/analytics";
import { updateActiveSession } from "../../../../../lib/progress";
import {
  lessonPayload,
  startInstructions,
  TUTOR_HEADERS,
  tutorJson,
} from "../../../../../lib/tutor";
import {
  loadTutorRequest,
  sortedLessons,
} from "../../../../../lib/tutor-context";

export const prerender = false;

export const OPTIONS: APIRoute = async () =>
  new Response(null, { status: 204, headers: TUTOR_HEADERS });

export const GET: APIRoute = async ({ params, request }) => {
  const req = await loadTutorRequest(env.PROGRESS, params, request);
  if (!req.ok) return req.response;

  const lessons = await sortedLessons();
  const lesson = lessons.find((l) => l.slug === params.slug);
  if (!lesson) {
    return tutorJson(404, {
      error: `Lesson not found. Every lesson is listed at ${req.origin}/api/lessons.`,
    });
  }
  const slugs = lessons.map((l) => l.slug);

  const updated = await updateActiveSession(env.PROGRESS, req.studentId, {
    surface: req.surface,
    lessonSlug: lesson.slug,
  });
  const progress = updated ?? req.progress;
  if (updated) await syncLearnerToD1(env.DB, req.studentId, updated, slugs);

  const done = progress.completedLessons.some((l) => l.slug === lesson.slug);
  return tutorJson(200, {
    ...lessonPayload(lesson, {
      origin: req.origin,
      allSlugs: slugs,
      profile: progress.profile ?? {},
      studentId: req.studentId,
      surface: req.surface,
    }),
    complete: done,
    instructions: startInstructions(done),
  });
};
