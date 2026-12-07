// Copyright (c) 2026 Zeke Sikelianos
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import {
  type Artifact,
  type ArtifactInput,
  mergeArtifacts,
  mergeSurfaces,
} from "./artifacts";
import { type PathId, pathSlugs, resolveStudentPath, upNext } from "./paths";
import type { Surface } from "./tracks";

export type CompletionSource = "browser" | "agent";

export interface CompletedLesson {
  slug: string;
  completedAt: string;
  source: CompletionSource;
  model?: string;
  surface?: Surface;
}

export interface StudentProfile {
  pace?: "fast" | "thorough";
  codingExperience?: "rookie" | "dabbler" | "builder" | "sage";
  aiTools?: string[];
  editor?: string;
  terminalComfort?: "none" | "some" | "very";
  learningStyle?: "concepts-first" | "hands-on" | "examples";
  depthPreference?: "brief" | "some-context" | "all-details";
  languages?: string[];
  surfaces?: string[];
  role?: "developer" | "team-lead" | "knowledge-worker";
  path?: PathId;
  os?: string;
}

export interface CompletedExercise {
  slug: string;
  completedAt: string;
  source: CompletionSource;
  model?: string;
  surface?: Surface;
}

export interface ActiveSession {
  surface?: Surface;
  lessonSlug?: string;
  updatedAt: string;
}

export interface LinkedAccount {
  mistralUserId: string;
  email?: string;
  name?: string;
  linkedAt: string;
}

export interface StudentProgress {
  completedLessons: CompletedLesson[];
  completedExercises: CompletedExercise[];
  profile?: StudentProfile;
  /** Things the student has built, reported by the tutor. */
  artifacts: Artifact[];
  /** Surfaces the tutor has run in, in the order first seen. */
  surfacesUsed: string[];
  /** Latest active surface/lesson reported by the browser or local tutor. */
  activeSession?: ActiveSession;
  /** Linked Mistral account metadata when signed in via OAuth. */
  linkedAccount?: LinkedAccount;
  createdAt: string;
  updatedAt: string;
  deviceId?: string;
}

export interface StudentProgressWithPath extends StudentProgress {
  /** Active learning path resolved from the student's profile. */
  activePath: PathId;
  /** Ordered lesson slugs on the student's active path. */
  pathLessons: string[];
  /** First incomplete lesson slug on the student's active path, or null if complete. */
  nextLesson: string | null;
}

/** Attach active path metadata to a progress record for API responses. */
export function withPathSummary(
  progress: StudentProgress,
  allLessonSlugs: string[],
): StudentProgressWithPath {
  const activePath = resolveStudentPath(progress.profile);
  const pathLessons = pathSlugs(activePath, allLessonSlugs);
  const done = new Set(progress.completedLessons.map((l) => l.slug));
  return {
    ...progress,
    activePath,
    pathLessons,
    nextLesson: upNext(activePath, allLessonSlugs, done),
  };
}

/** Optional extras a tutor can send with a completion. */
export interface CompletionExtras {
  model?: string;
  surface?: Surface;
  artifacts?: ArtifactInput[];
  /** Where the student goes next (the tutor moving on), in the same write. */
  activeSession?: { surface?: Surface; lessonSlug?: string };
}

function applyExtras(
  progress: StudentProgress,
  slug: string,
  kind: "lesson" | "exercise",
  extras: CompletionExtras,
  now: string,
): void {
  if (extras.artifacts && extras.artifacts.length > 0) {
    progress.artifacts = mergeArtifacts(progress.artifacts, extras.artifacts, {
      ...(kind === "lesson" ? { lesson: slug } : {}),
      surface: extras.surface,
      at: now,
    });
  }
  progress.surfacesUsed = mergeSurfaces(progress.surfacesUsed, extras.surface);
  if (extras.activeSession) {
    const prev = progress.activeSession;
    progress.activeSession = {
      surface: extras.activeSession.surface ?? prev?.surface,
      lessonSlug: extras.activeSession.lessonSlug ?? prev?.lessonSlug,
      updatedAt: now,
    };
  }
}

// Legacy records stored completedLessons as string[] and may lack completedExercises. Normalize on read.
function normalizeProgress(raw: {
  completedLessons: (string | CompletedLesson)[];
  completedExercises?: (string | CompletedExercise)[];
  profile?: StudentProfile;
  artifacts?: Artifact[];
  surfacesUsed?: string[];
  createdAt: string;
  updatedAt: string;
}): StudentProgress {
  return {
    ...raw,
    artifacts: raw.artifacts ?? [],
    surfacesUsed: raw.surfacesUsed ?? [],
    completedLessons: raw.completedLessons.map((entry) =>
      typeof entry === "string"
        ? {
            slug: entry,
            completedAt: raw.updatedAt,
            source: "browser" as CompletionSource,
          }
        : entry,
    ),
    completedExercises: (raw.completedExercises ?? []).map((entry) =>
      typeof entry === "string"
        ? {
            slug: entry,
            completedAt: raw.updatedAt,
            source: "browser" as CompletionSource,
          }
        : entry,
    ),
  };
}

function kvKey(studentId: string): string {
  return `student:${studentId}`;
}

/** Fetch a student's progress from KV. Returns null if not found. */
export async function getProgress(
  kv: KVNamespace,
  studentId: string,
): Promise<StudentProgress | null> {
  const raw = await kv.get<{
    completedLessons: (string | CompletedLesson)[];
    completedExercises?: (string | CompletedExercise)[];
    profile?: StudentProfile;
    artifacts?: Artifact[];
    surfacesUsed?: string[];
    createdAt: string;
    updatedAt: string;
  }>(kvKey(studentId), "json");
  return raw ? normalizeProgress(raw) : null;
}

/** Create a new student record in KV. Returns the initial progress object. */
export async function createStudent(
  kv: KVNamespace,
  studentId: string,
  deviceId?: string,
): Promise<StudentProgress> {
  const now = new Date().toISOString();
  const progress: StudentProgress = {
    completedLessons: [],
    completedExercises: [],
    artifacts: [],
    surfacesUsed: [],
    createdAt: now,
    updatedAt: now,
    ...(deviceId ? { deviceId } : {}),
  };
  await kv.put(kvKey(studentId), JSON.stringify(progress));
  return progress;
}

/**
 * Mark a lesson as complete for a student. Idempotent: marking an already-completed
 * lesson is a no-op. Returns the updated progress, or null if the student doesn't exist.
 */
export async function markLessonComplete(
  kv: KVNamespace,
  studentId: string,
  lessonSlug: string,
  source: CompletionSource = "browser",
  extras: CompletionExtras | string = {},
): Promise<StudentProgress | null> {
  const progress = await getProgress(kv, studentId);
  if (!progress) return null;
  // Older callers passed the model as a plain string.
  const opts: CompletionExtras =
    typeof extras === "string" ? { model: extras } : extras;
  const now = new Date().toISOString();

  if (!progress.completedLessons.some((l) => l.slug === lessonSlug)) {
    const entry: CompletedLesson = {
      slug: lessonSlug,
      completedAt: now,
      source,
    };
    if (opts.model) entry.model = opts.model;
    if (opts.surface) entry.surface = opts.surface;
    progress.completedLessons.push(entry);
  }
  applyExtras(progress, lessonSlug, "lesson", opts, now);
  progress.updatedAt = now;
  await kv.put(kvKey(studentId), JSON.stringify(progress));
  return progress;
}

/**
 * Mark an exercise as complete for a student. Idempotent: marking an already-completed
 * exercise is a no-op. Returns the updated progress, or null if the student doesn't exist.
 */
export async function markExerciseComplete(
  kv: KVNamespace,
  studentId: string,
  exerciseSlug: string,
  source: CompletionSource = "browser",
  extras: CompletionExtras | string = {},
): Promise<StudentProgress | null> {
  const progress = await getProgress(kv, studentId);
  if (!progress) return null;
  // Older callers passed the model as a plain string.
  const opts: CompletionExtras =
    typeof extras === "string" ? { model: extras } : extras;
  const now = new Date().toISOString();

  if (!progress.completedExercises.some((e) => e.slug === exerciseSlug)) {
    const entry: CompletedExercise = {
      slug: exerciseSlug,
      completedAt: now,
      source,
    };
    if (opts.model) entry.model = opts.model;
    if (opts.surface) entry.surface = opts.surface;
    progress.completedExercises.push(entry);
  }
  applyExtras(progress, exerciseSlug, "exercise", opts, now);
  progress.updatedAt = now;
  await kv.put(kvKey(studentId), JSON.stringify(progress));
  return progress;
}

/**
 * Mark a lesson as incomplete for a student. Removes the lesson from the
 * completedLessons array. No-op if the lesson wasn't completed. Returns the
 * updated progress, or null if the student doesn't exist.
 */
export async function markLessonIncomplete(
  kv: KVNamespace,
  studentId: string,
  lessonSlug: string,
): Promise<StudentProgress | null> {
  const progress = await getProgress(kv, studentId);
  if (!progress) return null;

  progress.completedLessons = progress.completedLessons.filter(
    (l) => l.slug !== lessonSlug,
  );
  progress.updatedAt = new Date().toISOString();
  await kv.put(kvKey(studentId), JSON.stringify(progress));
  return progress;
}

/**
 * Mark an exercise as incomplete for a student. Removes the exercise from the
 * completedExercises array. No-op if the exercise wasn't completed. Returns the
 * updated progress, or null if the student doesn't exist.
 */
export async function markExerciseIncomplete(
  kv: KVNamespace,
  studentId: string,
  exerciseSlug: string,
): Promise<StudentProgress | null> {
  const progress = await getProgress(kv, studentId);
  if (!progress) return null;

  progress.completedExercises = progress.completedExercises.filter(
    (e) => e.slug !== exerciseSlug,
  );
  progress.updatedAt = new Date().toISOString();
  await kv.put(kvKey(studentId), JSON.stringify(progress));
  return progress;
}

/**
 * Reset all progress for a student. Clears completions, artifacts and
 * surfacesUsed but preserves profile, createdAt, and deviceId.
 * Returns the updated progress, or null if the student doesn't exist.
 */
export async function resetProgress(
  kv: KVNamespace,
  studentId: string,
): Promise<StudentProgress | null> {
  const progress = await getProgress(kv, studentId);
  if (!progress) return null;

  progress.completedLessons = [];
  progress.completedExercises = [];
  progress.artifacts = [];
  progress.surfacesUsed = [];
  progress.updatedAt = new Date().toISOString();
  await kv.put(kvKey(studentId), JSON.stringify(progress));
  return progress;
}

/** Fetch a student's profile from KV. Returns null if the student doesn't exist. */
export async function getProfile(
  kv: KVNamespace,
  studentId: string,
): Promise<StudentProfile | null> {
  const progress = await getProgress(kv, studentId);
  if (!progress) return null;
  return progress.profile ?? {};
}

/**
 * Update the student's active surface and/or current lesson without ever
 * resetting completions, artifacts, or profile fields.
 */
export async function updateActiveSession(
  kv: KVNamespace,
  studentId: string,
  session: { surface?: Surface; lessonSlug?: string },
): Promise<StudentProgress | null> {
  const progress = await getProgress(kv, studentId);
  if (!progress) return null;

  const now = new Date().toISOString();
  const prev = progress.activeSession;
  progress.activeSession = {
    surface: session.surface ?? prev?.surface,
    lessonSlug: session.lessonSlug ?? prev?.lessonSlug,
    updatedAt: now,
  };
  progress.surfacesUsed = mergeSurfaces(progress.surfacesUsed, session.surface);
  progress.updatedAt = now;
  await kv.put(kvKey(studentId), JSON.stringify(progress));
  return progress;
}

/** Attach a verified Mistral account to an existing student record. */
export async function attachLinkedAccount(
  kv: KVNamespace,
  studentId: string,
  account: LinkedAccount,
): Promise<StudentProgress | null> {
  const progress = await getProgress(kv, studentId);
  if (!progress) return null;
  progress.linkedAccount = account;
  progress.updatedAt = new Date().toISOString();
  await kv.put(kvKey(studentId), JSON.stringify(progress));
  return progress;
}

/**
 * Non-destructively merge progress from `sourceStudentId` into `targetStudentId`
 * (used when linking two surfaces or signing into an existing Mistral account).
 */
export async function mergeStudentProgress(
  kv: KVNamespace,
  targetStudentId: string,
  sourceStudentId: string,
): Promise<StudentProgress | null> {
  const target = await getProgress(kv, targetStudentId);
  if (!target) return null;
  if (targetStudentId === sourceStudentId) return target;

  const source = await getProgress(kv, sourceStudentId);
  if (!source) return target;

  const lessonBySlug = new Map(target.completedLessons.map((l) => [l.slug, l]));
  for (const item of source.completedLessons) {
    if (!lessonBySlug.has(item.slug)) {
      lessonBySlug.set(item.slug, item);
    }
  }
  target.completedLessons = [...lessonBySlug.values()];

  const exerciseBySlug = new Map(
    target.completedExercises.map((e) => [e.slug, e]),
  );
  for (const item of source.completedExercises) {
    if (!exerciseBySlug.has(item.slug)) {
      exerciseBySlug.set(item.slug, item);
    }
  }
  target.completedExercises = [...exerciseBySlug.values()];

  for (const a of source.artifacts) {
    target.artifacts = mergeArtifacts(
      target.artifacts,
      [{ kind: a.kind, ...(a.name ? { name: a.name } : {}) }],
      { lesson: a.lesson, surface: a.surface, at: a.at },
    );
  }

  for (const s of source.surfacesUsed) {
    target.surfacesUsed = mergeSurfaces(target.surfacesUsed, s as Surface);
  }

  if (source.profile) {
    target.profile = { ...source.profile, ...target.profile };
  }

  if (
    source.activeSession &&
    (!target.activeSession ||
      source.activeSession.updatedAt > target.activeSession.updatedAt)
  ) {
    target.activeSession = source.activeSession;
  }

  if (source.createdAt < target.createdAt) {
    target.createdAt = source.createdAt;
  }

  target.updatedAt = new Date().toISOString();
  await kv.put(kvKey(targetStudentId), JSON.stringify(target));
  return target;
}

/**
 * Merge partial profile data into a student's existing profile. Returns the
 * updated profile, or null if the student doesn't exist.
 */
export async function updateProfile(
  kv: KVNamespace,
  studentId: string,
  profile: Partial<StudentProfile>,
): Promise<StudentProfile | null> {
  const progress = await getProgress(kv, studentId);
  if (!progress) return null;

  progress.profile = { ...progress.profile, ...profile };
  progress.updatedAt = new Date().toISOString();
  await kv.put(kvKey(studentId), JSON.stringify(progress));
  return progress.profile;
}
