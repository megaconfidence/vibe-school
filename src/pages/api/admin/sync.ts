// Cloudflare Access @mistral.ai protected KV -> D1 backfill endpoint (#11).

import { getCollection } from "astro:content";
import { env } from "cloudflare:workers";
import type { APIRoute } from "astro";
import { verifyMistralAdmin } from "../../../lib/admin-auth";
import { backfillLearnersFromKV } from "../../../lib/analytics";

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const auth = verifyMistralAdmin(request, env);
  if (!auth.ok) {
    return new Response(JSON.stringify({ error: auth.error }), {
      status: auth.status,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (!env.DB) {
    return new Response(
      JSON.stringify({
        error:
          "D1 database binding (DB) is not configured in this environment.",
      }),
      { status: 503, headers: { "Content-Type": "application/json" } },
    );
  }

  const lessons = await getCollection("lessons");
  const slugs = lessons
    .sort((a, b) => a.data.order - b.data.order)
    .map((l) => l.data.slug);

  const result = await backfillLearnersFromKV(env.PROGRESS, env.DB, slugs);
  return new Response(JSON.stringify({ ok: true, ...result }), {
    headers: { "Content-Type": "application/json" },
  });
};
