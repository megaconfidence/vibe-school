// Copyright (c) 2026 Zeke Sikelianos
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0
// Modified for Vibe School.
import type { APIRoute } from "astro";
import {
  ARTIFACT_KINDS,
  MAX_ARTIFACT_NAME,
  MAX_ARTIFACTS_PER_CALL,
} from "../../lib/artifacts";
import {
  FEEDBACK_KINDS,
  MAX_FEEDBACK_LENGTH,
  MIN_FEEDBACK_LENGTH,
} from "../../lib/feedback";
import { PATH_IDS } from "../../lib/paths";
import { VALID_AI_TOOLS, VALID_EDITORS } from "../../lib/profile";
import { SURFACES, TRACKS } from "../../lib/tracks";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

export const OPTIONS: APIRoute = async () => {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
};

export const GET: APIRoute = (context) => {
  const origin = new URL(context.request.url).origin;

  // Shared by the tutor links (/api/tutor/...).
  const tutorStudentParam = {
    name: "studentId",
    in: "path",
    required: true,
    schema: { type: "string" },
    example: "steady-mistral-4821",
  };
  const tutorSlugParam = (example: string) => ({
    name: "slug",
    in: "path",
    required: true,
    schema: { type: "string" },
    example,
  });
  const tutorSurfaceParam = {
    name: "surface",
    in: "query",
    required: false,
    schema: { type: "string", enum: [...SURFACES] },
    description:
      "Where the tutor runs: work (Vibe Work on the web or in Vibe Desktop), cli, vscode, desktop (a local Code session in Vibe Desktop) or code-web (a cloud Code session).",
  };
  const tutorCompletionParams = [
    {
      name: "artifacts",
      in: "query",
      required: false,
      schema: { type: "string" },
      example: "skill:new-command,agent:builder",
      description: `What the student built, as kind:name pairs separated by commas (up to ${MAX_ARTIFACTS_PER_CALL}). Kinds: ${ARTIFACT_KINDS.join(", ")}.`,
    },
    {
      name: "model",
      in: "query",
      required: false,
      schema: { type: "string", maxLength: 128 },
      example: "mistral-medium-3",
      description: "The model the tutor runs as, if it knows.",
    },
  ];
  const tutorErrors = {
    "400": {
      description: "Invalid student ID, surface, artifacts or profile field",
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/Error" },
        },
      },
    },
    "404": {
      description: "Student, lesson or exercise not found",
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/Error" },
        },
      },
    },
  };

  const spec = {
    openapi: "3.1.0",
    info: {
      title: "Vibe School API",
      description:
        "API for fetching lesson and exercise content, enrolling students, and tracking progress through Vibe School.",
      version: "1.0.0",
    },
    servers: [{ url: origin }],
    paths: {
      "/api/lessons": {
        get: {
          summary: "List all lessons",
          description:
            'Returns all lessons sorted by order, including agent instructions. Quiz lessons only include quiz instructions when the student\'s pace is "thorough"; pass studentId to get pace-aware instructions.',
          parameters: [
            {
              name: "studentId",
              in: "query",
              required: false,
              schema: { type: "string" },
              example: "steady-mistral-4821",
              description:
                "Student ID, used to look up pace and shape whether quiz instructions are included. Omitted or unknown IDs default to fast pace (no quiz).",
            },
          ],
          responses: {
            "200": {
              description: "Array of all lessons",
              content: {
                "application/json": {
                  schema: {
                    type: "array",
                    items: { $ref: "#/components/schemas/Lesson" },
                  },
                },
              },
            },
          },
        },
      },
      "/api/lessons/{slug}": {
        get: {
          summary: "Get a single lesson",
          description:
            'Returns a single lesson by slug, including agent instructions. Quiz lessons only include quiz instructions when the student\'s pace is "thorough"; pass studentId to get pace-aware instructions.',
          parameters: [
            {
              name: "slug",
              in: "path",
              required: true,
              schema: { type: "string" },
              example: "installation",
            },
            {
              name: "studentId",
              in: "query",
              required: false,
              schema: { type: "string" },
              example: "steady-mistral-4821",
              description:
                "Student ID, used to look up pace and shape whether quiz instructions are included. Omitted or unknown IDs default to fast pace (no quiz).",
            },
          ],
          responses: {
            "200": {
              description: "Lesson found",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Lesson" },
                },
              },
            },
            "404": {
              description: "Lesson not found",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Error" },
                },
              },
            },
          },
        },
      },
      "/api/exercises": {
        get: {
          summary: "List all exercises",
          description:
            "Returns all exercises sorted by order, including agent instructions.",
          responses: {
            "200": {
              description: "Array of all exercises",
              content: {
                "application/json": {
                  schema: {
                    type: "array",
                    items: { $ref: "#/components/schemas/Exercise" },
                  },
                },
              },
            },
          },
        },
      },
      "/api/exercises/{slug}": {
        get: {
          summary: "Get a single exercise",
          description:
            "Returns a single exercise by slug, including agent instructions, and the tutor links when studentId names a known student.",
          parameters: [
            {
              name: "slug",
              in: "path",
              required: true,
              schema: { type: "string" },
              example: "build-a-website",
            },
            {
              name: "studentId",
              in: "query",
              required: false,
              schema: { type: "string" },
              example: "steady-mistral-4821",
              description: "Student ID, to include the tutor links.",
            },
          ],
          responses: {
            "200": {
              description: "Exercise found",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Exercise" },
                },
              },
            },
            "404": {
              description: "Exercise not found",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Error" },
                },
              },
            },
          },
        },
      },
      "/api/enroll": {
        post: {
          summary: "Enroll a new student",
          description:
            "Generates a unique student ID and creates an empty progress record.",
          requestBody: {
            required: false,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    deviceId: {
                      type: "string",
                      description:
                        "Anonymous device identifier generated by the client. Used to correlate multiple enrollments from the same device without capturing PII.",
                      example: "550e8400-e29b-41d4-a716-446655440000",
                    },
                  },
                },
              },
            },
          },
          responses: {
            "201": {
              description: "Student enrolled",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      studentId: {
                        type: "string",
                        example: "steady-mistral-4821",
                      },
                      progress: { $ref: "#/components/schemas/Progress" },
                    },
                    required: ["studentId", "progress"],
                  },
                },
              },
            },
          },
        },
      },
      "/api/progress/{studentId}": {
        get: {
          summary: "Get student progress",
          description:
            "Returns the student's progress, including which lessons they have completed.",
          parameters: [
            {
              name: "studentId",
              in: "path",
              required: true,
              schema: { type: "string" },
              example: "steady-mistral-4821",
            },
          ],
          responses: {
            "200": {
              description: "Progress found",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Progress" },
                },
              },
            },
            "400": {
              description: "Invalid student ID format",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Error" },
                },
              },
            },
            "404": {
              description: "Student not found",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Error" },
                },
              },
            },
          },
        },
        put: {
          summary: "Mark a lesson or exercise as complete",
          description:
            "Marks a lesson or exercise as complete for the given student. Supply either lessonSlug or exerciseSlug (not both; sending both is a 400). Idempotent for the completion itself: marking an already-completed item keeps its original date, but any surface and artifacts sent are still recorded. The slug must match an existing lesson or exercise; unknown slugs are rejected with a 400 error. Agents can also send surface and artifacts so the student's homepage shows what they built and where.",
          parameters: [
            {
              name: "studentId",
              in: "path",
              required: true,
              schema: { type: "string" },
              example: "steady-mistral-4821",
            },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    lessonSlug: {
                      type: "string",
                      description:
                        "Slug of the lesson to mark complete. Must match an existing lesson. Provide this or exerciseSlug.",
                      example: "installation",
                    },
                    exerciseSlug: {
                      type: "string",
                      description:
                        "Slug of the exercise to mark complete. Must match an existing exercise. Provide this or lessonSlug.",
                      example: "build-a-website",
                    },
                    source: {
                      type: "string",
                      enum: ["browser", "agent"],
                      description:
                        'Who marked the item complete. Omit or use "browser" for student-initiated completions; use "agent" when an AI agent marks it complete on the student\'s behalf.',
                      example: "agent",
                    },
                    model: {
                      type: "string",
                      description:
                        "The model ID used by the agent to complete this item, up to 128 characters (longer values are cut). Omit it if you don't know your model ID.",
                      example: "mistral-large-4",
                    },
                    surface: {
                      type: "string",
                      enum: [...SURFACES],
                      description:
                        "Where the tutor is running: cli, vscode or desktop (code-web or work only if the agent really runs there). Shown as the student's surfaces used.",
                      example: "cli",
                    },
                    artifacts: {
                      type: "array",
                      maxItems: MAX_ARTIFACTS_PER_CALL,
                      description:
                        'What the student built in this lesson, named by the lesson instructions. Agent only (source must be "agent"). Never send file contents, absolute paths, secrets or personal data. An artifact with the same kind and name as an earlier one replaces it.',
                      items: { $ref: "#/components/schemas/ArtifactInput" },
                      example: [
                        { kind: "skill", name: "new-command" },
                        { kind: "skill", name: "code-review" },
                      ],
                    },
                  },
                },
              },
            },
          },
          responses: {
            "200": {
              description: "Progress updated",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Progress" },
                },
              },
            },
            "400": {
              description: "Invalid request",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Error" },
                },
              },
            },
            "403": {
              description:
                "Lesson is agent-only and cannot be completed from the browser",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Error" },
                },
              },
            },
            "404": {
              description: "Student not found",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Error" },
                },
              },
            },
          },
        },
        delete: {
          summary: "Undo a completion or reset all progress",
          description:
            'Removes a lesson or exercise from the student\'s completed list, or resets all progress. Send { "lessonSlug": "..." } to uncomplete a lesson, { "exerciseSlug": "..." } to uncomplete an exercise, or { "reset": true } to clear all completions. Resetting clears completions, artifacts and surfacesUsed, and preserves the student\'s profile, enrollment date, and device ID. The slug must match an existing lesson or exercise; unknown slugs are rejected with a 400 error.',
          parameters: [
            {
              name: "studentId",
              in: "path",
              required: true,
              schema: { type: "string" },
              example: "steady-mistral-4821",
            },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    lessonSlug: {
                      type: "string",
                      description:
                        "Slug of the lesson to mark incomplete. Provide this, exerciseSlug, or reset.",
                      example: "installation",
                    },
                    exerciseSlug: {
                      type: "string",
                      description:
                        "Slug of the exercise to mark incomplete. Provide this, lessonSlug, or reset.",
                      example: "build-a-website",
                    },
                    reset: {
                      type: "boolean",
                      description:
                        "Set to true to clear all completed lessons and exercises. Preserves profile and enrollment metadata.",
                      example: true,
                    },
                  },
                },
              },
            },
          },
          responses: {
            "200": {
              description: "Progress updated",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Progress" },
                },
              },
            },
            "400": {
              description: "Invalid request",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Error" },
                },
              },
            },
            "404": {
              description: "Student not found",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Error" },
                },
              },
            },
          },
        },
      },
      "/api/profile/{studentId}": {
        get: {
          summary: "Get student profile",
          description:
            "Returns the student's profile: their preferences and background from the interview lesson.",
          parameters: [
            {
              name: "studentId",
              in: "path",
              required: true,
              schema: { type: "string" },
              example: "steady-mistral-4821",
            },
          ],
          responses: {
            "200": {
              description: "Profile found",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      profile: {
                        $ref: "#/components/schemas/StudentProfile",
                      },
                    },
                    required: ["profile"],
                  },
                },
              },
            },
            "400": {
              description: "Invalid student ID format",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Error" },
                },
              },
            },
            "404": {
              description: "Student not found",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Error" },
                },
              },
            },
          },
        },
        put: {
          summary: "Update student profile",
          description:
            "Merges new profile fields into the student's existing profile. Partial updates are supported: only include the fields you want to set or change.",
          parameters: [
            {
              name: "studentId",
              in: "path",
              required: true,
              schema: { type: "string" },
              example: "steady-mistral-4821",
            },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/StudentProfile",
                },
              },
            },
          },
          responses: {
            "200": {
              description: "Profile updated",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      profile: {
                        $ref: "#/components/schemas/StudentProfile",
                      },
                    },
                    required: ["profile"],
                  },
                },
              },
            },
            "400": {
              description: "Invalid request",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Error" },
                },
              },
            },
            "404": {
              description: "Student not found",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Error" },
                },
              },
            },
          },
        },
      },
      "/api/feedback": {
        post: {
          summary: "Submit course feedback",
          description:
            "Accepts public learner feedback about Vibe School (bugs, unclear steps, outdated instructions, ideas, or praise) and stores it in D1.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/FeedbackInput" },
              },
            },
          },
          responses: {
            "201": {
              description: "Feedback recorded",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      id: { type: "string" },
                      createdAt: { type: "string", format: "date-time" },
                    },
                    required: ["id", "createdAt"],
                  },
                },
              },
            },
            "400": {
              description: "Invalid feedback payload",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Error" },
                },
              },
            },
          },
        },
      },
      "/api/session/{studentId}": {
        put: {
          summary: "Update active surface and current lesson",
          description:
            "Syncs the learner's active surface and current lesson between their local Vibe session and browser without resetting progress.",
          parameters: [
            {
              name: "studentId",
              in: "path",
              required: true,
              schema: { type: "string" },
              example: "steady-mistral-4821",
            },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    surface: { type: "string", enum: [...SURFACES] },
                    lessonSlug: { type: "string", example: "skills" },
                  },
                },
              },
            },
          },
          responses: {
            "200": {
              description: "Active session updated",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Progress" },
                },
              },
            },
            "400": {
              description: "Invalid request",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Error" },
                },
              },
            },
            "404": {
              description: "Student not found",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Error" },
                },
              },
            },
          },
        },
      },
      "/api/tutor/{studentId}/lessons/{slug}": {
        get: {
          summary: "Start a lesson (tutor link)",
          description:
            "Reports where the student is, so their browser follows, and returns the lesson with its tutor links. A GET, so Vibe Work can open it with Open URL.",
          parameters: [
            tutorStudentParam,
            tutorSlugParam("interview"),
            tutorSurfaceParam,
          ],
          responses: {
            "200": {
              description: "The lesson, its links, and what to do next",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/TutorLesson" },
                },
              },
            },
            ...tutorErrors,
          },
        },
      },
      "/api/tutor/{studentId}/lessons/{slug}/complete": {
        get: {
          summary: "Record a lesson and get the next one (tutor link)",
          description:
            "Marks the lesson complete (source agent), moves the student's session to the next lesson on their path, and returns that lesson so the tutor carries straight on. Idempotent. A GET, so Vibe Work can open it with Open URL.",
          parameters: [
            tutorStudentParam,
            tutorSlugParam("interview"),
            tutorSurfaceParam,
            ...tutorCompletionParams,
          ],
          responses: {
            "200": {
              description: "Recorded, with the next lesson",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/TutorCompletion" },
                },
              },
            },
            ...tutorErrors,
          },
        },
      },
      "/api/tutor/{studentId}/exercises/{slug}/complete": {
        get: {
          summary: "Record an exercise (tutor link)",
          description:
            "Marks the exercise complete (source agent). A GET, so Vibe Work can open it with Open URL.",
          parameters: [
            tutorStudentParam,
            tutorSlugParam("build-a-website"),
            tutorSurfaceParam,
            ...tutorCompletionParams,
          ],
          responses: {
            "200": {
              description: "Recorded",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      completed: {
                        type: "object",
                        properties: {
                          kind: { type: "string", enum: ["exercise"] },
                          slug: { type: "string" },
                          title: { type: "string" },
                        },
                        required: ["kind", "slug", "title"],
                      },
                      exercisesUrl: { type: "string", format: "uri" },
                      instructions: { type: "string" },
                    },
                    required: ["completed", "exercisesUrl", "instructions"],
                  },
                },
              },
            },
            ...tutorErrors,
          },
        },
      },
      "/api/tutor/{studentId}/profile": {
        get: {
          summary: "Save profile answers (tutor link)",
          description:
            "Saves the profile fields given as query parameters (the StudentProfile fields; list fields take commas, an empty value clears one), for example ?pace=thorough&aiTools=chat-assistants,prompt-files. With no fields, returns the saved profile. A GET, so Vibe Work can open it with Open URL.",
          parameters: [tutorStudentParam],
          responses: {
            "200": {
              description: "The profile after saving, and the fields saved",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      profile: {
                        $ref: "#/components/schemas/StudentProfile",
                      },
                      saved: { type: "array", items: { type: "string" } },
                    },
                    required: ["profile", "saved"],
                  },
                },
              },
            },
            ...tutorErrors,
          },
        },
      },
      "/api/tutor/{studentId}/next": {
        get: {
          summary: "Start the next lesson on the student's path (tutor link)",
          description:
            "Starts the first unfinished lesson on the student's path, like the start link, or reports that the path is complete. A GET, so Vibe Work can open it with Open URL.",
          parameters: [tutorStudentParam, tutorSurfaceParam],
          responses: {
            "200": {
              description:
                "The next lesson, or pathComplete with the certificate link",
              content: {
                "application/json": {
                  schema: {
                    oneOf: [
                      { $ref: "#/components/schemas/TutorLesson" },
                      {
                        type: "object",
                        properties: {
                          pathComplete: { type: "boolean", enum: [true] },
                          progress: {
                            $ref: "#/components/schemas/TutorPathSummary",
                          },
                          certificateUrl: { type: "string", format: "uri" },
                          instructions: { type: "string" },
                        },
                        required: [
                          "pathComplete",
                          "progress",
                          "certificateUrl",
                          "instructions",
                        ],
                      },
                    ],
                  },
                },
              },
            },
            ...tutorErrors,
          },
        },
      },
      "/api/link/code": {
        post: {
          summary: "Generate a 6-character cross-surface link code",
          description:
            "Creates a 15-minute pairing code for linking another browser or Vibe surface to an existing Vibe Pass.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    studentId: {
                      type: "string",
                      example: "steady-mistral-4821",
                    },
                    surface: { type: "string", enum: [...SURFACES] },
                  },
                  required: ["studentId"],
                },
              },
            },
          },
          responses: {
            "201": {
              description: "Link code created",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      code: { type: "string", example: "V7K-4M9" },
                      studentId: { type: "string" },
                      expiresAt: { type: "string", format: "date-time" },
                    },
                    required: ["code", "studentId", "expiresAt"],
                  },
                },
              },
            },
            "400": {
              description: "Invalid request",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Error" },
                },
              },
            },
            "404": {
              description: "Student not found",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Error" },
                },
              },
            },
          },
        },
      },
      "/api/link/claim": {
        post: {
          summary: "Claim a cross-surface link code",
          description:
            "Claims a 6-character link code and optionally merges progress from currentStudentId non-destructively.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    code: { type: "string", example: "V7K-4M9" },
                    currentStudentId: { type: "string" },
                    surface: { type: "string", enum: [...SURFACES] },
                  },
                  required: ["code"],
                },
              },
            },
          },
          responses: {
            "200": {
              description: "Surface linked",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      studentId: { type: "string" },
                      progress: { $ref: "#/components/schemas/Progress" },
                    },
                    required: ["studentId", "progress"],
                  },
                },
              },
            },
            "400": {
              description: "Invalid request",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Error" },
                },
              },
            },
            "404": {
              description: "Link code not found",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Error" },
                },
              },
            },
            "410": {
              description: "Link code expired or already used",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Error" },
                },
              },
            },
          },
        },
      },
      "/api/auth/status": {
        get: {
          summary: "Check Mistral OAuth linking status",
          responses: {
            "200": {
              description: "OAuth availability and current linked account",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      oauthConfigured: { type: "boolean" },
                      linkedAccount: {
                        type: ["object", "null"],
                        properties: {
                          mistralUserId: { type: "string" },
                          email: { type: ["string", "null"] },
                          name: { type: ["string", "null"] },
                          studentId: { type: "string" },
                        },
                      },
                    },
                    required: ["oauthConfigured", "linkedAccount"],
                  },
                },
              },
            },
          },
        },
      },
      "/api/auth/login": {
        get: {
          summary: "Start Mistral OAuth account linking",
          responses: {
            "302": { description: "Redirect to Mistral OIDC authorize URL" },
            "501": {
              description: "OAuth not configured",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Error" },
                },
              },
            },
          },
        },
      },
      "/api/auth/callback": {
        get: {
          summary: "Mistral OAuth callback",
          responses: {
            "302": {
              description: "Redirect back to Vibe School with linked pass",
            },
            "400": {
              description: "Invalid OAuth state",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Error" },
                },
              },
            },
          },
        },
      },
      "/api/auth/logout": {
        post: {
          summary: "Sign out of linked Mistral account session",
          responses: {
            "200": {
              description: "Signed out",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: { ok: { type: "boolean" } },
                    required: ["ok"],
                  },
                },
              },
            },
          },
        },
      },
      "/api/admin/stats": {
        get: {
          summary: "Admin analytics summary (Cloudflare Access @mistral.ai)",
          responses: {
            "200": { description: "Aggregated learner and feedback stats" },
            "401": {
              description: "Authentication required",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Error" },
                },
              },
            },
            "403": {
              description: "Forbidden",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Error" },
                },
              },
            },
          },
        },
      },
      "/api/admin/sync": {
        post: {
          summary:
            "Backfill KV student progress into D1 (Cloudflare Access @mistral.ai)",
          responses: {
            "200": { description: "Backfill complete" },
            "401": {
              description: "Authentication required",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Error" },
                },
              },
            },
          },
        },
      },
    },
    components: {
      schemas: {
        Lesson: {
          type: "object",
          properties: {
            order: { type: "integer", example: 1 },
            inPath: {
              type: "boolean",
              description:
                "Whether this lesson is on the student's active learning path (always true when studentId is omitted).",
              example: true,
            },
            pathOrder: {
              type: ["integer", "null"],
              description:
                "1-based position on the student's active learning path, or null when off-path.",
              example: 1,
            },
            slug: { type: "string", example: "installation" },
            title: { type: "string", example: "Installation" },
            description: {
              type: "string",
              example: "Install Vibe and send your first prompt.",
            },
            track: {
              type: "string",
              enum: [...TRACKS],
              description: "Course track the lesson belongs to.",
              example: "start",
            },
            surfaces: {
              type: "array",
              items: {
                type: "string",
                enum: [...SURFACES],
              },
              description:
                "Vibe surfaces where the hands-on part of this item can be done.",
              example: ["cli", "vscode", "desktop"],
            },
            agentOnly: {
              type: "boolean",
              description:
                'If true, only the agent can mark this lesson complete (source must be "agent").',
              example: false,
            },
            goals: {
              type: "array",
              items: { type: "string" },
              description:
                "What the student will learn, as 3 or 4 short bullets.",
            },
            minutes: {
              type: ["integer", "null"],
              description: "Rough time to finish with a tutor, in minutes.",
              example: 15,
            },
            checklist: {
              type: "array",
              items: { type: "string" },
              description:
                "Browser steps for Work and Code Web lessons. A student without a local tutor follows them on the lesson page and marks the lesson complete there.",
            },
            selfPaced: {
              type: "boolean",
              description:
                "If true, the lesson is done by reading the page (Installation, before Vibe is installed).",
            },
            quiz: {
              type: "boolean",
              description:
                "If true, this lesson has quiz topics. Quiz instructions are appended to agentInstructions at serve time only for students on thorough pace (pass studentId).",
              example: false,
            },
            agentInstructions: {
              type: "string",
              example:
                "Verify completion by running `vibe --version` and confirming it prints a version number.",
            },
            links: { $ref: "#/components/schemas/TutorLinks" },
          },
          required: [
            "order",
            "slug",
            "title",
            "description",
            "track",
            "surfaces",
            "agentOnly",
            "quiz",
            "agentInstructions",
          ],
        },
        TutorLinks: {
          type: "object",
          description:
            "Plain GET links for the tutor, included when the request names a known student. Any agent can open them: with curl, or with Open URL / web fetch in Vibe Work, which has no shell.",
          properties: {
            start: {
              type: "string",
              format: "uri",
              description:
                "Lessons only. Starts the lesson and reports where the student is.",
            },
            complete: {
              type: "string",
              format: "uri",
              description:
                "Records the lesson or exercise. For a lesson, the response holds the next lesson so the tutor carries straight on.",
            },
            profile: {
              type: "string",
              format: "uri",
              description:
                "Saves profile answers passed as query fields, for example ?pace=thorough.",
            },
            next: {
              type: "string",
              format: "uri",
              description:
                "Starts the first unfinished lesson on the student's path.",
            },
            progress: { type: "string", format: "uri" },
          },
          required: ["complete", "profile", "next", "progress"],
        },
        TutorLesson: {
          description:
            "A lesson started through a tutor link: the lesson, its links, whether it is already done, and what the tutor does next.",
          allOf: [
            { $ref: "#/components/schemas/Lesson" },
            {
              type: "object",
              properties: {
                complete: { type: "boolean" },
                instructions: { type: "string" },
              },
              required: ["complete", "instructions", "links"],
            },
          ],
        },
        TutorNextLesson: {
          description:
            "The lesson after a completion. continueHere says whether the tutor can teach it in the same chat; if not, handoff holds the prompt the student pastes where it happens.",
          allOf: [
            { $ref: "#/components/schemas/Lesson" },
            {
              type: "object",
              properties: {
                continueHere: { type: "boolean" },
                handoff: {
                  type: ["object", "null"],
                  properties: {
                    where: {
                      type: "string",
                      enum: ["work", "cli", "vscode", "desktop"],
                    },
                    label: { type: "string" },
                    prompt: { type: "string" },
                  },
                  required: ["where", "label", "prompt"],
                },
              },
              required: ["continueHere", "handoff", "links"],
            },
          ],
        },
        TutorPathSummary: {
          type: "object",
          properties: {
            activePath: { type: "string", enum: [...PATH_IDS] },
            pathLabel: { type: "string", example: "Vibe Work only" },
            done: { type: "integer" },
            total: { type: "integer" },
            pct: { type: "integer" },
          },
          required: ["activePath", "pathLabel", "done", "total", "pct"],
        },
        TutorCompletion: {
          type: "object",
          properties: {
            completed: {
              type: "object",
              properties: {
                slug: { type: "string" },
                title: { type: "string" },
              },
              required: ["slug", "title"],
            },
            progress: { $ref: "#/components/schemas/TutorPathSummary" },
            pathComplete: { type: "boolean" },
            certificateUrl: { type: "string", format: "uri" },
            next: {
              oneOf: [
                { $ref: "#/components/schemas/TutorNextLesson" },
                { type: "null" },
              ],
            },
            instructions: {
              type: "string",
              description:
                "What the tutor does now: usually start the next lesson in the same reply.",
            },
          },
          required: [
            "completed",
            "progress",
            "pathComplete",
            "certificateUrl",
            "next",
            "instructions",
          ],
        },
        Exercise: {
          type: "object",
          properties: {
            order: { type: "integer", example: 1 },
            slug: { type: "string", example: "build-a-website" },
            title: { type: "string", example: "Build a website" },
            description: {
              type: "string",
              example: "Build and preview a small website with Vibe.",
            },
            surfaces: {
              type: "array",
              items: {
                type: "string",
                enum: [...SURFACES],
              },
              description:
                "Vibe surfaces where the hands-on part of this item can be done.",
              example: ["cli", "vscode", "desktop"],
            },
            agentInstructions: {
              type: "string",
              example:
                "Guide the student through building a small static website with Vibe and previewing it locally.",
            },
            links: { $ref: "#/components/schemas/TutorLinks" },
          },
          required: [
            "order",
            "slug",
            "title",
            "description",
            "surfaces",
            "agentInstructions",
          ],
        },
        ArtifactInput: {
          type: "object",
          additionalProperties: false,
          properties: {
            kind: { type: "string", enum: [...ARTIFACT_KINDS] },
            name: {
              type: "string",
              maxLength: MAX_ARTIFACT_NAME,
              pattern: "^[A-Za-z0-9._\\-/:]+$",
              description:
                "Short identifier, model tag or relative path, for example new-command, devstral:24b or .vibe/config.toml. No absolute paths, no ..",
            },
          },
          required: ["kind"],
        },
        Artifact: {
          type: "object",
          properties: {
            kind: { type: "string", enum: [...ARTIFACT_KINDS] },
            name: { type: "string" },
            lesson: {
              type: "string",
              description: "Lesson that reported it, if any.",
            },
            surface: { type: "string", enum: [...SURFACES] },
            at: { type: "string", format: "date-time" },
          },
          required: ["kind", "at"],
        },
        CompletedExercise: {
          type: "object",
          properties: {
            slug: { type: "string", example: "build-a-website" },
            completedAt: { type: "string", format: "date-time" },
            source: { type: "string", enum: ["browser", "agent"] },
            model: {
              type: "string",
              description:
                "The model ID used by the agent to complete this exercise, if applicable.",
              example: "mistral-large-4",
            },
            surface: { type: "string", enum: [...SURFACES] },
          },
          required: ["slug", "completedAt", "source"],
        },
        CompletedLesson: {
          type: "object",
          properties: {
            slug: { type: "string", example: "installation" },
            completedAt: { type: "string", format: "date-time" },
            source: { type: "string", enum: ["browser", "agent"] },
            model: {
              type: "string",
              description:
                "The model ID used by the agent to complete this lesson, if applicable.",
              example: "mistral-large-4",
            },
            surface: { type: "string", enum: [...SURFACES] },
          },
          required: ["slug", "completedAt", "source"],
        },
        StudentProfile: {
          type: "object",
          description:
            "Student preferences and background from the interview lesson. All fields are optional.",
          properties: {
            codingExperience: {
              type: "string",
              enum: ["rookie", "dabbler", "builder", "sage"],
              description:
                "Programming experience level. rookie = never written code, dabbler = tinkered a bit, builder = builds regularly, sage = lives in the code.",
            },
            pace: {
              type: "string",
              enum: ["fast", "thorough"],
              description:
                "Course pace. fast (default) skips quizzes and keeps explanations minimal. thorough includes quizzes and fuller explanations.",
            },
            aiTools: {
              type: "array",
              items: {
                type: "string",
                enum: [...VALID_AI_TOOLS],
              },
              description:
                "Kinds of AI tools the student has used: le-chat, chat-assistants (other AI chat assistants), coding-assistants (AI help inside an editor), coding-agents (agents that change code on their own), prompt-files (their own markdown prompt or instruction files).",
            },
            editor: {
              type: "string",
              enum: [...VALID_EDITORS],
              description:
                'Code editor the student uses. "other" covers editors not listed, "none" means they don\'t have one yet.',
            },
            terminalComfort: {
              type: "string",
              enum: ["none", "some", "very"],
              description:
                "Terminal comfort level. none = not at all, some = can get around, very = very comfortable.",
            },
            learningStyle: {
              type: "string",
              enum: ["concepts-first", "hands-on", "examples"],
              description:
                "Preferred learning style. concepts-first = explain then practice, hands-on = jump into tasks, examples = learn by example.",
            },
            depthPreference: {
              type: "string",
              enum: ["brief", "some-context", "all-details"],
              description:
                "Preferred explanation depth. brief = short and direct, some-context = moderate detail, all-details = thorough.",
            },
            languages: {
              type: "array",
              items: {
                type: "string",
                enum: ["javascript", "typescript", "python", "go", "rust"],
              },
              description:
                "Programming languages the student uses. Only populated for experienced programmers (builder/sage).",
            },
            surfaces: {
              type: "array",
              items: {
                type: "string",
                enum: [...SURFACES],
              },
              description:
                "Vibe surfaces the student uses or wants to learn: cli, vscode (VS Code extension), desktop (Vibe Desktop), code-web (Vibe Code Web), work (Vibe Work).",
            },
            role: {
              type: "string",
              enum: ["developer", "team-lead", "knowledge-worker"],
              description:
                "Picked during onboarding. Use it to choose examples.",
            },
            path: {
              type: "string",
              enum: [...PATH_IDS],
              description:
                "Active learning path chosen by the student. Defaults from role and first surface when omitted.",
            },
            os: {
              type: "string",
              description:
                "Operating system, auto-detected by the agent (e.g. macos, linux, windows).",
            },
          },
        },
        Progress: {
          type: "object",
          properties: {
            completedLessons: {
              type: "array",
              items: { $ref: "#/components/schemas/CompletedLesson" },
              example: [
                {
                  slug: "installation",
                  completedAt: "2026-03-17T12:00:00Z",
                  source: "browser",
                },
              ],
            },
            completedExercises: {
              type: "array",
              items: { $ref: "#/components/schemas/CompletedExercise" },
              example: [
                {
                  slug: "build-a-website",
                  completedAt: "2026-03-20T14:30:00Z",
                  source: "agent",
                },
              ],
            },
            profile: {
              $ref: "#/components/schemas/StudentProfile",
            },
            artifacts: {
              type: "array",
              description:
                "What the student has built, as reported by the tutor. Newest last, at most 100.",
              items: { $ref: "#/components/schemas/Artifact" },
            },
            surfacesUsed: {
              type: "array",
              description:
                "Surfaces the tutor has run in, in the order first seen.",
              items: { type: "string", enum: [...SURFACES] },
            },
            activePath: {
              type: "string",
              enum: [...PATH_IDS],
              description:
                "The student's active learning path, resolved from profile.path (or role and surface).",
              example: "cli",
            },
            pathLessons: {
              type: "array",
              description:
                "Ordered lesson slugs on the student's active learning path.",
              items: { type: "string" },
            },
            nextLesson: {
              type: ["string", "null"],
              description:
                "The first incomplete lesson slug on the student's active path, or null when the path is complete.",
              example: "interview",
            },
            activeSession: {
              type: "object",
              description:
                "Most recent active surface and lesson reported by the browser or local tutor.",
              properties: {
                surface: { type: "string", enum: [...SURFACES] },
                lessonSlug: { type: "string" },
                updatedAt: { type: "string", format: "date-time" },
              },
              required: ["updatedAt"],
            },
            linkedAccount: {
              type: "object",
              description: "Mistral account metadata when linked via OAuth.",
              properties: {
                mistralUserId: { type: "string" },
                email: { type: "string" },
                name: { type: "string" },
                linkedAt: { type: "string", format: "date-time" },
              },
              required: ["mistralUserId", "linkedAt"],
            },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
            deviceId: {
              type: "string",
              description:
                "Anonymous device identifier. Present only if the client supplied one at enrollment time.",
              example: "550e8400-e29b-41d4-a716-446655440000",
            },
          },
          required: [
            "completedLessons",
            "completedExercises",
            "artifacts",
            "surfacesUsed",
            "activePath",
            "pathLessons",
            "nextLesson",
            "createdAt",
            "updatedAt",
          ],
        },
        FeedbackInput: {
          type: "object",
          properties: {
            kind: {
              type: "string",
              enum: [...FEEDBACK_KINDS],
              description: "Category of feedback.",
              example: "outdated",
            },
            message: {
              type: "string",
              minLength: MIN_FEEDBACK_LENGTH,
              maxLength: MAX_FEEDBACK_LENGTH,
              description: "The learner's feedback text.",
            },
            page: {
              type: "string",
              maxLength: 200,
              description: "Optional page path where the feedback originated.",
              example: "/lessons/installation",
            },
            lessonSlug: {
              type: "string",
              maxLength: 64,
              description: "Optional lesson slug.",
              example: "installation",
            },
            surface: {
              type: "string",
              enum: [...SURFACES],
              description: "Optional Vibe surface the learner was using.",
            },
            studentId: {
              type: "string",
              description: "Optional Vibe Pass student ID.",
              example: "steady-mistral-4821",
            },
            rating: {
              type: "integer",
              minimum: 1,
              maximum: 5,
              description: "Optional 1-5 rating.",
            },
            contact: {
              type: "string",
              maxLength: 160,
              description:
                "Optional email or handle if the learner wants a reply.",
            },
          },
          required: ["kind", "message"],
        },
        Error: {
          type: "object",
          properties: {
            error: { type: "string" },
          },
          required: ["error"],
        },
      },
    },
  };

  return new Response(JSON.stringify(spec, null, 2), {
    status: 200,
    headers: { "Content-Type": "application/json", ...CORS_HEADERS },
  });
};
