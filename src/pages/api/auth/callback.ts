// Mistral OIDC / OAuth2 callback: binds Mistral account to Vibe Pass and
// merges anonymous browser progress non-destructively (#9 Option A).

import { getCollection } from "astro:content";
import { env } from "cloudflare:workers";
import type { APIRoute } from "astro";
import { syncLearnerToD1 } from "../../../lib/analytics";
import {
  AUTH_SESSION_COOKIE,
  bindMistralUserToStudent,
  createAuthSession,
  exchangeCodeForUser,
  findStudentByMistralUser,
  getOAuthConfig,
  OAUTH_STATE_COOKIE,
  type OAuthStatePayload,
  parseCookies,
  serializeCookie,
} from "../../../lib/oauth";
import {
  attachLinkedAccount,
  createStudent,
  getProgress,
  mergeStudentProgress,
} from "../../../lib/progress";
import { generateStudentId, isValidStudentId } from "../../../lib/student-id";

export const prerender = false;

export const GET: APIRoute = async ({ request }) => {
  const config = getOAuthConfig(env);
  if (!config) {
    return new Response(
      JSON.stringify({ error: "Mistral OAuth is not configured" }),
      { status: 501, headers: { "Content-Type": "application/json" } },
    );
  }

  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookies = parseCookies(request.headers.get("cookie"));

  let saved: OAuthStatePayload | null = null;
  try {
    saved = cookies[OAUTH_STATE_COOKIE]
      ? (JSON.parse(cookies[OAUTH_STATE_COOKIE]) as OAuthStatePayload)
      : null;
  } catch {
    saved = null;
  }

  if (!code || !state || !saved || saved.state !== state) {
    return new Response(JSON.stringify({ error: "Invalid OAuth state" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const exchanged = await exchangeCodeForUser(config, {
    code,
    redirectUri: `${url.origin}/api/auth/callback`,
    codeVerifier: saved.verifier,
  });
  if (!exchanged.ok) {
    return new Response(JSON.stringify({ error: exchanged.error }), {
      status: 502,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { sub, email, name } = exchanged.user;
  const existingLinkedId = await findStudentByMistralUser(
    { db: env.DB, kv: env.PROGRESS },
    sub,
  );

  let finalStudentId: string;
  if (existingLinkedId && (await getProgress(env.PROGRESS, existingLinkedId))) {
    finalStudentId = existingLinkedId;
    if (
      saved.studentId &&
      isValidStudentId(saved.studentId) &&
      saved.studentId !== finalStudentId
    ) {
      await mergeStudentProgress(env.PROGRESS, finalStudentId, saved.studentId);
    }
  } else if (
    saved.studentId &&
    isValidStudentId(saved.studentId) &&
    (await getProgress(env.PROGRESS, saved.studentId))
  ) {
    finalStudentId = saved.studentId;
  } else {
    finalStudentId = await generateStudentId(env.PROGRESS);
    await createStudent(env.PROGRESS, finalStudentId);
  }

  const updated = await attachLinkedAccount(env.PROGRESS, finalStudentId, {
    mistralUserId: sub,
    ...(email ? { email } : {}),
    ...(name ? { name } : {}),
    linkedAt: new Date().toISOString(),
  });
  await bindMistralUserToStudent(env.PROGRESS, sub, finalStudentId);

  if (updated && env.DB) {
    const lessons = await getCollection("lessons");
    const slugs = lessons
      .sort((a, b) => a.data.order - b.data.order)
      .map((l) => l.data.slug);
    await syncLearnerToD1(env.DB, finalStudentId, updated, slugs);
  }

  const session = await createAuthSession(
    { db: env.DB, kv: env.PROGRESS },
    { mistralUserId: sub, email, name, studentId: finalStudentId },
  );

  const dest = new URL(saved.returnTo || "/", url.origin);
  dest.searchParams.set("sid", finalStudentId);
  dest.searchParams.set("linked", "1");

  const secure = url.protocol === "https:";
  const headers = new Headers({ Location: dest.pathname + dest.search });
  headers.append(
    "Set-Cookie",
    serializeCookie(AUTH_SESSION_COOKIE, session.token, {
      maxAge: 30 * 24 * 60 * 60,
      secure,
    }),
  );
  headers.append(
    "Set-Cookie",
    serializeCookie(OAUTH_STATE_COOKIE, "", { maxAge: 0, secure }),
  );

  return new Response(null, { status: 302, headers });
};
