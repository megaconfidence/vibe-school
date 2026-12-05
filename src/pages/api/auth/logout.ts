// Clear the Mistral OAuth browser session cookie (leaves course progress intact).

import { env } from "cloudflare:workers";
import type { APIRoute } from "astro";
import {
  AUTH_SESSION_COOKIE,
  deleteAuthSession,
  parseCookies,
  serializeCookie,
} from "../../../lib/oauth";

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const url = new URL(request.url);
  const cookies = parseCookies(request.headers.get("cookie"));
  await deleteAuthSession(
    { db: env.DB, kv: env.PROGRESS },
    cookies[AUTH_SESSION_COOKIE],
  );

  return new Response(JSON.stringify({ ok: true }), {
    headers: {
      "Content-Type": "application/json",
      "Set-Cookie": serializeCookie(AUTH_SESSION_COOKIE, "", {
        maxAge: 0,
        secure: url.protocol === "https:",
      }),
    },
  });
};
