import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SURFACES } from "./tracks";
import {
  type CertificateData,
  certificateDate,
  certificateSvg,
  cleanText,
  escapeXml,
  estimateWidth,
  FONT_STACKS,
  fitFontSize,
  PIXEL_M,
  PIXEL_TROPHY,
  pathCompletedAt,
  pickSurfaces,
  pixelRects,
  SUNSET,
  splitInTwo,
  steppedRectPath,
  stickerSvg,
} from "./trophy";

const cert: CertificateData = {
  name: "Ada Lovelace",
  studentId: "steady-mistral-4821",
  pathLabel: "Terminal developer",
  lessonCount: 16,
  surfaces: ["CLI", "VS Code"],
  date: "4 December 2026",
};

/** Throws unless every tag is closed in order (a cheap well-formedness check). */
function assertBalanced(svg: string) {
  const stack: string[] = [];
  for (const [, close, name, selfClose] of svg.matchAll(
    /<(\/?)([a-zA-Z]+)[^>]*?(\/?)>/g,
  )) {
    if (selfClose) continue;
    if (close) expect(stack.pop()).toBe(name);
    else stack.push(name);
  }
  expect(stack).toEqual([]);
}

/** Every <text> element's content, unescaped back from XML. */
function texts(svg: string): string[] {
  return [...svg.matchAll(/<text[^>]*>(.*?)<\/text>/g)].map((m) =>
    m[1]
      .replace(/<[^>]+>/g, "")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, "&"),
  );
}

describe("pixel art", () => {
  it("uses the same M cells and bands as PixelM.astro", () => {
    const source = readFileSync("src/components/PixelM.astro", "utf8");
    const fromComponent = [
      ...source.matchAll(/\[(\d), (\d), "(#[0-9A-F]{6})"\]/g),
    ].map(([, x, y, c]) => `${x},${y},${c}`);
    const fromLib: string[] = [];
    PIXEL_M.art.forEach((row, y) => {
      [...row].forEach((ch, x) => {
        if (ch !== ".") fromLib.push(`${x},${y},${PIXEL_M.palette[ch]}`);
      });
    });
    expect(fromComponent).toHaveLength(20);
    expect(fromLib.sort()).toEqual(fromComponent.sort());
  });

  it("draws the trophy from /pixel/trophy.svg's colours on a 40 x 40 grid", () => {
    expect(PIXEL_TROPHY.art).toHaveLength(40);
    for (const row of PIXEL_TROPHY.art) expect(row).toHaveLength(40);
    const source = readFileSync("public/pixel/trophy.svg", "utf8");
    const used = new Set(source.match(/#[0-9A-F]{6}/g));
    expect(new Set(Object.values(PIXEL_TROPHY.palette))).toEqual(used);
  });

  it("merges runs of cells into rects and skips empty cells", () => {
    const svg = pixelRects(
      { art: ["aa.", "aa.", "..b"], palette: { a: "#111111", b: "#222222" } },
      10,
      20,
      4,
    );
    expect(svg).toContain('shape-rendering="crispEdges"');
    expect(svg.match(/<rect/g)).toHaveLength(2);
    expect(svg).toContain(
      '<rect x="10" y="20" width="8" height="8" fill="#111111"/>',
    );
    expect(svg).toContain(
      '<rect x="18" y="28" width="4" height="4" fill="#222222"/>',
    );
  });

  it("traces stepped corners", () => {
    expect(steppedRectPath(0, 0, 10, 10, [], 1)).toBe("M0 0H10V10H0V0Z");
    const d = steppedRectPath(0, 0, 100, 100, [20, 10], 10);
    expect(d.startsWith("M20 0H80V10H90V20H100")).toBe(true);
    expect(d.endsWith("H10V10H20V0Z")).toBe(true);
  });
});

describe("text helpers", () => {
  it("escapes XML", () => {
    expect(escapeXml(`<a href="x">Tom & 'Jerry'</a>`)).toBe(
      "&lt;a href=&quot;x&quot;&gt;Tom &amp; &#39;Jerry&#39;&lt;/a&gt;",
    );
  });

  it("keeps one printable line", () => {
    expect(cleanText("  Ada\n\tLovelace\u0007 ")).toBe("Ada Lovelace");
    expect(cleanText("bad \uD800 surrogate")).toBe("bad surrogate");
    expect(cleanText("cat 🐈 ok")).toBe("cat 🐈 ok");
    expect(cleanText("🐈🐈🐈", 2)).toBe("🐈🐈");
    expect(cleanText("abcdef", 3)).toBe("abc");
  });

  it("fits a font size between the minimum and the requested size", () => {
    const font = { family: "sans", size: 100, weight: 500 } as const;
    expect(fitFontSize("Ada", font, 1000, 40)).toBe(100);
    const size = fitFontSize("A".repeat(20), font, 560, 10);
    expect(size).toBe(50);
    expect(
      estimateWidth("A".repeat(20), { ...font, size }),
    ).toBeLessThanOrEqual(560);
    expect(fitFontSize("A".repeat(200), font, 100, 40)).toBe(40);
  });

  it("splits a line in two where the halves balance", () => {
    const font = { family: "mono", size: 10, weight: 400 } as const;
    expect(splitInTwo("one two three four", font)).toEqual([
      "one two",
      "three four",
    ]);
    expect(splitInTwo("single", font)).toBeNull();
  });
});

describe("pathCompletedAt", () => {
  it("returns the latest completion on the path", () => {
    expect(
      pathCompletedAt(
        [
          { slug: "cli", completedAt: "2026-12-01T10:00:00.000Z" },
          { slug: "skills", completedAt: "2026-12-04T09:00:00.000Z" },
          { slug: "work", completedAt: "2026-12-09T09:00:00.000Z" },
          "legacy",
        ],
        ["cli", "skills"],
      ),
    ).toBe("2026-12-04T09:00:00.000Z");
  });

  it("is null when nothing on the path has a date", () => {
    expect(pathCompletedAt(["cli"], ["cli"])).toBeNull();
    expect(pathCompletedAt(undefined, ["cli"])).toBeNull();
    expect(
      pathCompletedAt([{ slug: "cli", completedAt: "not a date" }], ["cli"]),
    ).toBeNull();
  });
});

describe("certificateDate", () => {
  it("formats a day, month and year", () => {
    const localNoon = new Date(2026, 11, 4, 12).toISOString();
    expect(certificateDate(localNoon)).toBe("4 December 2026");
  });

  it("falls back to now for missing or bad dates", () => {
    const now = new Date(2027, 0, 2, 12);
    expect(certificateDate(null, now)).toBe("2 January 2027");
    expect(certificateDate("nope", now)).toBe("2 January 2027");
  });
});

describe("pickSurfaces", () => {
  it("takes the first list with a known surface, in course order", () => {
    expect(pickSurfaces([["vscode", "cli", "fax"]], SURFACES)).toEqual([
      "cli",
      "vscode",
    ]);
    expect(pickSurfaces([[], null, ["work"]], SURFACES)).toEqual(["work"]);
    expect(pickSurfaces([["fax"], undefined], SURFACES)).toEqual([]);
  });
});

describe("certificateSvg", () => {
  it("is a self-contained 1600 x 1000 SVG", () => {
    const svg = certificateSvg(cert);
    expect(svg).toMatch(
      /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="1600" height="1000" viewBox="0 0 1600 1000"/,
    );
    expect(svg).not.toMatch(/<image|href=|url\(|@import|<script/i);
    assertBalanced(svg);
  });

  it("prints the learner, path, surfaces, date and pass", () => {
    const words = texts(certificateSvg({ ...cert, host: "example.com" }));
    expect(words).toContain("VIBE SCHOOL · CERTIFICATE OF COMPLETION");
    expect(words).toContain("Ada Lovelace");
    expect(words).toContain("16 lessons · Terminal developer");
    expect(words).toContain("CLI");
    expect(words).toContain("VS CODE");
    expect(words).toContain("4 December 2026");
    expect(words).toContain("steady-mistral-4821");
    expect(words).toContain("example.com");
    expect(words).toContain("Went from zero to 60 with Mistral Vibe.");
  });

  it("uses the Vibe Pass ID when the name is blank", () => {
    const words = texts(certificateSvg({ ...cert, name: "  " }));
    expect(words.filter((w) => w === "steady-mistral-4821")).toHaveLength(2);
  });

  it("says 1 lesson, not 1 lessons", () => {
    expect(texts(certificateSvg({ ...cert, lessonCount: 1 }))).toContain(
      "1 lesson · Terminal developer",
    );
  });

  it("escapes whatever the learner types", () => {
    const svg = certificateSvg({
      ...cert,
      name: `<script>alert("x")</script>`,
    });
    expect(svg).not.toContain("<script>");
    expect(svg).toContain("&lt;script&gt;alert(&quot;x&quot;)");
    assertBalanced(svg);
  });

  it("puts long names on two lines", () => {
    const words = texts(
      certificateSvg({
        ...cert,
        name: "Maximilienne Augustine de la Rochefoucauld",
      }),
    );
    expect(words).toContain("Maximilienne Augustine");
    expect(words).toContain("de la Rochefoucauld");
  });

  it("has a paper and an ink edition", () => {
    expect(certificateSvg(cert)).toContain('fill="#FBFBF8"/>');
    const ink = certificateSvg({ ...cert, theme: "dark" });
    expect(ink).toMatch(/^<svg[^>]*>.*?<rect x="0" y="0" [^>]*fill="#171722"/);
  });

  it("carries the sunset bar and system font fallbacks", () => {
    const svg = certificateSvg(cert);
    for (const color of SUNSET) expect(svg).toContain(`fill="${color}"`);
    expect(FONT_STACKS.display.endsWith("sans-serif")).toBe(true);
    expect(FONT_STACKS.sans.endsWith("sans-serif")).toBe(true);
    expect(FONT_STACKS.mono.endsWith("monospace")).toBe(true);
    // Stacks go in double-quoted attributes, so names use single quotes.
    expect(Object.values(FONT_STACKS).join("")).not.toContain('"');
  });

  it("falls back to Mistral Vibe when no surface is known", () => {
    expect(texts(certificateSvg({ ...cert, surfaces: [] }))).toContain(
      "Mistral Vibe",
    );
  });
});

describe("stickerSvg", () => {
  it("is an 800 x 800 SVG on a transparent background", () => {
    const svg = stickerSvg({ pathLabel: "Terminal developer" });
    expect(svg).toMatch(/width="800" height="800" viewBox="0 0 800 800"/);
    expect(svg).not.toMatch(/<rect x="0" y="0" width="800" height="800"/);
    expect(svg).not.toMatch(/<image|href=|url\(|<script/i);
    assertBalanced(svg);
  });

  it("says Vibe School, 0 to 60 and the path", () => {
    const words = texts(stickerSvg({ pathLabel: "VS Code developer" }));
    expect(words).toEqual(["VIBE SCHOOL", "0", "60", "VS CODE DEVELOPER"]);
  });
});
