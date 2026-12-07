import { describe, expect, it } from "vitest";
import { tutorPrompt } from "./prompts";
import {
  completeInstructions,
  continuesHere,
  handoffWhere,
  type LessonData,
  lessonPayload,
  nextStep,
  parseArtifactsParam,
  parseModelParam,
  pathSummary,
  startInstructions,
  tutorLinks,
} from "./tutor";

const origin = "https://school.test";
const id = "steady-mistral-4821";

function lesson(slug: string, surfaces: string[]): LessonData {
  return {
    title: slug[0].toUpperCase() + slug.slice(1),
    slug,
    description: `About ${slug}`,
    order: 1,
    track: "start",
    surfaces,
    quiz: false,
    agentOnly: false,
    goals: [],
    checklist: [],
    selfPaced: false,
    agentInstructions: "Teach it, then mark the lesson complete.",
  };
}

describe("tutorLinks", () => {
  it("builds GET links that keep the surface", () => {
    expect(tutorLinks(origin, id, "lesson", "work", "work")).toEqual({
      start: `${origin}/api/tutor/${id}/lessons/work?surface=work`,
      complete: `${origin}/api/tutor/${id}/lessons/work/complete?surface=work`,
      profile: `${origin}/api/tutor/${id}/profile`,
      next: `${origin}/api/tutor/${id}/next?surface=work`,
      progress: `${origin}/api/progress/${id}`,
    });
    expect(tutorLinks(origin, id, "exercise", "build-a-website").complete).toBe(
      `${origin}/api/tutor/${id}/exercises/build-a-website/complete`,
    );
  });
});

describe("parseArtifactsParam", () => {
  it("reads kind:name pairs, names with colons, and bare kinds", () => {
    expect(
      parseArtifactsParam([
        "skill:new-command,agent:builder",
        "model:devstral:24b",
        "project",
      ]),
    ).toEqual({
      ok: true,
      artifacts: [
        { kind: "skill", name: "new-command" },
        { kind: "agent", name: "builder" },
        { kind: "model", name: "devstral:24b" },
        { kind: "project" },
      ],
    });
  });

  it("is empty without the parameter and rejects unknown kinds", () => {
    expect(parseArtifactsParam([])).toEqual({ ok: true, artifacts: [] });
    expect(parseArtifactsParam(["secret:x"]).ok).toBe(false);
    expect(parseArtifactsParam(["skill:/etc/passwd"]).ok).toBe(false);
  });
});

describe("parseModelParam", () => {
  it("trims, drops empty values and caps the length", () => {
    expect(parseModelParam(" mistral-medium ")).toBe("mistral-medium");
    expect(parseModelParam("")).toBeUndefined();
    expect(parseModelParam(null)).toBeUndefined();
    expect(parseModelParam("x".repeat(200))).toHaveLength(128);
  });
});

describe("continuesHere and handoffWhere", () => {
  const workLesson = lesson("projects", ["work"]);
  const codeLesson = lesson("cli", ["cli"]);

  it("lets Vibe Work carry on with Work lessons only", () => {
    expect(continuesHere("work", "work", workLesson)).toBe(true);
    expect(continuesHere("surfaces", "work", codeLesson)).toBe(false);
    expect(handoffWhere("surfaces", "work", codeLesson, null)).toBe("cli");
  });

  it("lets a local tutor teach any lesson, but not straight past Configuration", () => {
    expect(continuesHere("instructions", "cli", workLesson)).toBe(true);
    expect(continuesHere("instructions", undefined, codeLesson)).toBe(true);
    expect(continuesHere("configuration", "vscode", codeLesson)).toBe(false);
    expect(handoffWhere("configuration", "vscode", codeLesson, null)).toBe(
      "vscode",
    );
  });

  it("hands a cloud Code session's student over to Work or their own local surface", () => {
    expect(handoffWhere("code-web", "code-web", workLesson, null)).toBe("work");
    expect(
      handoffWhere(
        "code-web",
        "code-web",
        lesson("hooks", ["cli", "vscode", "desktop"]),
        {
          surfaces: ["desktop"],
        },
      ),
    ).toBe("desktop");
  });
});

describe("lessonPayload", () => {
  it("adds tutor links only for a known student", () => {
    const l = lesson("work", ["work"]);
    const known = lessonPayload(l, {
      origin,
      allSlugs: ["work"],
      profile: {},
      studentId: id,
      surface: "work",
    });
    expect(known.links?.complete).toBe(
      `${origin}/api/tutor/${id}/lessons/work/complete?surface=work`,
    );
    expect(known.agentInstructions).toContain("Teach it");
    const unknown = lessonPayload(l, {
      origin,
      allSlugs: ["work"],
      profile: null,
      studentId: id,
    });
    expect("links" in unknown).toBe(false);
  });
});

describe("nextStep", () => {
  it("hands off with a ready prompt when the next lesson happens elsewhere", () => {
    const step = nextStep("surfaces", lesson("cli", ["cli"]), {
      origin,
      allSlugs: ["surfaces", "cli"],
      profile: {},
      studentId: id,
      surface: "work",
    });
    expect(step.continueHere).toBe(false);
    expect(step.handoff?.where).toBe("cli");
    expect(step.handoff?.prompt).toBe(
      tutorPrompt({
        origin,
        studentId: id,
        title: "Cli",
        slug: "cli",
        where: "cli",
      }),
    );
  });

  it("carries on in the same chat otherwise", () => {
    const step = nextStep("work", lesson("projects", ["work"]), {
      origin,
      allSlugs: ["work", "projects"],
      profile: {},
      studentId: id,
      surface: "work",
    });
    expect(step.continueHere).toBe(true);
    expect(step.handoff).toBeNull();
    expect(step.links?.complete).toContain(
      "/lessons/projects/complete?surface=work",
    );
  });
});

describe("instructions", () => {
  const base = {
    origin,
    completedSlug: "work",
    completedTitle: "Work",
    done: 3,
    total: 7,
    pathLabel: "Vibe Work only",
  };

  it("never sends the student back to the website", () => {
    const texts = [
      startInstructions(false),
      completeInstructions({
        ...base,
        next: { title: "Projects", continueHere: true, handoff: null },
      }),
      completeInstructions({
        ...base,
        next: {
          title: "CLI",
          continueHere: false,
          handoff: { where: "cli", label: "the Vibe CLI", prompt: "p" },
        },
      }),
      completeInstructions({ ...base, next: null }),
    ];
    for (const t of texts) {
      expect(t).not.toMatch(/click (\*\*)?Mark complete(\*\*)? on/i);
      expect(t).not.toMatch(/head back/i);
    }
    expect(texts[1]).toContain('start "Projects" right away');
    expect(texts[2]).toContain("next.handoff.prompt");
    expect(texts[3]).toContain(`${origin}/trophy`);
  });
});

describe("pathSummary", () => {
  it("counts done lessons on the student's path", () => {
    const s = pathSummary(
      { path: "work" },
      ["installation", "interview", "surfaces", "work"],
      new Set(["interview", "installation"]),
    );
    expect(s.activePath).toBe("work");
    expect(s.done).toBe(1);
    expect(s.total).toBe(3);
  });
});

describe("tutorPrompt", () => {
  it("points Vibe Work at links it can open, and shell tutors at curl", () => {
    const work = tutorPrompt({
      origin,
      studentId: id,
      title: "Interview",
      slug: "interview",
      where: "work",
    });
    expect(work).toBe(
      `I'm enrolled in Vibe School as ${id}\n\nLet's work on the "Interview" lesson together!\n\nRead ${origin}/llms.txt and ${origin}/api/tutor/${id}/lessons/interview?surface=work for instructions.`,
    );
    const cli = tutorPrompt({
      origin,
      studentId: id,
      title: "Hooks",
      slug: "hooks",
      where: "cli",
    });
    expect(cli).toContain(
      `\`curl -s "${origin}/api/tutor/${id}/lessons/hooks?surface=cli"\``,
    );
    const ex = tutorPrompt({
      origin,
      studentId: id,
      title: "Build a website",
      slug: "build-a-website",
      kind: "exercise",
      where: "desktop",
    });
    expect(ex).toContain(
      `${origin}/api/exercises/build-a-website?studentId=${id}`,
    );
  });
});
