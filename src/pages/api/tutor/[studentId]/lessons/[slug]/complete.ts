// GET /api/tutor/:studentId/lessons/:slug/complete?surface=work: the tutor
// records the lesson, and gets the next lesson on the student's path back,
// so it can carry straight on. A GET, so Vibe Work can open it with Open URL.
// Optional: artifacts=kind:name,kind:name and model=<model id>.

import { env } from "cloudflare:workers";
import type { APIRoute } from "astro";
import { syncLearnerToD1 } from "../../../../../../lib/analytics";
import { nextAfter, resolveStudentPath } from "../../../../../../lib/paths";
import { markLessonComplete } from "../../../../../../lib/progress";
import {
  completeInstructions,
  nextStep,
  parseArtifactsParam,
  parseModelParam,
  pathSummary,
  TUTOR_HEADERS,
  tutorJson,
} from "../../../../../../lib/tutor";
import {
  loadTutorRequest,
  sortedLessons,
} from "../../../../../../lib/tutor-context";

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
  const artifacts = parseArtifactsParam(
    req.url.searchParams.getAll("artifacts"),
  );
  if (!artifacts.ok) return tutorJson(400, { error: artifacts.error });
  const model = parseModelParam(req.url.searchParams.get("model"));

  // Where the tutor goes next: the session moves there in the same write, so
  // the student's browser can follow.
  const slugs = lessons.map((l) => l.slug);
  const done = new Set(req.progress.completedLessons.map((l) => l.slug));
  done.add(lesson.slug);
  const nextSlug = nextAfter(
    lesson.slug,
    resolveStudentPath(req.progress.profile),
    slugs,
    done,
  );

  const progress = await markLessonComplete(
    env.PROGRESS,
    req.studentId,
    lesson.slug,
    "agent",
    {
      model,
      surface: req.surface,
      artifacts: artifacts.artifacts,
      ...(nextSlug
        ? { activeSession: { surface: req.surface, lessonSlug: nextSlug } }
        : {}),
    },
  );
  if (!progress) return tutorJson(404, { error: "Student not found" });
  await syncLearnerToD1(env.DB, req.studentId, progress, slugs);

  const summary = pathSummary(
    progress.profile,
    slugs,
    new Set(progress.completedLessons.map((l) => l.slug)),
  );
  const nextLesson = lessons.find((l) => l.slug === nextSlug) ?? null;
  const next = nextLesson
    ? nextStep(lesson.slug, nextLesson, {
        origin: req.origin,
        allSlugs: slugs,
        profile: progress.profile ?? {},
        studentId: req.studentId,
        surface: req.surface,
      })
    : null;

  return tutorJson(200, {
    completed: { slug: lesson.slug, title: lesson.title },
    progress: summary,
    pathComplete: next === null,
    certificateUrl: `${req.origin}/trophy`,
    next,
    instructions: completeInstructions({
      origin: req.origin,
      completedSlug: lesson.slug,
      completedTitle: lesson.title,
      done: summary.done,
      total: summary.total,
      pathLabel: summary.pathLabel,
      next,
    }),
  });
};
