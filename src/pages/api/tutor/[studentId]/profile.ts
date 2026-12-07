// GET /api/tutor/:studentId/profile?pace=thorough&aiTools=chat-assistants:
// the tutor saves profile answers (Interview, Surfaces) as query fields. A
// GET, so Vibe Work can open it with Open URL. With no fields, it returns
// the profile as saved.

import { env } from "cloudflare:workers";
import type { APIRoute } from "astro";
import { syncLearnerToD1 } from "../../../../lib/analytics";
import { profileBodyFromQuery, validateProfile } from "../../../../lib/profile";
import { updateProfile } from "../../../../lib/progress";
import { TUTOR_HEADERS, tutorJson } from "../../../../lib/tutor";
import { loadTutorRequest, sortedLessons } from "../../../../lib/tutor-context";

export const prerender = false;

export const OPTIONS: APIRoute = async () =>
  new Response(null, { status: 204, headers: TUTOR_HEADERS });

export const GET: APIRoute = async ({ params, request }) => {
  const req = await loadTutorRequest(env.PROGRESS, params, request);
  if (!req.ok) return req.response;

  const body = profileBodyFromQuery(req.url.searchParams);
  if (Object.keys(body).length === 0) {
    return tutorJson(200, { profile: req.progress.profile ?? {}, saved: [] });
  }
  const { profile, errors } = validateProfile(body);
  if (errors.length > 0) return tutorJson(400, { error: errors.join("; ") });

  const updated = await updateProfile(env.PROGRESS, req.studentId, profile);
  if (!updated) return tutorJson(404, { error: "Student not found" });
  const lessons = await sortedLessons();
  await syncLearnerToD1(
    env.DB,
    req.studentId,
    { ...req.progress, profile: updated },
    lessons.map((l) => l.slug),
  );

  return tutorJson(200, { profile: updated, saved: Object.keys(profile) });
};
