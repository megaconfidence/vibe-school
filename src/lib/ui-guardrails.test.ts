// Automated UI design-system guardrails (see DESIGN.md and
// .vibe/skills/vibe-school-ui/SKILL.md). Catches common visual regressions
// before they merge.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function walk(dir: string, predicate: (p: string) => boolean): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...walk(full, predicate));
    } else if (predicate(full)) {
      out.push(full);
    }
  }
  return out;
}

const astroFiles = [
  "src/layouts/Base.astro",
  ...walk("src/components", (p) => p.endsWith(".astro")),
  ...walk("src/pages", (p) => p.endsWith(".astro")),
];

describe("UI design system guardrails (DESIGN.md)", () => {
  it("forbids micro-text (text-xs and sub-0.78rem font sizes) across templates and CSS", () => {
    const hits: string[] = [];

    for (const file of astroFiles) {
      const lines = readFileSync(file, "utf-8").split("\n");
      lines.forEach((line, idx) => {
        if (/\btext-xs\b|text-\[0\.[1-7]/.test(line)) {
          hits.push(`${file}:${idx + 1}: ${line.trim()}`);
        }
      });
    }

    const cssLines = readFileSync("src/styles/main.css", "utf-8").split("\n");
    cssLines.forEach((line, idx) => {
      const m = /font-size:\s*(0\.\d+)rem/.exec(line);
      if (m && Number(m[1]) < 0.78) {
        hits.push(`src/styles/main.css:${idx + 1}: ${line.trim()}`);
      }
    });

    expect(hits).toEqual([]);
  });

  it("forbids curved left-border accent stripes on UI elements", () => {
    const hits: string[] = [];

    for (const file of astroFiles) {
      const lines = readFileSync(file, "utf-8").split("\n");
      lines.forEach((line, idx) => {
        if (/\bborder-l-\d/.test(line)) {
          hits.push(`${file}:${idx + 1}: ${line.trim()}`);
        }
      });
    }

    const cssLines = readFileSync("src/styles/main.css", "utf-8").split("\n");
    cssLines.forEach((line, idx) => {
      if (
        /border-left\s*:/.test(line) ||
        /box-shadow:\s*inset\s+\d+px\s+0\s+0/.test(line)
      ) {
        hits.push(`src/styles/main.css:${idx + 1}: ${line.trim()}`);
      }
    });

    expect(hits).toEqual([]);
  });

  it("forbids em dashes in rendered Astro markup", () => {
    const hits: string[] = [];

    for (const file of astroFiles) {
      const lines = readFileSync(file, "utf-8").split("\n");
      lines.forEach((line, idx) => {
        const trimmed = line.trim();
        if (
          trimmed.includes("\u2014") &&
          !trimmed.startsWith("//") &&
          !trimmed.startsWith("/*") &&
          !trimmed.startsWith("*") &&
          !trimmed.startsWith("<!--")
        ) {
          hits.push(`${file}:${idx + 1}: ${trimmed}`);
        }
      });
    }

    expect(hits).toEqual([]);
  });

  it("keeps Disenroll in the Vibe Pass popover and out of the footer", () => {
    const base = readFileSync("src/layouts/Base.astro", "utf-8");
    const footerMatch = /<footer[\s\S]*?<\/footer>/.exec(base);
    expect(footerMatch).not.toBeNull();
    expect(footerMatch?.[0]).not.toContain("/disenroll");
    expect(footerMatch?.[0]).not.toMatch(/Disenroll/i);

    const popoverMatch = /id="pass-popover"[\s\S]*?<\/nav>/.exec(base);
    expect(popoverMatch).not.toBeNull();
    expect(popoverMatch?.[0]).toContain("/disenroll");
  });

  it("forbids cramped 5-column card grids", () => {
    const hits: string[] = [];
    for (const file of astroFiles) {
      const lines = readFileSync(file, "utf-8").split("\n");
      lines.forEach((line, idx) => {
        if (/\bgrid-cols-5\b/.test(line)) {
          hits.push(`${file}:${idx + 1}: ${line.trim()}`);
        }
      });
    }
    expect(hits).toEqual([]);
  });
});
