import { describe, expect, it } from "vitest";
import {
  claimLinkCode,
  createLinkCode,
  generateLinkCode,
  LINK_CODE_TTL_MS,
  normalizeLinkCode,
} from "./linking";

function createFakeKv(): KVNamespace {
  const map = new Map<string, string>();
  return {
    get: async (key: string, type?: string) => {
      const val = map.get(key) ?? null;
      if (val === null) return null;
      return type === "json" ? JSON.parse(val) : val;
    },
    put: async (key: string, value: string) => {
      map.set(key, value);
    },
  } as unknown as KVNamespace;
}

describe("link codes", () => {
  it("generates and normalizes 6-character codes", () => {
    const code = generateLinkCode();
    expect(code).toMatch(/^[A-Z2-9]{3}-[A-Z2-9]{3}$/);
    expect(normalizeLinkCode(code.toLowerCase().replace("-", " "))).toBe(code);
    expect(normalizeLinkCode("0O1IL")).toBeNull();
    expect(normalizeLinkCode("short")).toBeNull();
  });

  it("creates, claims once, and rejects reuse or expiry via KV fallback", async () => {
    const kv = createFakeKv();
    const t0 = Date.parse("2026-12-04T20:00:00.000Z");
    const created = await createLinkCode(
      { kv },
      "steady-mistral-4821",
      "cli",
      t0,
    );

    const first = await claimLinkCode({ kv }, created.code, t0 + 1000);
    expect(first.ok).toBe(true);
    if (first.ok) {
      expect(first.record.studentId).toBe("steady-mistral-4821");
      expect(first.record.surface).toBe("cli");
    }

    const second = await claimLinkCode({ kv }, created.code, t0 + 2000);
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.status).toBe(410);

    const exp = await createLinkCode(
      { kv },
      "steady-mistral-4821",
      "vscode",
      t0,
    );
    const expired = await claimLinkCode(
      { kv },
      exp.code,
      t0 + LINK_CODE_TTL_MS + 1,
    );
    expect(expired.ok).toBe(false);
    if (!expired.ok) expect(expired.status).toBe(410);
  });
});
