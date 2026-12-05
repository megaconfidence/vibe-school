// Cloudflare Access @mistral.ai protected admin stats endpoint (#11).

import { getCollection } from "astro:content";
import { env } from "cloudflare:workers";
import type { APIRoute } from "astro";
import { verifyMistralAdmin } from "../../../lib/admin-auth";
import { getAdminStats } from "../../../lib/analytics";

export const prerender = false;

export const GET: APIRoute = async ({ request }) => {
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

  const lessons = (await getCollection("lessons")).map((l) => ({
    slug: l.data.slug,
    title: l.data.title,
    order: l.data.order,
    track: l.data.track,
  }));

  const stats = await getAdminStats(env.DB, lessons);
  return new Response(JSON.stringify({ admin: auth.admin, stats }), {
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
};
