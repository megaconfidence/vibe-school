import { describe, expect, it } from "vitest";
import {
  profileBodyFromQuery,
  VALID_AI_TOOLS,
  VALID_EDITORS,
  validateProfile,
} from "./profile";

describe("validateProfile", () => {
  it("accepts known fields and ignores unknown ones", () => {
    const { profile, errors } = validateProfile({
      pace: "thorough",
      aiTools: ["chat-assistants", "prompt-files"],
      surfaces: ["work"],
      surface: "work",
    });
    expect(errors).toEqual([]);
    expect(profile).toEqual({
      pace: "thorough",
      aiTools: ["chat-assistants", "prompt-files"],
      surfaces: ["work"],
    });
  });

  it("stores the kind of tool for product names older clients send", () => {
    const { profile, errors } = validateProfile({
      aiTools: ["chatgpt", "claude", "copilot", "claude-code", "le-chat"],
      editor: "cursor",
    });
    expect(errors).toEqual([]);
    expect(profile.aiTools).toEqual([
      "chat-assistants",
      "coding-assistants",
      "coding-agents",
      "le-chat",
    ]);
    expect(profile.editor).toBe("other");
  });

  it("rejects values outside the lists", () => {
    const { errors } = validateProfile({ pace: "slow", aiTools: ["x"] });
    expect(errors).toHaveLength(2);
  });

  it("names no other company's product in the lists it documents", () => {
    const products =
      /chatgpt|claude|gemini|copilot|cursor|codex|windsurf|opencode/i;
    expect(
      [...VALID_AI_TOOLS, ...VALID_EDITORS].filter((v) => products.test(v)),
    ).toEqual([]);
  });
});

describe("profileBodyFromQuery", () => {
  it("reads list fields from commas or repeated keys", () => {
    const body = profileBodyFromQuery(
      new URLSearchParams(
        "pace=thorough&aiTools=chat-assistants, coding-agents&languages=go&languages=rust&surface=work",
      ),
    );
    expect(body).toEqual({
      pace: "thorough",
      aiTools: ["chat-assistants", "coding-agents"],
      languages: ["go", "rust"],
    });
  });

  it("clears a list with an empty value", () => {
    expect(profileBodyFromQuery(new URLSearchParams("aiTools="))).toEqual({
      aiTools: [],
    });
  });

  it("feeds validateProfile", () => {
    const { profile, errors } = validateProfile(
      profileBodyFromQuery(
        new URLSearchParams("role=knowledge-worker&os=macOS"),
      ),
    );
    expect(errors).toEqual([]);
    expect(profile).toEqual({ role: "knowledge-worker", os: "macos" });
  });
});
