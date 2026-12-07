// Course content rules (AGENTS.md): on every surface Vibe records each lesson
// and moves on itself, so nothing a tutor reads may send the student back to
// the website to mark a lesson complete; and the course never names other
// companies' AI products. Reads lesson and exercise MDX, the plugin skills,
// and every tutor-facing string the API serves.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function walk(dir: string, predicate: (p: string) => boolean): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return walk(full, predicate);
    return predicate(full) ? [full] : [];
  });
}

const files = [
  ...walk("src/content", (p) => /\.mdx?$/.test(p)),
  ...walk("plugin", (p) => p.endsWith(".md")),
  "src/pages/llms.txt.ts",
  "src/lib/formatting-instructions.ts",
  "src/lib/quiz-instructions.ts",
  "src/lib/prompts.ts",
  "src/lib/tutor.ts",
  "src/components/AgentPrompt.astro",
];

/** `file:line: text` for every line where `test` is true. */
function hits(test: (line: string) => boolean): string[] {
  return files.flatMap((file) =>
    readFileSync(file, "utf-8")
      .split("\n")
      .flatMap((line, i) =>
        test(line) ? [`${file}:${i + 1}: ${line.trim()}`] : [],
      ),
  );
}

// "tell them to click Mark complete", "click **Mark complete** on the lesson
// page", "head back to the lesson page".
const SEND_BACK =
  /(tell|ask) (them|the student) to click|click (\*\*)?mark complete(\*\*)? on|head back to|go back to the (lesson page|website) (and|to) /i;
// Sentences that forbid it ("Never ask the student to click Mark complete or
// to go back to the website", "should never have to go back") are fine.
const FORBIDS =
  /never (ask (them|the student) to click mark complete|have to go back to the website)[^.:]*/gi;
const sendsBack = (line: string) => SEND_BACK.test(line.replace(FORBIDS, ""));

// Other companies' AI products. "OpenAI-compatible" (an API standard) and
// editors Vibe runs in (VS Code, JetBrains, Zed) are fine.
const PRODUCTS =
  /\b(chatgpt|claude|gemini|copilot|codex|windsurf|opencode|kimi|perplexity|custom gpts?)\b|\bcursor\b(?![-:])/i;

describe("course content policy", () => {
  it("finds the files it checks", () => {
    expect(files.length).toBeGreaterThan(30);
  });

  it("never sends the student back to the website to mark a lesson complete", () => {
    expect(hits(sendsBack)).toEqual([]);
  });

  it("never names other companies' AI products", () => {
    expect(hits((line) => PRODUCTS.test(line))).toEqual([]);
  });

  it("catches what it should", () => {
    for (const bad of [
      "tell them to click **Mark complete** on the lesson page",
      "Click Mark complete on the Interview lesson page",
      "Head back to the lesson page and click Mark complete",
    ]) {
      expect(sendsBack(bad), bad).toBe(true);
    }
    expect(
      sendsBack(
        "Never ask the student to click Mark complete or to go back to the website: you record it.",
      ),
    ).toBe(false);
    for (const bad of ["ChatGPT Projects", "Claude Code", "a Cursor window"]) {
      expect(PRODUCTS.test(bad), bad).toBe(true);
    }
    for (const good of [
      "an OpenAI-compatible endpoint",
      "cursor-pointer",
      "JetBrains and Zed via ACP",
    ]) {
      expect(PRODUCTS.test(good), good).toBe(false);
    }
  });
});
