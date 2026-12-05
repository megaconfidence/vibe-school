// Active surface & current lesson sync endpoint (#8).
// Keeps the browser and the learner's active Vibe surface pointed at the same
// lesson without ever resetting progress.

import { getCollection } from "astro:content";
import { env } from "cloudflare:workers";
import type { APIRoute } from "astro";
import { syncLearnerToD1 } from "../../../lib/analytics";
import { parseSurface } from "../../../lib/artifacts";
import { updateActiveSession, withPathSummary } from "../../../lib/progress";
import { parseJsonObject } from "../../../lib/request-body";
import { isValidStudentId } from "../../../lib/student-id";
import { getValidSlugs, validateSlug } from "../../../lib/valid-slugs";

export const prerender = false;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "PUT, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function jsonError(status: number, message: string) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });
}

export const OPTIONS: APIRoute = async () => {
  return new Response(null, { status: 204, headers: corsHeaders });
};

export const PUT: APIRoute = async ({ params, request }) => {
  const { studentId } = params;
  if (!studentId || !isValidStudentId(studentId)) {
    return jsonError(400, "Invalid student ID format");
  }

  const parsed = await parseJsonObject(request);
  if (!parsed.ok) return jsonError(400, parsed.error);
  const body = parsed.body;

  const surface = parseSurface(body.surface);
  if (!surface.ok) return jsonError(400, surface.error);

  let lessonSlug: string | undefined;
  if (body.lessonSlug !== undefined && body.lessonSlug !== null) {
    if (typeof body.lessonSlug !== "string") {
      return jsonError(400, "Invalid lessonSlug: must be a string");
    }
    const { lessonSlugs } = await getValidSlugs();
    const slugErr = validateSlug(body.lessonSlug, lessonSlugs, "lesson");
    if (slugErr) return jsonError(400, slugErr);
    lessonSlug = body.lessonSlug;
  }

  if (!surface.surface && !lessonSlug) {
    return jsonError(400, "Provide surface, lessonSlug, or both");
  }

  const updated = await updateActiveSession(env.PROGRESS, studentId, {
    surface: surface.surface,
    lessonSlug,
  });
  if (!updated) {
    return jsonError(404, "Student not found");
  }

  const lessons = await getCollection("lessons");
  const slugs = lessons
    .sort((a, b) => a.data.order - b.data.order)
    .map((l) => l.data.slug);
  await syncLearnerToD1(env.DB, studentId, updated, slugs);

  return new Response(JSON.stringify(withPathSummary(updated, slugs)), {
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });
};
