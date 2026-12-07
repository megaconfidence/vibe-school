// Copyright (c) 2026 Zeke Sikelianos
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import { env } from "cloudflare:workers";
import type { APIRoute } from "astro";
import { getProfile } from "../../../lib/progress";
import { isValidStudentId } from "../../../lib/student-id";
import { lessonPayload } from "../../../lib/tutor";
import { sortedLessons } from "../../../lib/tutor-context";

export const prerender = false;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

export const GET: APIRoute = async ({ params, request }) => {
  const lessons = await sortedLessons();
  const lesson = lessons.find((l) => l.slug === params.slug);

  if (!lesson) {
    return new Response(JSON.stringify({ error: "Lesson not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json", ...CORS_HEADERS },
    });
  }

  // With a known student: their pace, their path, and the tutor links.
  const studentId = new URL(request.url).searchParams.get("studentId");
  const known = studentId && isValidStudentId(studentId) ? studentId : null;
  const profile = known ? await getProfile(env.PROGRESS, known) : null;

  const body = lessonPayload(lesson, {
    origin: new URL(request.url).origin,
    allSlugs: lessons.map((l) => l.slug),
    profile,
    studentId: known,
  });

  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json", ...CORS_HEADERS },
  });
};

export const OPTIONS: APIRoute = async () => {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
};
