// Fortnightly content freshness auditor (#3).
// Scans lessons, exercises, pages, and reference configs for broken doc links,
// deprecated Vibe config keys, and version drift against mistral-vibe releases.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

export interface FreshnessFinding {
  severity: "error" | "warn";
  kind: "broken-link" | "deprecated-config" | "version-drift";
  file: string;
  detail: string;
}

export interface FreshnessReport {
  generatedAt: string;
  filesScanned: number;
  urlsChecked: number;
  latestVibeVersion: string | null;
  findings: FreshnessFinding[];
}

const URL_RE = /https:\/\/docs\.mistral\.ai\/[^\s)"'`<>]+/g;

/** Extract unique docs.mistral.ai URLs from markdown/MDX text. */
export function extractDocUrls(content: string): string[] {
  const urls = new Set<string>();
  for (const match of content.matchAll(URL_RE)) {
    const cleaned = match[0].replace(/[.,;:!?]+$/, "").split("#")[0];
    if (cleaned) urls.add(cleaned);
  }
  return [...urls];
}

/** Check an agent TOML file for keys deprecated in Vibe 3.2+. */
export function auditAgentToml(
  filePath: string,
  content: string,
): FreshnessFinding[] {
  const findings: FreshnessFinding[] = [];
  const rules: Array<{ re: RegExp; msg: string }> = [
    {
      re: /^\s*safety\s*=/m,
      msg: 'Deprecated "safety" key in agent TOML (ignored in Vibe 3.2+)',
    },
    {
      re: /^\s*allowlist\s*=/m,
      msg: 'Deprecated "allowlist" key in agent TOML (move to config.toml)',
    },
    {
      re: /^\s*permission\s*=\s*"always"/m,
      msg: 'Deprecated permission = "always" in agent TOML (approval policies own auto-run)',
    },
    {
      re: /^\s*tool_paths\s*=/m,
      msg: 'Retired "tool_paths" setting (custom Python tools are no longer supported)',
    },
  ];
  for (const rule of rules) {
    if (rule.re.test(content)) {
      findings.push({
        severity: "error",
        kind: "deprecated-config",
        file: filePath,
        detail: rule.msg,
      });
    }
  }
  return findings;
}

/** Walk a directory recursively, returning file paths matching predicate. */
export function walkFiles(
  dir: string,
  predicate: (fullPath: string) => boolean,
): string[] {
  const out: string[] = [];
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return out;
  }
  for (const entry of entries) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...walkFiles(full, predicate));
    } else if (predicate(full)) {
      out.push(full);
    }
  }
  return out;
}

/** Format a FreshnessReport as GitHub-flavored markdown for issues/PRs. */
export function formatFreshnessMarkdown(report: FreshnessReport): string {
  const lines: string[] = [
    "# Vibe School fortnightly freshness audit",
    "",
    `- **Generated:** ${report.generatedAt}`,
    `- **Files scanned:** ${report.filesScanned}`,
    `- **Doc URLs checked:** ${report.urlsChecked}`,
    `- **Latest \`mistral-vibe\` release:** ${report.latestVibeVersion ?? "unavailable"}`,
    `- **Findings:** ${report.findings.length}`,
    "",
  ];

  if (report.findings.length === 0) {
    lines.push("All checked doc links and reference configs look fresh.");
    return lines.join("\n");
  }

  lines.push("## Findings", "");
  lines.push("| Severity | Kind | File | Detail |");
  lines.push("|---|---|---|---|");
  for (const f of report.findings) {
    const safeDetail = f.detail.replace(/\|/g, "\\|");
    lines.push(
      `| ${f.severity.toUpperCase()} | \`${f.kind}\` | \`${f.file}\` | ${safeDetail} |`,
    );
  }
  return lines.join("\n");
}

async function checkUrl(
  url: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: boolean; status: number }> {
  try {
    let res = await fetchImpl(url, {
      method: "HEAD",
      redirect: "follow",
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 405 || res.status === 403) {
      res = await fetchImpl(url, {
        method: "GET",
        redirect: "follow",
        signal: AbortSignal.timeout(10_000),
      });
    }
    return { ok: res.ok, status: res.status };
  } catch {
    return { ok: false, status: 0 };
  }
}

async function fetchLatestVibeVersion(
  fetchImpl: typeof fetch = fetch,
): Promise<string | null> {
  try {
    const res = await fetchImpl(
      "https://api.github.com/repos/mistralai/mistral-vibe/releases/latest",
      {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "vibe-school-freshness-audit",
        },
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { tag_name?: string };
    return json.tag_name ?? null;
  } catch {
    return null;
  }
}

/** Run the full freshness audit against a repository root. */
export async function runFreshnessAudit(
  rootDir: string,
  options: { checkLinks?: boolean; fetchImpl?: typeof fetch } = {},
): Promise<FreshnessReport> {
  const checkLinks = options.checkLinks ?? true;
  const fetchImpl = options.fetchImpl ?? fetch;
  const findings: FreshnessFinding[] = [];

  const mdFiles = [
    ...walkFiles(join(rootDir, "src/content"), (p) => /\.mdx?$/.test(p)),
    ...walkFiles(join(rootDir, "src/examples"), (p) => /\.mdx?$/.test(p)),
  ];
  const agentTomlFiles = walkFiles(join(rootDir, "src/examples"), (p) =>
    /\.vibe\/agents\/[^/]+\.toml$/.test(p.replace(/\\/g, "/")),
  );

  const urlToFiles = new Map<string, string[]>();
  for (const file of mdFiles) {
    const rel = relative(rootDir, file).replace(/\\/g, "/");
    const content = readFileSync(file, "utf-8");
    for (const url of extractDocUrls(content)) {
      const list = urlToFiles.get(url) ?? [];
      list.push(rel);
      urlToFiles.set(url, list);
    }
  }

  for (const file of agentTomlFiles) {
    const rel = relative(rootDir, file).replace(/\\/g, "/");
    const content = readFileSync(file, "utf-8");
    findings.push(...auditAgentToml(rel, content));
  }

  const urls = [...urlToFiles.keys()];
  if (checkLinks) {
    const concurrency = 6;
    let idx = 0;
    const workers = Array.from(
      { length: Math.min(concurrency, urls.length) },
      async () => {
        while (idx < urls.length) {
          const url = urls[idx++];
          const res = await checkUrl(url, fetchImpl);
          if (!res.ok) {
            const files = urlToFiles.get(url) ?? [];
            findings.push({
              severity: res.status === 404 ? "error" : "warn",
              kind: "broken-link",
              file: files.join(", "),
              detail: `${url} returned HTTP ${res.status || "network error"}`,
            });
          }
        }
      },
    );
    await Promise.all(workers);
  }

  const latestVibeVersion = checkLinks
    ? await fetchLatestVibeVersion(fetchImpl)
    : null;

  return {
    generatedAt: new Date().toISOString(),
    filesScanned: mdFiles.length + agentTomlFiles.length,
    urlsChecked: checkLinks ? urls.length : 0,
    latestVibeVersion,
    findings,
  };
}
