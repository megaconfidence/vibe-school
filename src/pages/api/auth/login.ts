// Initiate Mistral OIDC / OAuth2 PKCE login to link a learner's Vibe Pass (#9).

import { env } from "cloudflare:workers";
import type { APIRoute } from "astro";
import {
  buildAuthorizeUrl,
  getOAuthConfig,
  OAUTH_STATE_COOKIE,
  type OAuthStatePayload,
  pkceChallenge,
  randomToken,
  serializeCookie,
} from "../../../lib/oauth";
import { isValidStudentId } from "../../../lib/student-id";

export const prerender = false;

export const GET: APIRoute = async ({ request }) => {
  const config = getOAuthConfig(env);
  if (!config) {
    return new Response(
      JSON.stringify({
        error:
          "Mistral OAuth is not configured yet. Set MISTRAL_OAUTH_CLIENT_ID and MISTRAL_OAUTH_CLIENT_SECRET Worker secrets to enable account linking.",
      }),
      {
        status: 501,
        headers: { "Content-Type": "application/json" },
      },
    );
  }

  const url = new URL(request.url);
  const rawStudentId = url.searchParams.get("studentId");
  const studentId =
    rawStudentId && isValidStudentId(rawStudentId) ? rawStudentId : undefined;
  const rawReturn = url.searchParams.get("returnTo") || "/";
  const returnTo =
    rawReturn.startsWith("/") && !rawReturn.startsWith("//") ? rawReturn : "/";

  const state = randomToken(16);
  const verifier = randomToken(32);
  const codeChallenge = await pkceChallenge(verifier);
  const redirectUri = `${url.origin}/api/auth/callback`;

  const payload: OAuthStatePayload = { state, verifier, studentId, returnTo };
  const authUrl = buildAuthorizeUrl(config, {
    redirectUri,
    state,
    codeChallenge,
  });

  return new Response(null, {
    status: 302,
    headers: {
      Location: authUrl,
      "Set-Cookie": serializeCookie(
        OAUTH_STATE_COOKIE,
        JSON.stringify(payload),
        {
          maxAge: 600,
          secure: url.protocol === "https:",
        },
      ),
    },
  });
};
