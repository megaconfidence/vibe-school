// GET /api/tutor/:studentId/next?surface=work: start the first unfinished
// lesson on the student's path ("continue the course"), or say the path is
// done. A GET, so Vibe Work can open it with Open URL.

import { env } from "cloudflare:workers";
import type { APIRoute } from "astro";
import { syncLearnerToD1 } from "../../../../lib/analytics";
import { resolveStudentPath, upNext } from "../../../../lib/paths";
import { updateActiveSession } from "../../../../lib/progress";
import {
  lessonPayload,
  pathSummary,
  startInstructions,
  TUTOR_HEADERS,
  tutorJson,
} from "../../../../lib/tutor";
import { loadTutorRequest, sortedLessons } from "../../../../lib/tutor-context";

export const prerender = false;

export const OPTIONS: APIRoute = async () =>
  new Response(null, { status: 204, headers: TUTOR_HEADERS });

export const GET: APIRoute = async ({ params, request }) => {
  const req = await loadTutorRequest(env.PROGRESS, params, request);
  if (!req.ok) return req.response;

  const lessons = await sortedLessons();
  const slugs = lessons.map((l) => l.slug);
  const done = new Set(req.progress.completedLessons.map((l) => l.slug));
  const nextSlug = upNext(
    resolveStudentPath(req.progress.profile),
    slugs,
    done,
  );
  const lesson = lessons.find((l) => l.slug === nextSlug);
  if (!lesson) {
    const summary = pathSummary(req.progress.profile, slugs, done);
    return tutorJson(200, {
      pathComplete: true,
      progress: summary,
      certificateUrl: `${req.origin}/trophy`,
      instructions: `Every lesson on the student's ${summary.pathLabel} path is done. Congratulate them and share ${req.origin}/trophy for their certificate and sticker. The exercises at ${req.origin}/exercises are optional extra credit.`,
    });
  }

  const updated = await updateActiveSession(env.PROGRESS, req.studentId, {
    surface: req.surface,
    lessonSlug: lesson.slug,
  });
  const progress = updated ?? req.progress;
  if (updated) await syncLearnerToD1(env.DB, req.studentId, updated, slugs);

  return tutorJson(200, {
    ...lessonPayload(lesson, {
      origin: req.origin,
      allSlugs: slugs,
      profile: progress.profile ?? {},
      studentId: req.studentId,
      surface: req.surface,
    }),
    complete: false,
    instructions: startInstructions(false),
  });
};
