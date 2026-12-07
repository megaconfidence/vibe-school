// Automated UI design-system guardrails (see DESIGN.md and
// .vibe/skills/vibe-school-ui/SKILL.md). Each check reads the source as
// text, with comments blanked out (MDX is read as written), and reports
// `file:line: text` for every hit.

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

const isAstro = (p: string) => p.endsWith(".astro");
const astroFiles = [
  ...walk("src/layouts", isAstro),
  ...walk("src/components", isAstro),
  ...walk("src/pages", isAstro),
];
const cssFiles = walk("src/styles", (p) => p.endsWith(".css"));
// The browser script builds parts of the UI and writes its strings.
const scriptFiles = ["public/school.js"];
// Lesson, exercise, and page notes.
const contentFiles = walk("src/content", (p) => /\.mdx?$/.test(p));

const read = (file: string) => readFileSync(file, "utf-8");

// ---------- Patterns ----------

// text-xs, arbitrary sizes under 0.8 (text-[0.75rem], text-[.7em]), and
// text-[8px] to text-[11px].
const MICRO_CLASS =
  /(?<![\w-])text-(?:xs(?![\w-])|\[0?\.[0-7]|\[(?:\d|1[01])(?:\.\d+)?px)/;
// border-l, border-l-2, border-l-[3px], border-s-4, but not border-lime-500
// or border-slate-200.
const LEFT_BORDER_CLASS = /(?<![\w-])border-[ls](?![a-z0-9_])/;
// `inset <x> 0 ...` with a non-zero x paints a side stripe, in CSS or in
// Tailwind's shadow-[inset_3px_0_0_...]. `inset 0 0 0 1px` rings are fine.
const INSET_STRIPE =
  /\binset[\s_]+(?!-?0*\.?0+(?:px|rem|em)?[\s_])-?\d*\.?\d+(?:px|rem|em)?[\s_]+0(?:px|rem|em)?(?![\d.%a-z])/;
// bg-stone-100, dark:text-gray-400, var(--color-zinc-800). Prose theme
// classes such as dark:prose-invert carry no shade, so they pass.
const NEUTRAL_PALETTE =
  /-(?:gray|stone|slate|zinc|neutral)-(?:50|[1-9]00|950)(?![\w-])/;
// grid-cols-5 and up, or repeat(5+, ...). Text cards get 2 to 3 columns.
const CRAMPED_GRID =
  /(?<![\w-])grid-cols-(?:(?:[5-9]|1[0-2])(?![\w.-])|\[repeat\((?:[5-9]|1[0-2]),)/;
// The character, its HTML entities, and the JS escape.
const EM_DASH = /\u2014|&mdash;|&#8212;|&#x2014;|\\u2014/i;
// Inputs nobody types into, so they don't take .field.
const NON_TEXT_INPUT =
  /^(?:checkbox|radio|hidden|range|color|file|submit|button|reset|image)$/;
// A control's whole label: "Mark complete", "Mark as done".
const MARK_COMPLETE = /^\W*mark (?:as )?(?:complete|done)\W*$/i;
// A label that leads on: "Next: Skills", "All exercises", "Back to the course".
const NEXT_CONTROL =
  /\bNext\b|\bAll exercises\b|\bBack to (?:the|your) course\b/;
// Copy that explains how to use a control instead of letting its state show
// it: "Click again to go on", "Press again", "tap it again".
const HOW_TO_COPY = /\b(?:click|press|tap)(?:\s+(?:it|this|here))?\s+again\b/i;
// The pages that end with the finish-and-continue button, and the button.
const finishPages = [
  join("src", "pages", "lessons", "[slug].astro"),
  join("src", "pages", "exercises", "[slug].astro"),
];
const finishButton = join("src", "components", "FinishButton.astro");

// ---------- Helpers ----------

/** Blanks out HTML, block, and line comments but keeps line breaks, so hits
 * keep their line numbers. A comment opener counts only at the start of a
 * line or after a space, `{`, `(`, `;`, or `,`, so URLs and globs stay. */
function stripComments(src: string): string {
  const blank = (text: string) => text.replace(/[^\n]/g, "");
  return src
    .replace(/<!--[\s\S]*?-->/g, blank)
    .replace(
      /(^|[\s{(;])(\/\*[\s\S]*?\*\/)/gm,
      (_match, lead: string, comment: string) => lead + blank(comment),
    )
    .replace(/(^|[\s{(;,])\/\/.*$/gm, "$1");
}

const lineOf = (src: string, index: number) =>
  src.slice(0, index).split("\n").length;

/** `file:line: text` for every line that matches. */
function scanLines(
  files: string[],
  pattern: RegExp,
  keepComments = false,
): string[] {
  const hits: string[] = [];
  for (const file of files) {
    const raw = read(file);
    const rawLines = raw.split("\n");
    const lines = (keepComments ? raw : stripComments(raw)).split("\n");
    for (const [i, line] of lines.entries()) {
      if (pattern.test(line)) {
        hits.push(`${file}:${i + 1}: ${rawLines[i].trim()}`);
      }
    }
  }
  return hits;
}

/** Runs a whole-source check on each file and prefixes its hits. */
function check(files: string[], find: (src: string) => string[]): string[] {
  return files.flatMap((file) =>
    find(stripComments(read(file))).map((hit) => `${file}:${hit}`),
  );
}

/** CSS font sizes (stylesheets, <style>, style="") under 0.78rem or 12px. */
function smallFontSizes(src: string): string[] {
  const hits: string[] = [];
  for (const decl of src.matchAll(/\bfont(?:-size)?\s*:\s*([^;"}]*)/g)) {
    for (const size of decl[1].matchAll(/(\d*\.?\d+)(rem|px)\b/g)) {
      const n = Number(size[1]);
      if ((size[2] === "rem" && n < 0.78) || (size[2] === "px" && n < 12)) {
        hits.push(`${lineOf(src, decl.index ?? 0)}: ${decl[0].trim()}`);
      }
    }
  }
  return hits;
}

/** border-left and border-inline-start declarations, except resets (0,
 * none) and the prose blockquote rule. */
function leftBorderDecls(src: string): string[] {
  const hits: string[] = [];
  const decls = /\bborder-(?:left|inline-start)(?:-[a-z]+)?\s*:\s*([^;"}]*)/g;
  for (const m of src.matchAll(decls)) {
    if (/^(?:0|0px|none)$/.test(m[1].trim())) continue;
    const at = m.index ?? 0;
    const open = src.lastIndexOf("{", at);
    const selectorStart = Math.max(
      src.lastIndexOf("}", open - 1),
      src.lastIndexOf("{", open - 1),
      src.lastIndexOf(";", open - 1),
    );
    if (/\bblockquote\b/.test(src.slice(selectorStart + 1, open))) continue;
    hits.push(`${lineOf(src, at)}: ${m[0].trim()}`);
  }
  return hits;
}

interface FormControl {
  name: string;
  tag: string;
  line: number;
}

/** Where an opening tag ends: the index of its closing `>`, scanning from
 * `from` (just past the tag name) over quoted values and {...} expressions. */
function tagEnd(src: string, from: number): number {
  let end = from;
  let depth = 0;
  let quote = "";
  while (end < src.length) {
    const c = src[end];
    if (quote) {
      if (c === quote) quote = "";
    } else if (c === '"' || c === "'" || c === "`") {
      quote = c;
    } else if (c === "{") {
      depth++;
    } else if (c === "}") {
      depth--;
    } else if (c === ">" && depth === 0) {
      break;
    }
    end++;
  }
  return end;
}

/** Opening tags of <input>, <select>, and <textarea>, even when they span
 * lines or hold {...} expressions. */
function formControlTags(src: string): FormControl[] {
  const tags: FormControl[] = [];
  for (const m of src.matchAll(/<(input|select|textarea)\b/g)) {
    const start = m.index ?? 0;
    const end = tagEnd(src, start + m[0].length);
    tags.push({
      name: m[1],
      tag: src.slice(start, end + 1),
      line: lineOf(src, start),
    });
  }
  return tags;
}

/** The raw value of a tag's class or class:list attribute. */
function classAttr(tag: string): string {
  const m = /(?<![\w-])class(?::list)?\s*=\s*/.exec(tag);
  if (!m) return "";
  const start = m.index + m[0].length;
  const open = tag[start];
  if (open === '"' || open === "'") {
    return tag.slice(start + 1, tag.indexOf(open, start + 1));
  }
  let depth = 0;
  for (let i = start; i < tag.length; i++) {
    if (tag[i] === "{") depth++;
    if (tag[i] === "}") {
      depth--;
      if (depth === 0) return tag.slice(start, i + 1);
    }
  }
  return tag.slice(start);
}

/** String constants in a file, such as `const field = "field";`. */
function stringConstants(src: string): Map<string, string> {
  const consts = new Map<string, string>();
  const decls = /\bconst\s+([A-Za-z_]\w*)\s*=\s*(["'`])([^"'`]*)\2/g;
  for (const m of src.matchAll(decls)) consts.set(m[1], m[3]);
  return consts;
}

/** The classes a class attribute can produce: a quoted value as written; for
 * a {...} expression, its quoted text plus the string constants it uses
 * (`${field}`, `[field, "x"]`). */
function classesOf(value: string, consts: Map<string, string>): string {
  if (!value.startsWith("{")) return value;
  const parts: string[] = [];
  for (const m of value.matchAll(/"([^"]*)"|'([^']*)'|`([^`]*)`/g)) {
    parts.push((m[1] ?? m[2] ?? m[3] ?? "").replace(/\$\{[^}]*\}/g, " "));
  }
  const code = value.replace(/"[^"]*"|'[^']*'/g, " ");
  for (const [name, text] of consts) {
    if (new RegExp(`(?<![\\w$.-])${name}(?![\\w$-])`).test(code)) {
      parts.push(text);
    }
  }
  return parts.join(" ");
}

const hasClass = (classes: string, name: string) =>
  new RegExp(`(?<![\\w-])${name}(?![\\w-])`).test(classes);

/** Form controls carrying .choice, and text controls missing .field. */
function formControlIssues(src: string): {
  choice: string[];
  noField: string[];
} {
  const consts = stringConstants(src);
  const choice: string[] = [];
  const noField: string[] = [];
  for (const { name, tag, line } of formControlTags(src)) {
    const classes = classesOf(classAttr(tag), consts);
    const type =
      /(?<![\w-])type\s*=\s*["']([^"']*)["']/.exec(tag)?.[1] ?? "text";
    // aria-hidden inputs are spam traps that nobody sees.
    const typed =
      !NON_TEXT_INPUT.test(type) && !/aria-hidden\s*=\s*["']true["']/.test(tag);
    if (hasClass(classes, "choice")) choice.push(`${line}: <${name}>`);
    if (typed && !hasClass(classes, "field")) {
      noField.push(`${line}: <${name}>`);
    }
  }
  return { choice, noField };
}

/** Top "&larr; Course" and "&larr; Exercises" links that aren't .back-link. */
function backLinkIssues(src: string): string[] {
  const hits: string[] = [];
  const links =
    /<a\b[^>]*>\s*(?:&larr;|\u2190)\s*(?:Course|Exercises)\s*<\/a>/g;
  for (const m of src.matchAll(links)) {
    if (!hasClass(classAttr(m[0]), "back-link")) {
      hits.push(`${lineOf(src, m.index ?? 0)}: ${m[0]}`);
    }
  }
  return hits;
}

/** Links and buttons with their text, minus tags and entities. Text in a
 * {...} expression stays, so `{next ? `Next: ${t}` : "Back"}` reads "Next". */
function controls(src: string): { line: number; text: string }[] {
  const found: { line: number; text: string }[] = [];
  for (const m of src.matchAll(/<(a|button)\b/g)) {
    const start = m.index ?? 0;
    const open = tagEnd(src, start + m[0].length);
    const close = src.indexOf(`</${m[1]}>`, open);
    if (close === -1) continue;
    const text = src
      .slice(open + 1, close)
      .replace(/<[^>]*>|&[#\w]+;/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    found.push({ line: lineOf(src, start), text });
  }
  return found;
}

/** Buttons and links labelled "Mark complete" (or "Mark as done"). Only
 * FinishButton marks a page done. */
function markCompleteControls(src: string): string[] {
  return controls(src)
    .filter((c) => MARK_COMPLETE.test(c.text))
    .map((c) => `${c.line}: ${c.text}`);
}

/** Buttons and links that lead on to what's next. On lesson and exercise
 * pages, that's FinishButton's second step. */
function nextControls(src: string): string[] {
  return controls(src)
    .filter((c) => NEXT_CONTROL.test(c.text))
    .map((c) => `${c.line}: ${c.text}`);
}

/** What FinishButton shows besides its control: any element or text left
 * once the #finish wrapper, the <a> (with all it holds), and .sr-only parts
 * (the live region) are set aside. The control's look and label say what it
 * does, so a helper line, step squares, or a note under it all count, even
 * while empty or hidden. */
function finishExtras(src: string): string[] {
  const blank = (text: string) => text.replace(/[^\n]/g, "");
  const rest = src
    .replace(/^---\r?\n[\s\S]*?\r?\n---/, blank)
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, blank)
    .replace(/<(a|button)\b[\s\S]*?<\/\1>/, blank)
    .replace(
      /<([a-z][\w-]*)\b[^>]*(?<![\w-])sr-only(?![\w-])[^>]*>[\s\S]*?<\/\1>/gi,
      blank,
    )
    .replace(/<div\b[^>]*\bid="finish"[^>]*>/, blank)
    .replace(/<\/[a-z][\w-]*\s*>/gi, blank);
  return [...rest.matchAll(/\S[^\n]*/g)].map(
    (m) => `${lineOf(rest, m.index ?? 0)}: ${m[0].trim()}`,
  );
}

/** An element, found by id, from its opening tag to the matching close. */
function elementById(src: string, id: string): string {
  const at = src.indexOf(`id="${id}"`);
  if (at === -1) return "";
  const start = src.lastIndexOf("<", at);
  const rest = src.slice(start);
  const tagName = /^<([a-z][\w-]*)/i.exec(rest)?.[1] ?? "div";
  const tags = new RegExp(`<(/?)${tagName}\\b[^>]*?(/?)>`, "g");
  let depth = 0;
  for (const m of rest.matchAll(tags)) {
    if (m[1]) depth--;
    else if (!m[2]) depth++;
    if (depth === 0) return rest.slice(0, (m.index ?? 0) + m[0].length);
  }
  return rest;
}

// ---------- Checks ----------

describe("UI design system guardrails (DESIGN.md)", () => {
  it("finds the files it checks", () => {
    expect(astroFiles).toContain(join("src", "layouts", "Base.astro"));
    expect(cssFiles).toContain(join("src", "styles", "main.css"));
    expect(contentFiles.length).toBeGreaterThan(0);
  });

  it("forbids micro-text: text-xs, tiny arbitrary sizes, CSS under 0.78rem or 12px", () => {
    expect([
      ...scanLines([...astroFiles, ...cssFiles, ...scriptFiles], MICRO_CLASS),
      ...check([...astroFiles, ...cssFiles], smallFontSizes),
    ]).toEqual([]);
  });

  it("forbids left-border accents and inset side stripes on UI elements", () => {
    const files = [...astroFiles, ...cssFiles, ...scriptFiles];
    expect([
      ...scanLines(files, LEFT_BORDER_CLASS),
      ...scanLines(files, INSET_STRIPE),
      ...check([...astroFiles, ...cssFiles], leftBorderDecls),
    ]).toEqual([]);
  });

  it("forbids Tailwind neutral palettes (gray, stone, slate, zinc, neutral)", () => {
    expect(
      scanLines([...astroFiles, ...cssFiles, ...scriptFiles], NEUTRAL_PALETTE),
    ).toEqual([]);
  });

  it("forbids .choice on <input>, <select>, and <textarea>", () => {
    expect(check(astroFiles, (src) => formControlIssues(src).choice)).toEqual(
      [],
    );
  });

  it("puts every text input, select, and textarea on .field", () => {
    expect(check(astroFiles, (src) => formControlIssues(src).noField)).toEqual(
      [],
    );
  });

  it("forbids em dashes in rendered copy", () => {
    expect([
      ...scanLines([...astroFiles, ...scriptFiles], EM_DASH),
      ...scanLines(contentFiles, EM_DASH, true),
    ]).toEqual([]);
  });

  it("keeps Disenroll in the Vibe Pass popover and out of the footer", () => {
    const base = read("src/layouts/Base.astro");
    const popover = elementById(base, "pass-popover");
    expect(popover).toMatch(/<a href="\/disenroll"[^>]*>\s*Disenroll\s*<\/a>/);
    expect(base.replace(popover, "")).not.toMatch(/disenroll/i);
    for (const file of astroFiles) {
      const footers = read(file).match(/<footer\b[\s\S]*?<\/footer>/g) ?? [];
      for (const footer of footers) {
        expect(footer, file).not.toMatch(/disenroll/i);
      }
    }
  });

  it("keeps the footer to Docs, Discord, Feedback, and About", () => {
    const base = read("src/layouts/Base.astro");
    const links = /const footerLinks = \[([\s\S]*?)\];/.exec(base)?.[1] ?? "";
    expect([...links.matchAll(/label: "([^"]+)"/g)].map((m) => m[1])).toEqual([
      "Docs",
      "Discord",
      "Feedback",
      "About",
    ]);
  });

  it("forbids cramped grids of 5 or more columns", () => {
    expect(scanLines([...astroFiles, ...scriptFiles], CRAMPED_GRID)).toEqual(
      [],
    );
  });

  it("uses .back-link for the Course and Exercises links at the top of pages", () => {
    expect(check(astroFiles, backLinkIssues)).toEqual([]);
  });

  it("ends lessons and exercises with one finish button, not Mark complete beside Next", () => {
    for (const file of finishPages) {
      const src = stripComments(read(file));
      expect(src.match(/<FinishButton\b/g) ?? [], file).toHaveLength(1);
      // The button's script owns its label, so no page builds its own.
      expect(src, file).not.toMatch(/\bmark complete\b/i);
    }
    expect([
      ...check(finishPages, nextControls),
      ...check(
        astroFiles.filter((f) => !f.endsWith("FinishButton.astro")),
        markCompleteControls,
      ),
    ]).toEqual([]);
  });

  it("lets the finish button's state speak, with no helper text beside it", () => {
    expect(astroFiles).toContain(finishButton);
    expect([
      ...check([finishButton], finishExtras),
      ...scanLines([...astroFiles, ...scriptFiles], HOW_TO_COPY),
    ]).toEqual([]);
  });
});

describe("guardrail checks catch what they should", () => {
  const samples: [string, RegExp, string[], string[]][] = [
    [
      "micro-text",
      MICRO_CLASS,
      [
        "text-xs",
        "sm:text-xs",
        "text-[0.7rem]",
        "text-[.75rem]",
        "text-[11px]",
      ],
      ["text-sm", "text-[0.8125rem]", "text-[0.9375rem]", "text-[12px]"],
    ],
    [
      "left border",
      LEFT_BORDER_CLASS,
      ["border-l", "border-l-2", "md:border-l-[3px]", "border-s-4"],
      ["border-lime-500", "border-slate-200", "border-x", "border-t"],
    ],
    [
      "inset stripe",
      INSET_STRIPE,
      [
        "box-shadow: inset 3px 0 0 var(--accent)",
        "shadow-[inset_2px_0_0_var(--accent)]",
        "inset -4px 0 0 red",
      ],
      ["box-shadow: inset 0 0 0 1px var(--accent)", "inset: 0", "-inset-x-4"],
    ],
    [
      "neutral palette",
      NEUTRAL_PALETTE,
      [
        "bg-stone-100",
        "dark:text-gray-400",
        "border-zinc-800/50",
        "var(--color-slate-500)",
      ],
      [
        "dark:prose-invert",
        "prose-stone",
        "bg-crimson",
        "text-[var(--text-muted)]",
      ],
    ],
    [
      "cramped grid",
      CRAMPED_GRID,
      ["grid-cols-5", "lg:grid-cols-6", "grid-cols-[repeat(5,minmax(0,1fr))]"],
      ["grid-cols-2", "lg:grid-cols-3", "grid-cols-[14rem_minmax(0,1fr)]"],
    ],
    [
      "em dash",
      EM_DASH,
      ["a \u2014 b", "a &mdash; b", "a &#8212; b", "a \\u2014 b"],
      ["a - b", "a \u2013 b", "a &ndash; b"],
    ],
    [
      "how-to copy",
      HOW_TO_COPY,
      [
        "Marks this lesson done. Click again to go to the next lesson.",
        "Marked complete. Press again to go on.",
        "tap it again",
      ],
      [
        "Mark complete",
        "Next: Projects",
        "Couldn't save. Try again.",
        "Press Esc to close",
      ],
    ],
  ];
  for (const [name, pattern, bad, good] of samples) {
    it(`${name} pattern`, () => {
      expect(bad.filter((s) => !pattern.test(s))).toEqual([]);
      expect(good.filter((s) => pattern.test(s))).toEqual([]);
    });
  }

  it("source checks", () => {
    expect(
      smallFontSizes(".a { font-size: 0.75rem; }\n.b { font: 400 11px/1 x; }"),
    ).toHaveLength(2);
    expect(
      smallFontSizes(".a { font-size: 0.78rem; font-size: 0.6em; }"),
    ).toEqual([]);
    expect(
      leftBorderDecls(".a { border-left: 3px solid var(--accent); }"),
    ).toHaveLength(1);
    expect(
      leftBorderDecls(
        ".prose :where(blockquote) { border-left-width: 2px; }\n.b { border-left: 0; }",
      ),
    ).toEqual([]);
    expect(
      formControlIssues(
        [
          'const field = "choice px-3";',
          '<input class={[field, "mt-2"]} />',
          '<select class="field"></select>',
          '<input type="checkbox" class="h-4" />',
          '<input aria-hidden="true" />',
        ].join("\n"),
      ),
    ).toEqual({ choice: ["2: <input>"], noField: ["2: <input>"] });
    expect(
      backLinkIssues(
        '<a href="/" class="text-sm">&larr; Course</a>\n<a href="/" class="back-link">&larr; Course</a>',
      ),
    ).toHaveLength(1);
    expect(
      elementById('<div id="x"><div>a</div><b>c</b></div><p>z</p>', "x"),
    ).toBe('<div id="x"><div>a</div><b>c</b></div>');
    // The old pair: a Mark complete button beside a separate Next link.
    const pair = [
      '<button type="button" id="mark-complete" class:list={["hidden", a ? "btn" : "link"]} title={a ? undefined : "Vibe marks it."}>Mark complete</button>',
      '<a id="next-link" href="/" class="btn btn-primary btn-lg"><span>{next ? "Next: " + next.title : "Back to the course"}</span> <span class="arrow">&rarr;</span></a>',
      '<a id="ex-all" href="/exercises" class="btn btn-primary btn-lg">All exercises <span class="arrow">&rarr;</span></a>',
    ].join("\n");
    expect(markCompleteControls(pair)).toEqual(["1: Mark complete"]);
    expect(nextControls(pair)).toHaveLength(2);
    const finish = [
      '<FinishButton href="/lessons/skills" label={"Next: " + next.title} />',
      "<p>Click <strong>Mark complete</strong> below.</p>",
      '<a href="/" class="back-link">&larr; Course</a>',
    ].join("\n");
    expect([...markCompleteControls(finish), ...nextControls(finish)]).toEqual(
      [],
    );
    // A helper line under the finish button, even an empty one filled in
    // by script, or a note beside it. The live region is fine.
    const button = [
      "---",
      "const { href, label } = Astro.props;",
      "---",
      '<div id="finish" class="finish">',
      '  <a href={href} class="btn"><span class="box"><span class="sr-only"></span></span>{label}</a>',
      '  <p id="finish-hint" class="finish-hint" hidden><span class="finish-steps" aria-hidden="true"><i></i><i></i></span><span data-finish-hint></span></p>',
      '  <p class="sr-only" aria-live="polite"></p>',
      "</div>",
    ].join("\n");
    expect(finishExtras(button)).toEqual([
      '6: <p id="finish-hint" class="finish-hint" hidden><span class="finish-steps" aria-hidden="true"><i><i><span data-finish-hint>',
    ]);
    expect(finishExtras(button.replace(/\n {2}<p id=[^\n]*/, ""))).toEqual([]);
    expect(
      finishExtras(
        '<div id="finish"><a href="/">Next</a>Two clicks: done, then next.<span class="not-sr-only">Again</span></div>',
      ),
    ).toEqual([
      '1: Two clicks: done, then next.<span class="not-sr-only">Again',
    ]);
  });
});
