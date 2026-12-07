// The prompt a student pastes into Vibe to start a lesson or exercise. One
// builder for the "Start in Vibe" card and the tutor API's handoffs, so every
// surface gets the same words. The card renders it with "{origin}" and
// "{studentId}" placeholders and fills them in the browser.

/** Where the prompt is pasted: Vibe Work (no shell) or a local Code surface. */
export type PromptWhere = "work" | "cli" | "vscode" | "desktop";

export const PROMPT_WHERE: readonly PromptWhere[] = [
  "work",
  "cli",
  "vscode",
  "desktop",
];

export interface PromptOptions {
  origin: string;
  studentId: string;
  title: string;
  where: PromptWhere;
  kind?: "lesson" | "exercise";
  slug?: string;
  /** Replaces the "Let's work on ..." line. */
  custom?: string;
}

/** The link that starts the item and reports where the student is. */
export function startUrl(o: PromptOptions): string {
  if (!o.slug) return "";
  return o.kind === "exercise"
    ? `${o.origin}/api/exercises/${o.slug}?studentId=${o.studentId}`
    : `${o.origin}/api/tutor/${o.studentId}/lessons/${o.slug}?surface=${o.where}`;
}

export function tutorPrompt(o: PromptOptions): string {
  const kind = o.kind ?? "lesson";
  const intro = `I'm enrolled in Vibe School as ${o.studentId}\n\n${
    o.custom || `Let's work on the "${o.title}" ${kind} together!`
  }`;
  const start = startUrl({ ...o, kind });
  // Vibe Work reads links with Open URL; a shell tutor runs curl.
  if (o.where === "work") {
    return `${intro}\n\nRead ${o.origin}/llms.txt${start ? ` and ${start}` : ""} for instructions.`;
  }
  return `${intro}\n\nRun \`curl -s ${o.origin}/llms.txt\`${
    start ? ` and \`curl -s "${start}"\`` : ""
  } for instructions.`;
}
