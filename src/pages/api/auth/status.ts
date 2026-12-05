// Report whether Mistral OAuth is configured and whether the current browser
// has an active linked Mistral account session (#9 Option A).

import { env } from "cloudflare:workers";
import type { APIRoute } from "astro";
import {
  AUTH_SESSION_COOKIE,
  getAuthSession,
  getOAuthConfig,
  parseCookies,
} from "../../../lib/oauth";

export const prerender = false;

export const GET: APIRoute = async ({ request }) => {
  const oauthConfigured = getOAuthConfig(env) !== null;
  const cookies = parseCookies(request.headers.get("cookie"));
  const session = await getAuthSession(
    { db: env.DB, kv: env.PROGRESS },
    cookies[AUTH_SESSION_COOKIE],
  );

  return new Response(
    JSON.stringify({
      oauthConfigured,
      linkedAccount: session
        ? {
            mistralUserId: session.mistralUserId,
            email: session.email ?? null,
            name: session.name ?? null,
            studentId: session.studentId,
          }
        : null,
    }),
    {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    },
  );
};
