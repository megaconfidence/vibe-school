// Copyright (c) 2026 Zeke Sikelianos
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import { getCollection } from "astro:content";
import { env } from "cloudflare:workers";
import type { APIRoute } from "astro";
import { buildAgentInstructions } from "../../../lib/agent-instructions";
import { getProgress } from "../../../lib/progress";
import { isValidStudentId } from "../../../lib/student-id";
import { tutorLinks } from "../../../lib/tutor";

export const prerender = false;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

export const GET: APIRoute = async ({ params, request }) => {
  const exercises = await getCollection("exercises");
  const exercise = exercises.find((e) => e.data.slug === params.slug);

  if (!exercise) {
    return new Response(JSON.stringify({ error: "Exercise not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json", ...CORS_HEADERS },
    });
  }

  const url = new URL(request.url);
  // With a known student: the tutor links, to record the exercise.
  const studentId = url.searchParams.get("studentId");
  const known =
    studentId &&
    isValidStudentId(studentId) &&
    (await getProgress(env.PROGRESS, studentId))
      ? studentId
      : null;

  const body = {
    title: exercise.data.title,
    slug: exercise.data.slug,
    description: exercise.data.description,
    order: exercise.data.order,
    surfaces: exercise.data.surfaces,
    agentInstructions: buildAgentInstructions(exercise.data.agentInstructions, {
      origin: url.origin,
    }),
    ...(known
      ? { links: tutorLinks(url.origin, known, "exercise", exercise.data.slug) }
      : {}),
  };

  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json", ...CORS_HEADERS },
  });
};

export const OPTIONS: APIRoute = async () => {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
};
