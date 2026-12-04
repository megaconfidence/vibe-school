// Public learner feedback endpoint backed by Cloudflare D1 (with optional
// Notion forwarding when NOTION_TOKEN and NOTION_DATABASE_ID are set).

import { env } from "cloudflare:workers";
import type { APIRoute } from "astro";
import {
  type FeedbackRecord,
  forwardFeedbackToNotion,
  markFeedbackNotionSynced,
  saveFeedbackToD1,
  validateFeedbackInput,
} from "../../lib/feedback";
import { parseJsonObject } from "../../lib/request-body";

export const prerender = false;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function badRequest(message: string) {
  return new Response(JSON.stringify({ error: message }), {
    status: 400,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });
}

export const OPTIONS: APIRoute = async () => {
  return new Response(null, { status: 204, headers: corsHeaders });
};

export const POST: APIRoute = async ({ request }) => {
  const parsed = await parseJsonObject(request);
  if (!parsed.ok) return badRequest(parsed.error);

  const validated = validateFeedbackInput(parsed.body);
  if (!validated.ok) return badRequest(validated.error);

  const createdAt = new Date().toISOString();
  if (validated.spam) {
    return new Response(JSON.stringify({ id: "accepted", createdAt }), {
      status: 201,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }

  const record: FeedbackRecord = {
    id: crypto.randomUUID(),
    ...validated.data,
    userAgent: request.headers.get("user-agent")?.slice(0, 240) || undefined,
    notionSynced: false,
    createdAt,
  };

  if (env.DB) {
    await saveFeedbackToD1(env.DB, record);
    const synced = await forwardFeedbackToNotion(record, {
      token: env.NOTION_TOKEN,
      databaseId: env.NOTION_DATABASE_ID,
    });
    if (synced) {
      await markFeedbackNotionSynced(env.DB, record.id);
    }
  } else {
    // Graceful fallback when D1 isn't bound in an ephemeral local environment.
    await env.PROGRESS.put(`feedback:${record.id}`, JSON.stringify(record));
    await forwardFeedbackToNotion(record, {
      token: env.NOTION_TOKEN,
      databaseId: env.NOTION_DATABASE_ID,
    });
  }

  return new Response(
    JSON.stringify({ id: record.id, createdAt: record.createdAt }),
    {
      status: 201,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    },
  );
};
