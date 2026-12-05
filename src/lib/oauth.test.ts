import { describe, expect, it, vi } from "vitest";
import {
  buildAuthorizeUrl,
  exchangeCodeForUser,
  getOAuthConfig,
  parseCookies,
  pkceChallenge,
  serializeCookie,
} from "./oauth";

describe("oauth helpers", () => {
  it("returns null when client credentials are not configured", () => {
    expect(getOAuthConfig({})).toBeNull();
    expect(getOAuthConfig({ MISTRAL_OAUTH_CLIENT_ID: "id" })).toBeNull();
  });

  it("builds PKCE authorize URLs with default Mistral issuer", async () => {
    const cfg = getOAuthConfig({
      MISTRAL_OAUTH_CLIENT_ID: "cid",
      MISTRAL_OAUTH_CLIENT_SECRET: "csec",
    });
    expect(cfg).not.toBeNull();
    if (!cfg) throw new Error("expected oauth config");
    const challenge = await pkceChallenge("test-verifier");
    expect(challenge.length).toBeGreaterThan(20);
    const url = new URL(
      buildAuthorizeUrl(cfg, {
        redirectUri: "https://vibe.school/api/auth/callback",
        state: "st1",
        codeChallenge: challenge,
      }),
    );
    expect(url.origin).toBe("https://auth.mistral.ai");
    expect(url.searchParams.get("client_id")).toBe("cid");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
  });

  it("parses and serializes cookies", () => {
    const cookie = serializeCookie("vibe_school_session", "tok-123", {
      maxAge: 60,
      secure: true,
    });
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(parseCookies("a=1; vibe_school_session=tok-123")).toEqual({
      a: "1",
      vibe_school_session: "tok-123",
    });
  });

  it("exchanges code for userinfo", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: "at-1" }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            sub: "user-42",
            email: "dev@mistral.ai",
            name: "Dev",
          }),
          { status: 200 },
        ),
      );
    const res = await exchangeCodeForUser(
      {
        issuer: "https://auth.mistral.ai",
        clientId: "cid",
        clientSecret: "sec",
      },
      {
        code: "code-1",
        redirectUri: "https://vibe.school/api/auth/callback",
        codeVerifier: "ver",
      },
      fetchMock as unknown as typeof fetch,
    );
    expect(res).toEqual({
      ok: true,
      user: { sub: "user-42", email: "dev@mistral.ai", name: "Dev" },
    });
  });
});
