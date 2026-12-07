// Copyright (c) 2026 Zeke Sikelianos
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import { getCollection } from "astro:content";
import { env } from "cloudflare:workers";
import type { APIRoute } from "astro";
import { syncLearnerToD1 } from "../../../lib/analytics";
import { validateProfile } from "../../../lib/profile";
import { getProfile, getProgress, updateProfile } from "../../../lib/progress";
import { parseJsonObject } from "../../../lib/request-body";
import { isValidStudentId } from "../../../lib/student-id";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, PUT, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function notFound(message: string) {
  return new Response(JSON.stringify({ error: message }), {
    status: 404,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });
}

function badRequest(message: string) {
  return new Response(JSON.stringify({ error: message }), {
    status: 400,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });
}

export const OPTIONS: APIRoute = async () => {
  return new Response(null, { status: 204, headers: corsHeaders });
};

export const GET: APIRoute = async ({ params }) => {
  const { studentId } = params;
  if (!studentId || !isValidStudentId(studentId)) {
    return badRequest("Invalid student ID format");
  }

  const profile = await getProfile(env.PROGRESS, studentId);
  if (profile === null) {
    return notFound("Student not found");
  }

  return new Response(JSON.stringify({ profile }), {
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });
};

export const PUT: APIRoute = async ({ params, request }) => {
  const { studentId } = params;
  if (!studentId || !isValidStudentId(studentId)) {
    return badRequest("Invalid student ID format");
  }

  const parsed = await parseJsonObject(request);
  if (!parsed.ok) return badRequest(parsed.error);
  const body = parsed.body;

  const { profile, errors } = validateProfile(body);
  if (errors.length > 0) {
    return badRequest(errors.join("; "));
  }
  if (Object.keys(profile).length === 0) {
    return badRequest("No valid profile fields provided");
  }

  const updated = await updateProfile(env.PROGRESS, studentId, profile);
  if (updated === null) {
    return notFound("Student not found");
  }

  if (env.DB) {
    const [full, lessons] = await Promise.all([
      getProgress(env.PROGRESS, studentId),
      getCollection("lessons"),
    ]);
    if (full) {
      const slugs = lessons
        .sort((a, b) => a.data.order - b.data.order)
        .map((l) => l.data.slug);
      await syncLearnerToD1(env.DB, studentId, full, slugs);
    }
  }

  return new Response(JSON.stringify({ profile: updated }), {
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });
};
