// Loading and checks shared by the tutor link routes in src/pages/api/tutor/
// (kept here: every file under src/pages/api is a route).

import { getCollection } from "astro:content";
import { parseSurface } from "./artifacts";
import { getProgress, type StudentProgress } from "./progress";
import { isValidStudentId } from "./student-id";
import type { Surface } from "./tracks";
import { type LessonData, tutorJson } from "./tutor";

/** Every lesson's frontmatter, in course order. */
export async function sortedLessons(): Promise<LessonData[]> {
  const lessons = await getCollection("lessons");
  return lessons.sort((a, b) => a.data.order - b.data.order).map((l) => l.data);
}

export type TutorRequest =
  | {
      ok: true;
      studentId: string;
      progress: StudentProgress;
      surface?: Surface;
      url: URL;
      origin: string;
    }
  | { ok: false; response: Response };

/** The student (who must exist) and the optional `surface` parameter. */
export async function loadTutorRequest(
  kv: KVNamespace,
  params: Record<string, string | undefined>,
  request: Request,
): Promise<TutorRequest> {
  const { studentId } = params;
  if (!studentId || !isValidStudentId(studentId)) {
    return {
      ok: false,
      response: tutorJson(400, { error: "Invalid student ID format" }),
    };
  }
  const url = new URL(request.url);
  const surface = parseSurface(url.searchParams.get("surface") || undefined);
  if (!surface.ok) {
    return { ok: false, response: tutorJson(400, { error: surface.error }) };
  }
  const progress = await getProgress(kv, studentId);
  if (!progress) {
    return {
      ok: false,
      response: tutorJson(404, {
        error: `Student not found. Check the student ID, or enroll at ${url.origin}/start.`,
      }),
    };
  }
  return {
    ok: true,
    studentId,
    progress,
    surface: surface.surface,
    url,
    origin: url.origin,
  };
}
