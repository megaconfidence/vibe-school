// Claim a 6-character link code to pair a surface or browser with an existing
// Vibe Pass, non-destructively merging progress if another studentId is present.

import { getCollection } from "astro:content";
import { env } from "cloudflare:workers";
import type { APIRoute } from "astro";
import { syncLearnerToD1 } from "../../../lib/analytics";
import { parseSurface } from "../../../lib/artifacts";
import { claimLinkCode } from "../../../lib/linking";
import {
  getProgress,
  mergeStudentProgress,
  updateActiveSession,
  withPathSummary,
} from "../../../lib/progress";
import { parseJsonObject } from "../../../lib/request-body";
import { isValidStudentId } from "../../../lib/student-id";

export const prerender = false;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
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

export const POST: APIRoute = async ({ request }) => {
  const parsed = await parseJsonObject(request);
  if (!parsed.ok) return jsonError(400, parsed.error);

  const surface = parseSurface(parsed.body.surface);
  if (!surface.ok) return jsonError(400, surface.error);

  const currentStudentId = parsed.body.currentStudentId;
  if (
    currentStudentId !== undefined &&
    currentStudentId !== null &&
    currentStudentId !== "" &&
    (typeof currentStudentId !== "string" ||
      !isValidStudentId(currentStudentId))
  ) {
    return jsonError(400, "Invalid currentStudentId format");
  }

  const claimed = await claimLinkCode(
    { db: env.DB, kv: env.PROGRESS },
    parsed.body.code,
  );
  if (!claimed.ok) {
    return jsonError(claimed.status, claimed.error);
  }

  const targetId = claimed.record.studentId;
  let progress =
    typeof currentStudentId === "string" && currentStudentId !== targetId
      ? await mergeStudentProgress(env.PROGRESS, targetId, currentStudentId)
      : await getProgress(env.PROGRESS, targetId);

  if (!progress) {
    return jsonError(404, "Linked student record not found");
  }

  if (surface.surface) {
    progress =
      (await updateActiveSession(env.PROGRESS, targetId, {
        surface: surface.surface,
      })) ?? progress;
  }

  const lessons = await getCollection("lessons");
  const slugs = lessons
    .sort((a, b) => a.data.order - b.data.order)
    .map((l) => l.data.slug);
  await syncLearnerToD1(env.DB, targetId, progress, slugs);

  return new Response(
    JSON.stringify({
      studentId: targetId,
      progress: withPathSummary(progress, slugs),
    }),
    {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    },
  );
};
