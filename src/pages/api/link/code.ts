// Create a short-lived 6-character code to link a Vibe Pass across surfaces (#9 Option C).

import { env } from "cloudflare:workers";
import type { APIRoute } from "astro";
import { parseSurface } from "../../../lib/artifacts";
import { createLinkCode } from "../../../lib/linking";
import { getProgress } from "../../../lib/progress";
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

  const studentId = parsed.body.studentId;
  if (typeof studentId !== "string" || !isValidStudentId(studentId)) {
    return jsonError(400, "Invalid studentId format");
  }

  const surface = parseSurface(parsed.body.surface);
  if (!surface.ok) return jsonError(400, surface.error);

  const existing = await getProgress(env.PROGRESS, studentId);
  if (!existing) {
    return jsonError(404, "Student not found");
  }

  const record = await createLinkCode(
    { db: env.DB, kv: env.PROGRESS },
    studentId,
    surface.surface,
  );

  return new Response(
    JSON.stringify({
      code: record.code,
      studentId: record.studentId,
      expiresAt: record.expiresAt,
    }),
    {
      status: 201,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    },
  );
};
