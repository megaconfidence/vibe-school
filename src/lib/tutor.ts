// Tutor links: plain GET URLs that let Vibe record progress, save profile
// answers and move on to the next lesson from any surface. Vibe Work (on the
// web or in Vibe Desktop) has no shell, only Open URL, so every write a tutor
// needs is also a GET. The routes live in src/pages/api/tutor/; this file has
// no Astro or Cloudflare imports so it can be unit tested.

import { buildAgentInstructions } from "./agent-instructions";
import { type ParsedArtifacts, parseArtifacts } from "./artifacts";
import { PATH_LABELS, pathSlugs, resolveStudentPath } from "./paths";
import type { StudentProfile } from "./progress";
import { type PromptWhere, tutorPrompt } from "./prompts";
import type { Surface } from "./tracks";

/** A lesson's frontmatter, as the lessons API serves it. */
export interface LessonData {
  title: string;
  slug: string;
  description: string;
  order: number;
  track: string;
  surfaces: string[];
  quiz: boolean;
  agentOnly: boolean;
  goals: string[];
  minutes?: number;
  checklist: string[];
  selfPaced: boolean;
  agentInstructions: string;
}

export interface TutorLinks {
  /** Lessons only: starts the lesson and reports where the student is. */
  start?: string;
  complete: string;
  profile: string;
  next: string;
  progress: string;
}

export function tutorLinks(
  origin: string,
  studentId: string,
  kind: "lesson" | "exercise",
  slug: string,
  surface?: Surface,
): TutorLinks {
  const base = `${origin}/api/tutor/${studentId}`;
  const q = surface ? `?surface=${surface}` : "";
  const common = {
    profile: `${base}/profile`,
    next: `${base}/next${q}`,
    progress: `${origin}/api/progress/${studentId}`,
  };
  return kind === "lesson"
    ? {
        start: `${base}/lessons/${slug}${q}`,
        complete: `${base}/lessons/${slug}/complete${q}`,
        ...common,
      }
    : { complete: `${base}/exercises/${slug}/complete${q}`, ...common };
}

/**
 * The `artifacts` query parameter: `skill:new-command,agent:builder`, or
 * repeated keys. A name may hold colons (`model:devstral:24b`).
 */
export function parseArtifactsParam(values: string[]): ParsedArtifacts {
  const items = values
    .flatMap((v) => v.split(","))
    .map((v) => v.trim())
    .filter(Boolean)
    .map((entry) => {
      const at = entry.indexOf(":");
      const name = at === -1 ? "" : entry.slice(at + 1);
      const kind = at === -1 ? entry : entry.slice(0, at);
      return name ? { kind, name } : { kind };
    });
  return parseArtifacts(items.length > 0 ? items : undefined);
}

/** The optional `model` parameter: trimmed, at most 128 characters. */
export function parseModelParam(value: string | null): string | undefined {
  const v = value?.trim();
  return v ? v.slice(0, 128) : undefined;
}

/**
 * Lessons after which the student carries on in a new Vibe session:
 * Configuration creates vibe-todo, and the Code lessons after it run there.
 */
export const NEW_SESSION_AFTER: ReadonlySet<string> = new Set([
  "configuration",
]);

const LOCAL: readonly PromptWhere[] = ["cli", "vscode", "desktop"];
const isLocal = (s: string | undefined): s is PromptWhere =>
  !!s && (LOCAL as readonly string[]).includes(s);

/**
 * Whether a tutor on `surface` can teach `next` straight away, in the same
 * chat. Vibe Work and cloud Code sessions only teach lessons done there; a
 * local tutor (CLI, VS Code, Desktop) teaches any lesson and guides the
 * browser steps.
 */
export function continuesHere(
  completed: string,
  surface: Surface | undefined,
  next: { surfaces: readonly string[] },
): boolean {
  if (NEW_SESSION_AFTER.has(completed)) return false;
  if (surface === "work" || surface === "code-web") {
    return next.surfaces.includes(surface);
  }
  return true;
}

/** Where the student opens Vibe for `next` when the tutor can't go on. */
export function handoffWhere(
  completed: string,
  surface: Surface | undefined,
  next: { surfaces: readonly string[] },
  profile: StudentProfile | null,
): PromptWhere {
  if (NEW_SESSION_AFTER.has(completed) && isLocal(surface)) return surface;
  if (surface !== "work" && next.surfaces.includes("work")) return "work";
  const fits = (s: string) =>
    next.surfaces.length === 0 || next.surfaces.includes(s);
  const mine = (profile?.surfaces ?? []).find((s) => isLocal(s) && fits(s));
  if (isLocal(mine)) return mine;
  return LOCAL.find((s) => next.surfaces.includes(s)) ?? "cli";
}

export const WHERE_LABELS: Record<PromptWhere, string> = {
  work: "Vibe Work (chat.mistral.ai/work, or Work mode in Vibe Desktop)",
  cli: "the Vibe CLI",
  vscode: "the Vibe extension in VS Code",
  desktop: "a local Code session in Vibe Desktop",
};

/** The lesson as GET /api/lessons/:slug serves it, plus tutor links. */
export function lessonPayload(
  lesson: LessonData,
  opts: {
    origin: string;
    allSlugs: string[];
    /** null when the student is unknown: no links then. */
    profile: StudentProfile | null;
    studentId?: string | null;
    surface?: Surface;
  },
) {
  const activePath = opts.profile ? resolveStudentPath(opts.profile) : "all";
  const idx = pathSlugs(activePath, opts.allSlugs).indexOf(lesson.slug);
  const pathOrder = idx === -1 ? null : idx + 1;
  return {
    title: lesson.title,
    slug: lesson.slug,
    description: lesson.description,
    order: lesson.order,
    inPath: pathOrder !== null,
    pathOrder,
    quiz: lesson.quiz,
    track: lesson.track,
    surfaces: lesson.surfaces,
    agentOnly: lesson.agentOnly,
    goals: lesson.goals,
    minutes: lesson.minutes ?? null,
    checklist: lesson.checklist,
    selfPaced: lesson.selfPaced,
    agentInstructions: buildAgentInstructions(lesson.agentInstructions, {
      origin: opts.origin,
      quiz: lesson.quiz,
      pace: opts.profile?.pace,
    }),
    ...(opts.studentId && opts.profile
      ? {
          links: tutorLinks(
            opts.origin,
            opts.studentId,
            "lesson",
            lesson.slug,
            opts.surface,
          ),
        }
      : {}),
  };
}

/** What the tutor does with a lesson it just started. */
export function startInstructions(alreadyDone: boolean): string {
  return alreadyDone
    ? "The student already finished this lesson. Ask in one line whether they want to redo it or move on. To move on, open links.next."
    : "Teach this lesson now by following agentInstructions. When its completion criteria are met, open links.complete yourself: never ask the student to click Mark complete or to go back to the website. Its response holds the next lesson, so carry straight on in the same reply.";
}

export interface Handoff {
  where: PromptWhere;
  label: string;
  prompt: string;
}

/**
 * The next lesson after a completion, with whether the tutor goes on here
 * or hands the student a prompt for another surface.
 */
export function nextStep(
  completed: string,
  next: LessonData,
  opts: {
    origin: string;
    allSlugs: string[];
    profile: StudentProfile | null;
    studentId: string;
    surface?: Surface;
  },
) {
  const here = continuesHere(completed, opts.surface, next);
  const where = here
    ? null
    : handoffWhere(completed, opts.surface, next, opts.profile);
  const handoff: Handoff | null = where
    ? {
        where,
        label: WHERE_LABELS[where],
        prompt: tutorPrompt({
          origin: opts.origin,
          studentId: opts.studentId,
          title: next.title,
          slug: next.slug,
          where,
        }),
      }
    : null;
  return {
    ...lessonPayload(next, opts),
    continueHere: here,
    handoff,
  };
}

/** What the tutor does after recording a lesson. */
export function completeInstructions(o: {
  origin: string;
  completedSlug: string;
  completedTitle: string;
  done: number;
  total: number;
  pathLabel: string;
  next: {
    title: string;
    continueHere: boolean;
    handoff: Handoff | null;
  } | null;
}): string {
  const saved = `Saved: "${o.completedTitle}" is done (${o.done} of ${o.total} on the ${o.pathLabel} path), and the student's browser moves on by itself.`;
  if (!o.next) {
    return `Saved: "${o.completedTitle}" is done, and that finishes the student's ${o.pathLabel} path. Congratulate them and share ${o.origin}/trophy for their certificate and sticker. The exercises at ${o.origin}/exercises are optional extra credit.`;
  }
  if (o.next.continueHere) {
    return `${saved} In this same reply, confirm it in one short line, then start "${o.next.title}" right away by following next.agentInstructions. Don't ask the student to mark anything complete or to go back to the website.`;
  }
  if (NEW_SESSION_AFTER.has(o.completedSlug)) {
    return `${saved} "${o.next.title}" continues in a new Vibe session opened inside the vibe-todo folder. Walk the student through reopening Vibe there, then give them next.handoff.prompt to paste into that new session. Don't send them back to the website.`;
  }
  return `${saved} "${o.next.title}" happens in ${o.next.handoff?.label ?? "another Vibe surface"}, not here. Tell the student how to open it, then give them next.handoff.prompt to paste there. Don't send them back to the website.`;
}

/** Done and total lessons on the student's path, and its label. */
export function pathSummary(
  profile: StudentProfile | undefined,
  allSlugs: string[],
  done: Set<string>,
) {
  const activePath = resolveStudentPath(profile);
  const list = pathSlugs(activePath, allSlugs);
  const count = list.filter((s) => done.has(s)).length;
  return {
    activePath,
    pathLabel: PATH_LABELS[activePath],
    done: count,
    total: list.length,
    pct: list.length ? Math.round((100 * count) / list.length) : 0,
  };
}

/** Headers for every tutor link: never cached, never indexed. */
export const TUTOR_HEADERS = {
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

export function tutorJson(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: TUTOR_HEADERS,
  });
}
