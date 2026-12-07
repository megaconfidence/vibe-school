// Validation for student profile fields, shared by PUT /api/profile/:id (a
// JSON body) and GET /api/tutor/:id/profile (query fields, for tutors with no
// shell, such as Vibe Work). The openapi test reads these constants, so keep
// each one a plain string array.

import type { PathId } from "./paths";
import { PATH_IDS } from "./paths";
import type { StudentProfile } from "./progress";
import { SURFACES } from "./tracks";

export const VALID_PACE = ["fast", "thorough"];
export const VALID_CODING_EXPERIENCE = ["rookie", "dabbler", "builder", "sage"];
// Kinds of AI tools, never product names: the course doesn't name or endorse
// other companies' products.
export const VALID_AI_TOOLS = [
  "le-chat",
  "chat-assistants",
  "coding-assistants",
  "coding-agents",
  "prompt-files",
];
export const VALID_SURFACES: readonly string[] = SURFACES;
export const VALID_EDITORS = [
  "vscode",
  "jetbrains",
  "zed",
  "vim",
  "emacs",
  "other",
  "none",
];
export const VALID_ROLES = ["developer", "team-lead", "knowledge-worker"];
export const VALID_PATHS: readonly string[] = PATH_IDS;
export const VALID_TERMINAL_COMFORT = ["none", "some", "very"];
export const VALID_LEARNING_STYLE = ["concepts-first", "hands-on", "examples"];
export const VALID_DEPTH_PREFERENCE = ["brief", "some-context", "all-details"];
export const VALID_LANGUAGES = [
  "javascript",
  "typescript",
  "python",
  "go",
  "rust",
];

// Values older tutor instructions and plugin versions may still send. They
// are stored as the kind they belong to.
const LEGACY_AI_TOOLS: Record<string, string> = {
  chatgpt: "chat-assistants",
  gemini: "chat-assistants",
  claude: "chat-assistants",
  copilot: "coding-assistants",
  cursor: "coding-assistants",
  "claude-code": "coding-agents",
  "openai-codex": "coding-agents",
  opencode: "coding-agents",
};
const LEGACY_EDITORS: Record<string, string> = {
  cursor: "other",
  windsurf: "other",
};

/** Profile fields a tutor can send, in the order they are validated. */
export const PROFILE_FIELDS = [
  "pace",
  "codingExperience",
  "aiTools",
  "editor",
  "terminalComfort",
  "learningStyle",
  "depthPreference",
  "languages",
  "surfaces",
  "role",
  "path",
  "os",
] as const;
const ARRAY_FIELDS = new Set(["aiTools", "languages", "surfaces"]);

function oneOf(
  value: unknown,
  valid: readonly string[],
  legacy: Record<string, string> = {},
): string | null {
  if (typeof value !== "string") return null;
  const v = legacy[value] ?? value;
  return valid.includes(v) ? v : null;
}

function listOf(
  value: unknown,
  valid: readonly string[],
  legacy: Record<string, string> = {},
): string[] | null {
  if (!Array.isArray(value)) return null;
  const out: string[] = [];
  for (const item of value) {
    const v = oneOf(item, valid, legacy);
    if (v === null) return null;
    if (!out.includes(v)) out.push(v);
  }
  return out;
}

/** Checks every known field in `body`. Unknown fields are ignored. */
export function validateProfile(body: Record<string, unknown>): {
  profile: Partial<StudentProfile>;
  errors: string[];
} {
  const profile: Partial<StudentProfile> = {};
  const errors: string[] = [];
  const single = (
    field: string,
    valid: readonly string[],
    legacy?: Record<string, string>,
  ): string | null => {
    const v = oneOf(body[field], valid, legacy);
    if (v === null) {
      errors.push(`Invalid ${field}: must be one of ${valid.join(", ")}`);
    }
    return v;
  };
  const multi = (
    field: string,
    valid: readonly string[],
    legacy?: Record<string, string>,
  ): string[] | null => {
    const v = listOf(body[field], valid, legacy);
    if (v === null) {
      errors.push(`Invalid ${field}: must be an array of ${valid.join(", ")}`);
    }
    return v;
  };

  if ("pace" in body) {
    const v = single("pace", VALID_PACE);
    if (v) profile.pace = v as StudentProfile["pace"];
  }
  if ("codingExperience" in body) {
    const v = single("codingExperience", VALID_CODING_EXPERIENCE);
    if (v) {
      profile.codingExperience = v as StudentProfile["codingExperience"];
    }
  }
  if ("aiTools" in body) {
    const v = multi("aiTools", VALID_AI_TOOLS, LEGACY_AI_TOOLS);
    if (v) profile.aiTools = v;
  }
  if ("editor" in body) {
    const v = single("editor", VALID_EDITORS, LEGACY_EDITORS);
    if (v) profile.editor = v;
  }
  if ("terminalComfort" in body) {
    const v = single("terminalComfort", VALID_TERMINAL_COMFORT);
    if (v) profile.terminalComfort = v as StudentProfile["terminalComfort"];
  }
  if ("learningStyle" in body) {
    const v = single("learningStyle", VALID_LEARNING_STYLE);
    if (v) profile.learningStyle = v as StudentProfile["learningStyle"];
  }
  if ("depthPreference" in body) {
    const v = single("depthPreference", VALID_DEPTH_PREFERENCE);
    if (v) profile.depthPreference = v as StudentProfile["depthPreference"];
  }
  if ("languages" in body) {
    const v = multi("languages", VALID_LANGUAGES);
    if (v) profile.languages = v;
  }
  if ("surfaces" in body) {
    const v = multi("surfaces", VALID_SURFACES);
    if (v) profile.surfaces = v;
  }
  if ("role" in body) {
    const v = single("role", VALID_ROLES);
    if (v) profile.role = v as StudentProfile["role"];
  }
  if ("path" in body) {
    const v = single("path", VALID_PATHS);
    if (v) profile.path = v as PathId;
  }
  if ("os" in body) {
    if (
      typeof body.os === "string" &&
      body.os.trim() &&
      body.os.trim().length <= 32
    ) {
      profile.os = body.os.trim().toLowerCase();
    } else {
      errors.push(
        "Invalid os: must be a non-empty string of up to 32 characters",
      );
    }
  }

  return { profile, errors };
}

/**
 * Profile fields from a query string, shaped like the JSON body:
 * `?pace=thorough&aiTools=chat-assistants,coding-agents`. List fields take
 * commas or repeated keys, and an empty value clears the list. Other
 * parameters (such as `surface`) are left out.
 */
export function profileBodyFromQuery(
  params: URLSearchParams,
): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  for (const field of PROFILE_FIELDS) {
    if (!params.has(field)) continue;
    const values = params.getAll(field);
    body[field] = ARRAY_FIELDS.has(field)
      ? values
          .flatMap((v) => v.split(","))
          .map((v) => v.trim())
          .filter(Boolean)
      : (values[values.length - 1] ?? "").trim();
  }
  return body;
}
