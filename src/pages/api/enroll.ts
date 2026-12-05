// Copyright (c) 2026 Zeke Sikelianos
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import { getCollection } from "astro:content";
import { env } from "cloudflare:workers";
import type { APIRoute } from "astro";
import { syncLearnerToD1 } from "../../lib/analytics";
import { createStudent, withPathSummary } from "../../lib/progress";
import { generateStudentId } from "../../lib/student-id";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export const OPTIONS: APIRoute = async () => {
  return new Response(null, { status: 204, headers: corsHeaders });
};

export const POST: APIRoute = async ({ request }) => {
  const kv = env.PROGRESS;
  const studentId = await generateStudentId(kv);

  let deviceId: string | undefined;
  try {
    const body = (await request.json()) as { deviceId?: unknown };
    if (typeof body?.deviceId === "string" && body.deviceId.length <= 128) {
      deviceId = body.deviceId;
    }
  } catch {
    // Body is optional; ignore parse errors
  }

  const [progress, lessons] = await Promise.all([
    createStudent(kv, studentId, deviceId),
    getCollection("lessons"),
  ]);
  const orderedSlugs = lessons
    .sort((a, b) => a.data.order - b.data.order)
    .map((l) => l.data.slug);

  await syncLearnerToD1(env.DB, studentId, progress, orderedSlugs);

  return new Response(
    JSON.stringify({
      studentId,
      progress: withPathSummary(progress, orderedSlugs),
    }),
    {
      status: 201,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders,
      },
    },
  );
};
