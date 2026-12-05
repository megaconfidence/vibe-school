import { describe, expect, it } from "vitest";
import {
  auditAgentToml,
  extractDocUrls,
  formatFreshnessMarkdown,
  runFreshnessAudit,
} from "./freshness";

describe("extractDocUrls", () => {
  it("extracts unique docs.mistral.ai URLs without fragments or trailing punctuation", () => {
    const md = `
      See [overview](https://docs.mistral.ai/vibe/code/overview#top) and
      https://docs.mistral.ai/vibe/code/cli/configuration.
      Duplicate: https://docs.mistral.ai/vibe/code/overview
    `;
    expect(extractDocUrls(md)).toEqual([
      "https://docs.mistral.ai/vibe/code/overview",
      "https://docs.mistral.ai/vibe/code/cli/configuration",
    ]);
  });
});

describe("auditAgentToml", () => {
  it("flags deprecated Vibe 3.2+ keys in agent TOML files", () => {
    const bad = `
      display_name = "Builder"
      safety = "neutral"
      [tools.edit]
      permission = "always"
      [tools.bash]
      allowlist = ["ls"]
    `;
    const findings = auditAgentToml(".vibe/agents/builder.toml", bad);
    expect(findings).toHaveLength(3);
    expect(findings.every((f) => f.kind === "deprecated-config")).toBe(true);
  });

  it("passes clean agent TOML files", () => {
    const ok = `
      display_name = "Builder"
      agent_type = "agent"
      enabled_skills = ["new-command"]
    `;
    expect(auditAgentToml(".vibe/agents/builder.toml", ok)).toEqual([]);
  });
});

describe("runFreshnessAudit", () => {
  it("runs clean offline checks against the repository content", async () => {
    const report = await runFreshnessAudit(process.cwd(), {
      checkLinks: false,
    });
    expect(report.filesScanned).toBeGreaterThan(20);
    expect(report.findings).toEqual([]);
    const md = formatFreshnessMarkdown(report);
    expect(md).toContain(
      "All checked doc links and reference configs look fresh",
    );
  });
});
