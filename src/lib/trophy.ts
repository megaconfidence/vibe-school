// Completion certificate and pixel sticker for /trophy, built as standalone
// SVG strings. Everything is inline: pixel art is <rect>s and text uses font
// stacks that end in system fonts, so nothing loads from the network. One
// string previews in an <img>, rasterises to PNG on a canvas, and downloads
// as an .svg that looks the same.
//
// No runtime imports, so the page script can bundle it as is.

export type CertificateTheme = "light" | "dark";
export type FontFamily = "display" | "sans" | "mono";

export interface FontSpec {
  family: FontFamily;
  /** Font size in px. */
  size: number;
  weight: number;
  /** Letter spacing in em (SVG gets it in px). */
  tracking?: number;
}

/** Width of `text` in px when set in `font`. */
export type Measure = (text: string, font: FontSpec) => number;

export interface PixelArt {
  /** One string per row; each character is a cell, "." is empty. */
  art: readonly string[];
  palette: Readonly<Record<string, string>>;
}

export const CERTIFICATE_SIZE = { width: 1600, height: 1000 } as const;
export const STICKER_SIZE = { width: 800, height: 800 } as const;

/** Sunset bands, yellow to red: the certificate's top bar, the sticker's stripes. */
export const SUNSET = [
  "#FFD800",
  "#FFAF01",
  "#FF8204",
  "#FA500F",
  "#E10500",
] as const;

/** The pixel M, 7 x 5 cells: the same cells and bands as PixelM.astro. */
export const PIXEL_M: PixelArt = {
  art: [".a...a.", ".bb.bb.", ".ccccc.", ".d.d.d.", "eee.eee"],
  palette: {
    a: "#FFAF01",
    b: "#FF8204",
    c: "#FA500F",
    d: "#E51300",
    e: "#C4001D",
  },
};

/** /pixel/trophy.svg on its 40 x 40 grid. The cup hides an M. */
export const PIXEL_TROPHY: PixelArt = {
  art: [
    "........................................",
    "........................................",
    "........cccccccccccccccccccccccc........",
    "........cccccccccccccccccccccccc........",
    "........ccffffffaaaaaaaaaaaaddcc........",
    "........ccffffffaaaaaaaaaaaaddcc........",
    "..........ccffffaaaaaaaaaaddcc..........",
    "..........ccffffaaaaaaaaaaddcc..........",
    "..ccccccccbbffaaaaaaaaaaaaddbbcccccccc..",
    "..ccccccccbbffaaaaaaaaaaaaddbbcccccccc..",
    "..ccffffaabbaaaeeaaaaaaeeaddbbffaaddcc..",
    "..ccffffaabbaaaeeaaaaaaeeaddbbffaaddcc..",
    "..ccffaaaabbaaaeeeeaaeeeeaddbbaaaaddcc..",
    "..ccffaaaabbaaaeeeeaaeeeeaddbbaaaaddcc..",
    "....bbaaaabbaaaeeeeeeeeeeaddbbaaaabb....",
    "....bbaaaabbaaaeeeeeeeeeeaddbbaaaabb....",
    "....bbaaddbbaaaeeaaeeaaeeaddbbaaddbb....",
    "....bbaaddbbaaaeeaaeeaaeeaddbbaaddbb....",
    "......bbddbbaeeeeeeaaeeeeeedbbddbb......",
    "......bbddbbaeeeeeeaaeeeeeedbbddbb......",
    "........bbbbaaaaaaaaaaaaddddbbbb........",
    "........bbbbaaaaaaaaaaaaddddbbbb........",
    "............bbaaaaaaaaaaddbb............",
    "............bbaaaaaaaaaaddbb............",
    "..............bbddaaaaddbb..............",
    "..............bbddaaaaddbb..............",
    "................bbaaaabb................",
    "................bbaaaabb................",
    "................bbaaaabb................",
    "................bbaaaabb................",
    "..............ccffaaaaddbb..............",
    "..............ccffaaaaddbb..............",
    "..........ccccbbbbbbbbbbbbbbbb..........",
    "..........ccccbbbbbbbbbbbbbbbb..........",
    "........ccffaaaaaaaaaaaaaaddddbb........",
    "........ccffaaaaaaaaaaaaaaddddbb........",
    "........ccbbbbbbbbbbbbbbbbbbbbbb........",
    "........ccbbbbbbbbbbbbbbbbbbbbbb........",
    "........................................",
    "........................................",
  ],
  palette: {
    a: "#FEC63A",
    b: "#933800",
    c: "#B75002",
    d: "#FFAF01",
    e: "#FA500F",
    f: "#FBD679",
  },
};

/** The "0 -> 60" arrow, 11 x 7 cells, warming up from left to right. */
export const PIXEL_ARROW: PixelArt = {
  art: [
    ".......e...",
    "........e..",
    ".........e.",
    "aabbccddeee",
    ".........e.",
    "........e..",
    ".......e...",
  ],
  palette: {
    a: SUNSET[0],
    b: SUNSET[1],
    c: SUNSET[2],
    d: SUNSET[3],
    e: SUNSET[4],
  },
};

// Brand faces first, for machines that have them installed. An SVG drawn as
// an image can't use the page's web fonts, so most people get the system
// fonts that follow: SF Pro, Segoe UI or Roboto, and Menlo or Consolas.
const SYSTEM_SANS =
  "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, 'Noto Sans', 'Liberation Sans', sans-serif";
const SYSTEM_MONO =
  "ui-monospace, 'SF Mono', Menlo, Monaco, Consolas, 'DejaVu Sans Mono', 'Liberation Mono', 'Courier New', monospace";

export const FONT_STACKS: Readonly<Record<FontFamily, string>> = {
  display: `'ALT Mistral', Inter, ${SYSTEM_SANS}`,
  sans: `Inter, ${SYSTEM_SANS}`,
  mono: `'Space Mono', ${SYSTEM_MONO}`,
};

/** The stacks without the site's web fonts: what an SVG image renders with. */
export const SYSTEM_FONT_STACKS: Readonly<Record<FontFamily, string>> = {
  display: SYSTEM_SANS,
  sans: SYSTEM_SANS,
  mono: SYSTEM_MONO,
};

/** A rough width for when there's no canvas to measure with (tests, SSR). */
export const estimateWidth: Measure = (text, font) => {
  const advance = font.family === "mono" ? 0.6 : 0.56;
  return Array.from(text).length * font.size * (advance + (font.tracking ?? 0));
};

/**
 * Split `text` at the space that makes the longer of its two lines as short
 * as possible. Null when there is no space to split at.
 */
export function splitInTwo(
  text: string,
  font: FontSpec,
  measure: Measure = estimateWidth,
): [string, string] | null {
  let best: [string, string] | null = null;
  let bestWidth = Number.POSITIVE_INFINITY;
  for (let i = text.indexOf(" "); i !== -1; i = text.indexOf(" ", i + 1)) {
    const pair: [string, string] = [text.slice(0, i), text.slice(i + 1)];
    if (!pair[0] || !pair[1]) continue;
    const width = Math.max(measure(pair[0], font), measure(pair[1], font));
    if (width < bestWidth) {
      best = pair;
      bestWidth = width;
    }
  }
  return best;
}

/** The largest size, down to `min`, at which `text` fits in `maxWidth`. */
export function fitFontSize(
  text: string,
  font: FontSpec,
  maxWidth: number,
  min: number,
  measure: Measure = estimateWidth,
): number {
  const width = measure(text, font);
  if (width <= maxWidth || width <= 0) return font.size;
  return Math.max(min, Math.floor((font.size * maxWidth) / width));
}

const XML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => XML_ESCAPES[c] ?? c);
}

/**
 * One printable line, at most `maxLength` characters. Drops control
 * characters and lone surrogates (both break XML) and collapses spaces.
 */
export function cleanText(value: string, maxLength = 60): string {
  let out = "";
  for (const ch of value) {
    const code = ch.codePointAt(0) ?? 0;
    const control = code < 0x20 || (code >= 0x7f && code < 0xa0);
    const invalid =
      (code >= 0xd800 && code <= 0xdfff) || code === 0xfffe || code === 0xffff;
    if (control) out += " ";
    else if (!invalid) out += ch;
  }
  return Array.from(out.replace(/\s+/g, " ").trim())
    .slice(0, maxLength)
    .join("")
    .trim();
}

type Completion = string | { slug: string; completedAt?: string | null };

/** When the last lesson on the path was finished (ISO), or null if unknown. */
export function pathCompletedAt(
  completed: readonly Completion[] | null | undefined,
  slugs: readonly string[],
): string | null {
  const onPath = new Set(slugs);
  let latest: string | null = null;
  let latestTime = Number.NEGATIVE_INFINITY;
  for (const entry of completed ?? []) {
    if (typeof entry === "string" || !onPath.has(entry.slug)) continue;
    const time = entry.completedAt ? Date.parse(entry.completedAt) : Number.NaN;
    if (!Number.isNaN(time) && time > latestTime) {
      latest = entry.completedAt ?? null;
      latestTime = time;
    }
  }
  return latest;
}

/** "4 December 2026", in the learner's time zone. Unknown dates use `now`. */
export function certificateDate(
  iso: string | null,
  now: Date = new Date(),
): string {
  const date = iso ? new Date(iso) : now;
  return (Number.isNaN(date.getTime()) ? now : date).toLocaleDateString(
    "en-GB",
    { day: "numeric", month: "long", year: "numeric" },
  );
}

/**
 * The first candidate list with a known surface (surfaces the tutor saw,
 * then the ones picked at enrollment, then the path's own), as known
 * surfaces in `order`.
 */
export function pickSurfaces(
  candidates: readonly (readonly string[] | null | undefined)[],
  order: readonly string[],
): string[] {
  for (const list of candidates) {
    const picked = order.filter((s) => list?.includes(s));
    if (picked.length > 0) return picked;
  }
  return [];
}

// ---------- SVG helpers ----------

const num = (n: number) => String(Math.round(n * 100) / 100);

function rect(
  x: number,
  y: number,
  width: number,
  height: number,
  fill: string,
  extra = "",
): string {
  return `<rect x="${num(x)}" y="${num(y)}" width="${num(width)}" height="${num(height)}" fill="${fill}"${extra}/>`;
}

/** Pixel art as <rect>s: one per run of same-colour cells, merged down rows. */
export function pixelRects(
  pixels: PixelArt,
  x: number,
  y: number,
  cell: number,
): string {
  interface Run {
    col: number;
    row: number;
    len: number;
    rows: number;
    fill: string;
  }
  const runs: Run[] = [];
  let open = new Map<string, Run>();
  pixels.art.forEach((line, row) => {
    const next = new Map<string, Run>();
    for (let col = 0; col < line.length; ) {
      const ch = line[col];
      let len = 1;
      while (line[col + len] === ch) len++;
      const fill = pixels.palette[ch];
      if (fill) {
        const key = `${col}:${len}:${ch}`;
        const above = open.get(key);
        if (above) {
          above.rows++;
          next.set(key, above);
        } else {
          const run = { col, row, len, rows: 1, fill };
          runs.push(run);
          next.set(key, run);
        }
      }
      col += len;
    }
    open = next;
  });
  return `<g shape-rendering="crispEdges">${runs
    .map((r) =>
      rect(
        x + r.col * cell,
        y + r.row * cell,
        r.len * cell,
        r.rows * cell,
        r.fill,
      ),
    )
    .join("")}</g>`;
}

interface TextOptions {
  anchor?: "start" | "middle" | "end";
  /** Squeeze the line to exactly this width (very long names). */
  fitWidth?: number;
  /** Raw, already escaped markup to use instead of `value` (tspans). */
  markup?: string;
}

function text(
  x: number,
  y: number,
  value: string,
  font: FontSpec,
  fill: string,
  options: TextOptions = {},
): string {
  const attrs = [
    `x="${num(x)}"`,
    `y="${num(y)}"`,
    `font-family="${FONT_STACKS[font.family]}"`,
    `font-size="${num(font.size)}"`,
    `font-weight="${font.weight}"`,
    `fill="${fill}"`,
  ];
  if (font.tracking) {
    attrs.push(`letter-spacing="${num(font.tracking * font.size)}"`);
  }
  if (options.anchor && options.anchor !== "start") {
    attrs.push(`text-anchor="${options.anchor}"`);
  }
  if (options.fitWidth) {
    attrs.push(
      `textLength="${num(options.fitWidth)}"`,
      `lengthAdjust="spacingAndGlyphs"`,
    );
  }
  return `<text ${attrs.join(" ")}>${options.markup ?? escapeXml(value)}</text>`;
}

/**
 * A rectangle with pixel-stepped corners. `indents` is how far each row of
 * a corner steps in, outermost row first; every row is `step` px tall.
 */
export function steppedRectPath(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  indents: readonly number[],
  step: number,
): string {
  const n = indents.length;
  const at = (i: number) => indents[i] ?? 0;
  const d = [`M${x0 + at(0)} ${y0}`, `H${x1 - at(0)}`];
  for (let r = 0; r < n; r++)
    d.push(`V${y0 + (r + 1) * step}H${x1 - at(r + 1)}`);
  d.push(`V${y1 - n * step}`);
  for (let r = n - 1; r >= 0; r--) d.push(`H${x1 - at(r)}V${y1 - r * step}`);
  d.push(`H${x0 + at(0)}`);
  for (let r = 0; r < n; r++)
    d.push(`V${y1 - (r + 1) * step}H${x0 + at(r + 1)}`);
  d.push(`V${y0 + n * step}`);
  for (let r = n - 1; r >= 0; r--) d.push(`H${x0 + at(r)}V${y0 + r * step}`);
  d.push("Z");
  return d.join("");
}

function svgDocument(
  width: number,
  height: number,
  title: string,
  body: string,
): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(title)}"><title>${escapeXml(title)}</title>${body}</svg>`;
}

// ---------- Certificate ----------

interface ThemeColors {
  bg: string;
  plate: string;
  text: string;
  muted: string;
  label: string;
  /** Text-safe orange for this background. */
  accent: string;
  line: string;
  hair: number;
  hairStrong: number;
  grid: number;
}

/** Paper and ink, from the site's tokens in main.css. */
const THEMES: Record<CertificateTheme, ThemeColors> = {
  light: {
    bg: "#FBFBF8",
    plate: "#F5F4EF",
    text: "#171722",
    muted: "#58586F",
    label: "#5E5E74",
    accent: "#C93A00",
    line: "#171722",
    hair: 0.12,
    hairStrong: 0.22,
    grid: 0.06,
  },
  dark: {
    bg: "#171722",
    plate: "#242433",
    text: "#F5F4EF",
    muted: "#B8B8CC",
    label: "#9A9AB0",
    accent: "#FF9A4D",
    line: "#F5F4EF",
    hair: 0.12,
    hairStrong: 0.24,
    grid: 0.05,
  },
};

export interface CertificateData {
  /** Name on the certificate; blank uses the Vibe Pass ID. */
  name: string;
  studentId: string;
  pathLabel: string;
  lessonCount: number;
  /** Surface labels ("CLI", "VS Code"). */
  surfaces: readonly string[];
  /** Completion date, already formatted. */
  date: string;
  theme?: CertificateTheme;
  /** Where the course lives, printed small in the corner. */
  host?: string;
}

const LABEL: FontSpec = {
  family: "mono",
  size: 18,
  weight: 400,
  tracking: 0.1,
};

export function certificateSvg(
  data: CertificateData,
  measure: Measure = estimateWidth,
): string {
  const { width: W, height: H } = CERTIFICATE_SIZE;
  const t = THEMES[data.theme === "dark" ? "dark" : "light"];
  const left = 96;
  const right = W - 96;
  const id = cleanText(data.studentId, 40);
  const name = cleanText(data.name, 48) || id || "Vibe School student";
  const pathLabel = cleanText(data.pathLabel, 40);
  const lessons = `${data.lessonCount} ${data.lessonCount === 1 ? "lesson" : "lessons"}`;
  const host = cleanText(data.host ?? "", 48);
  const hairline = (y: number) =>
    rect(left, y, right - left, 1, t.line, ` fill-opacity="${t.hair}"`);
  const out: string[] = [rect(0, 0, W, H, t.bg)];

  // Sunset bar across the top.
  const band = W / SUNSET.length;
  out.push(
    `<g shape-rendering="crispEdges">${SUNSET.map((c, i) => rect(i * band, 0, band, 16, c)).join("")}</g>`,
  );

  // Header: the M, the label, and where the course lives.
  out.push(pixelRects(PIXEL_M, left, 96, 8));
  out.push(
    text(
      left + 84,
      124,
      "Vibe School · Certificate of completion".toUpperCase(),
      LABEL,
      t.label,
    ),
  );
  if (host) {
    out.push(
      text(right, 124, host, { ...LABEL, tracking: 0.04 }, t.label, {
        anchor: "end",
      }),
    );
  }
  out.push(hairline(168));

  // The trophy on a sunset podium, on a gridded plate.
  const plate = { x: 1104, y: 248, w: 400, h: 464 };
  const grid: string[] = [];
  for (let gx = plate.x + 40; gx < plate.x + plate.w; gx += 40) {
    grid.push(rect(gx, plate.y, 1, plate.h, t.line));
  }
  for (let gy = plate.y + 40; gy < plate.y + plate.h; gy += 40) {
    grid.push(rect(plate.x, gy, plate.w, 1, t.line));
  }
  out.push(
    rect(plate.x, plate.y, plate.w, plate.h, t.plate),
    `<g shape-rendering="crispEdges" fill-opacity="${t.grid}">${grid.join("")}</g>`,
    `<rect x="${plate.x + 0.5}" y="${plate.y + 0.5}" width="${plate.w - 1}" height="${plate.h - 1}" fill="none" stroke="${t.line}" stroke-opacity="${t.hair}"/>`,
  );
  const cup = 8;
  const trophyX = plate.x + (plate.w - 40 * cup) / 2;
  // Rows 2-37 are drawn: stand the base on the podium.
  const podiumY = plate.y + plate.h - 96;
  out.push(pixelRects(PIXEL_TROPHY, trophyX, podiumY - 38 * cup, cup));
  const podium = SUNSET.map((c, i) => {
    const w = 192 + 32 * (i + 1);
    return rect(plate.x + (plate.w - w) / 2, podiumY + i * 12, w, 12, c);
  });
  out.push(`<g shape-rendering="crispEdges">${podium.join("")}</g>`);
  out.push(
    text(plate.x + 24, plate.y + 40, "0 → 60", { ...LABEL, size: 16 }, t.label),
  );

  // Who, and what they did. Long names go on two balanced lines before they
  // get small; anything still too wide is squeezed to fit.
  const nameWidth = plate.x - 96 - left;
  const nameFont = (size: number): FontSpec => ({
    family: "display",
    size,
    weight: 500,
    tracking: -0.02,
  });
  let nameLines = [name];
  let nameSize = fitFontSize(name, nameFont(120), nameWidth, 56, measure);
  const split = nameSize < 80 ? splitInTwo(name, nameFont(100), measure) : null;
  if (split) {
    const twoLineSize = Math.min(
      ...split.map((line) =>
        fitFontSize(line, nameFont(100), nameWidth, 56, measure),
      ),
    );
    if (twoLineSize > nameSize) {
      nameLines = split;
      nameSize = twoLineSize;
    }
  }
  const lineGap = Math.round(nameSize * 1.02);
  // Centre the block (kicker cap height to the last line's descenders) on
  // the plate, whatever size the name ended up.
  const nameRise = 40 + Math.round(nameSize * 0.74);
  const blockHeight =
    13 + nameRise + lineGap * (nameLines.length - 1) + 92 + 60 + 8;
  const kickerY = Math.round(plate.y + plate.h / 2 - blockHeight / 2 + 13);
  const nameY = kickerY + nameRise + lineGap * (nameLines.length - 1);
  const statementY = nameY + 92;
  const pathY = statementY + 60;
  out.push(text(left, kickerY, "AWARDED TO", LABEL, t.label));
  nameLines.forEach((line, i) => {
    const font = nameFont(nameSize);
    const squeeze = measure(line, font) > nameWidth ? nameWidth : undefined;
    out.push(
      text(left, kickerY + nameRise + lineGap * i, line, font, t.text, {
        fitWidth: squeeze,
      }),
    );
  });
  out.push(
    text(
      left,
      statementY,
      "",
      { family: "sans", size: 40, weight: 500, tracking: -0.01 },
      t.text,
      {
        markup: `Went from zero to <tspan fill="${t.accent}">60</tspan> with Mistral Vibe.`,
      },
    ),
  );
  out.push(
    text(
      left,
      pathY,
      `${lessons} · ${pathLabel}`,
      { family: "sans", size: 30, weight: 400 },
      t.muted,
    ),
  );

  // Surfaces, date and pass.
  out.push(hairline(792));
  const metaLabelY = 844;
  const metaValueY = 894;
  const cols = [left, 688, plate.x];
  out.push(text(cols[0], metaLabelY, "SURFACES USED", LABEL, t.label));
  out.push(text(cols[1], metaLabelY, "COMPLETED", LABEL, t.label));
  out.push(text(cols[2], metaLabelY, "VIBE PASS", LABEL, t.label));

  const pill: FontSpec = {
    family: "mono",
    size: 16,
    weight: 400,
    tracking: 0.08,
  };
  let px = cols[0];
  let py = 866;
  const pills: string[] = [];
  for (const label of data.surfaces.map((s) =>
    cleanText(s, 20).toUpperCase(),
  )) {
    if (!label) continue;
    const w = Math.ceil(measure(label, pill)) + 28;
    if (px > cols[0] && px + w > cols[1] - 40) {
      px = cols[0];
      py += 46;
    }
    pills.push(
      `<rect x="${px + 0.5}" y="${py + 0.5}" width="${w - 1}" height="35" rx="2" fill="none" stroke="${t.line}" stroke-opacity="${t.hairStrong}"/>`,
      text(px + 14, py + 23, label, pill, t.muted),
    );
    px += w + 10;
  }
  out.push(
    pills.length
      ? pills.join("")
      : text(
          cols[0],
          metaValueY,
          "Mistral Vibe",
          { family: "sans", size: 30, weight: 400 },
          t.text,
        ),
  );
  out.push(
    text(
      cols[1],
      metaValueY,
      cleanText(data.date, 40),
      { family: "sans", size: 30, weight: 400 },
      t.text,
    ),
  );
  const passFont: FontSpec = { family: "mono", size: 26, weight: 400 };
  passFont.size = fitFontSize(id, passFont, right - cols[2], 16, measure);
  out.push(text(cols[2], metaValueY, id, passFont, t.text));

  return svgDocument(
    W,
    H,
    `Vibe School certificate of completion: ${name}, ${pathLabel}, ${lessons}`,
    out.join(""),
  );
}

// ---------- Sticker ----------

export interface StickerData {
  pathLabel: string;
}

const PAPER = "#FBFBF8";
const INK = "#171722";
const CREAM = "#F5F4EF";

export function stickerSvg(
  data: StickerData,
  measure: Measure = estimateWidth,
): string {
  const { width: W, height: H } = STICKER_SIZE;
  const mid = W / 2;
  const pathLabel = cleanText(data.pathLabel, 40).toUpperCase();
  const out: string[] = [];

  // Die-cut paper border with an ink edge, then the ink card.
  out.push(
    `<path d="${steppedRectPath(28, 28, W - 28, H - 28, [48, 16, 16], 16)}" fill="${PAPER}" stroke="${INK}" stroke-width="8" stroke-linejoin="miter" shape-rendering="crispEdges"/>`,
    `<path d="${steppedRectPath(64, 64, W - 64, H - 64, [32, 16], 16)}" fill="${INK}" shape-rendering="crispEdges"/>`,
  );

  // The M and the name of the school.
  out.push(pixelRects(PIXEL_M, mid - 28, 104, 8));
  out.push(
    text(
      mid,
      192,
      "VIBE SCHOOL",
      { family: "mono", size: 26, weight: 400, tracking: 0.16 },
      CREAM,
      {
        anchor: "middle",
      },
    ),
  );

  // The trophy standing on a sunset horizon.
  const cup = 8;
  const horizonY = 504;
  out.push(pixelRects(PIXEL_TROPHY, mid - 20 * cup, horizonY - 38 * cup, cup));
  out.push(
    `<g shape-rendering="crispEdges">${SUNSET.map((c, i) => rect(64, horizonY + i * 12, W - 128, 12, c)).join("")}</g>`,
  );

  // 0 -> 60, and the path.
  const big: FontSpec = {
    family: "display",
    size: 84,
    weight: 500,
    tracking: -0.02,
  };
  const figureY = 650;
  out.push(text(mid - 64, figureY, "0", big, CREAM, { anchor: "end" }));
  out.push(pixelRects(PIXEL_ARROW, mid - 44, figureY - 58, 8));
  out.push(text(mid + 64, figureY, "60", big, CREAM, { anchor: "start" }));
  const pathFont: FontSpec = {
    family: "mono",
    size: 22,
    weight: 400,
    tracking: 0.14,
  };
  pathFont.size = fitFontSize(pathLabel, pathFont, 560, 14, measure);
  out.push(
    text(mid, 700, pathLabel, pathFont, "#B8B8CC", { anchor: "middle" }),
  );

  return svgDocument(
    W,
    H,
    `Vibe School sticker: 0 to 60, ${cleanText(data.pathLabel, 40)}`,
    out.join(""),
  );
}
