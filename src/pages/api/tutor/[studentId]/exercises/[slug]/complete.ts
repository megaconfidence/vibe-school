// GET /api/tutor/:studentId/exercises/:slug/complete?surface=work: the tutor
// records an exercise. A GET, so Vibe Work can open it with Open URL.
// Optional: artifacts=kind:name,kind:name and model=<model id>.

import { getCollection } from "astro:content";
import { env } from "cloudflare:workers";
import type { APIRoute } from "astro";
import { syncLearnerToD1 } from "../../../../../../lib/analytics";
import { markExerciseComplete } from "../../../../../../lib/progress";
import {
  parseArtifactsParam,
  parseModelParam,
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

  const exercises = await getCollection("exercises");
  const exercise = exercises.find((e) => e.data.slug === params.slug);
  if (!exercise) {
    return tutorJson(404, {
      error: `Exercise not found. Every exercise is listed at ${req.origin}/api/exercises.`,
    });
  }
  const artifacts = parseArtifactsParam(
    req.url.searchParams.getAll("artifacts"),
  );
  if (!artifacts.ok) return tutorJson(400, { error: artifacts.error });

  const progress = await markExerciseComplete(
    env.PROGRESS,
    req.studentId,
    exercise.data.slug,
    "agent",
    {
      model: parseModelParam(req.url.searchParams.get("model")),
      surface: req.surface,
      artifacts: artifacts.artifacts,
    },
  );
  if (!progress) return tutorJson(404, { error: "Student not found" });
  const lessons = await sortedLessons();
  await syncLearnerToD1(
    env.DB,
    req.studentId,
    progress,
    lessons.map((l) => l.slug),
  );

  return tutorJson(200, {
    completed: {
      kind: "exercise",
      slug: exercise.data.slug,
      title: exercise.data.title,
    },
    exercisesUrl: `${req.origin}/exercises`,
    instructions: `Saved: the "${exercise.data.title}" exercise is done, and the student's browser shows it. Congratulate them in one short line. If they want more practice, suggest another exercise from ${req.origin}/api/exercises. Don't ask them to mark anything complete.`,
  });
};
