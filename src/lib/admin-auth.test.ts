import { describe, expect, it } from "vitest";
import { verifyMistralAdmin } from "./admin-auth";

function makeJwt(payload: Record<string, unknown>): string {
  const b64 = (obj: Record<string, unknown>) =>
    btoa(JSON.stringify(obj))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  return `${b64({ alg: "RS256" })}.${b64(payload)}.sig`;
}

describe("verifyMistralAdmin", () => {
  it("allows verified @mistral.ai Cloudflare Access emails", () => {
    const req = new Request("https://vibe-school.example/admin", {
      headers: {
        "cf-access-authenticated-user-email": "alice@mistral.ai",
      },
    });
    expect(verifyMistralAdmin(req)).toEqual({
      ok: true,
      admin: { email: "alice@mistral.ai", source: "cloudflare-access" },
    });
  });

  it("rejects non-mistral.ai emails", () => {
    const req = new Request("https://vibe-school.example/admin", {
      headers: {
        "cf-access-authenticated-user-email": "bob@gmail.com",
      },
    });
    const res = verifyMistralAdmin(req);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.status).toBe(403);
  });

  it("checks JWT aud and exp when CF_ACCESS_AUD is configured", () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    const validReq = new Request("https://vibe-school.example/admin", {
      headers: {
        "cf-access-authenticated-user-email": "alice@mistral.ai",
        "cf-access-jwt-assertion": makeJwt({
          aud: ["aud-123"],
          email: "alice@mistral.ai",
          exp: futureExp,
        }),
      },
    });
    expect(verifyMistralAdmin(validReq, { CF_ACCESS_AUD: "aud-123" }).ok).toBe(
      true,
    );

    const wrongAud = new Request("https://vibe-school.example/admin", {
      headers: {
        "cf-access-authenticated-user-email": "alice@mistral.ai",
        "cf-access-jwt-assertion": makeJwt({
          aud: ["wrong"],
          email: "alice@mistral.ai",
          exp: futureExp,
        }),
      },
    });
    expect(verifyMistralAdmin(wrongAud, { CF_ACCESS_AUD: "aud-123" }).ok).toBe(
      false,
    );
  });

  it("rejects unauthenticated requests unless ADMIN_DEV_EMAIL is explicitly set", () => {
    const req = new Request("https://vibe-school.example/admin");
    expect(verifyMistralAdmin(req).ok).toBe(false);
    expect(
      verifyMistralAdmin(req, { ADMIN_DEV_EMAIL: "dev@mistral.ai" }),
    ).toEqual({
      ok: true,
      admin: { email: "dev@mistral.ai", source: "dev-override" },
    });
  });
});
