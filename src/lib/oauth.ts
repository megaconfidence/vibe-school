// Plug-and-play Mistral OIDC / OAuth2 account linking (#9 Option A).
// Lights up automatically once MISTRAL_OAUTH_CLIENT_ID and
// MISTRAL_OAUTH_CLIENT_SECRET are configured as Worker secrets.

export const AUTH_SESSION_COOKIE = "vibe_school_session";
export const OAUTH_STATE_COOKIE = "vibe_school_oauth";
const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;

export interface OAuthConfig {
  issuer: string;
  clientId: string;
  clientSecret: string;
}

export interface AuthSession {
  token: string;
  mistralUserId: string;
  email?: string;
  name?: string;
  studentId: string;
  expiresAt: string;
  createdAt: string;
}

export interface OAuthStatePayload {
  state: string;
  verifier: string;
  studentId?: string;
  returnTo: string;
}

export function getOAuthConfig(env: {
  MISTRAL_OAUTH_ISSUER?: string;
  MISTRAL_OAUTH_CLIENT_ID?: string;
  MISTRAL_OAUTH_CLIENT_SECRET?: string;
}): OAuthConfig | null {
  const clientId = env.MISTRAL_OAUTH_CLIENT_ID?.trim();
  const clientSecret = env.MISTRAL_OAUTH_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  const issuer = (
    env.MISTRAL_OAUTH_ISSUER?.trim() || "https://auth.mistral.ai"
  ).replace(/\/$/, "");
  return { issuer, clientId, clientSecret };
}

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export function randomToken(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return base64Url(bytes);
}

export async function pkceChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(verifier),
  );
  return base64Url(new Uint8Array(digest));
}

export function parseCookies(header: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

export function serializeCookie(
  name: string,
  value: string,
  options: { maxAge?: number; secure?: boolean; path?: string } = {},
): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    `Path=${options.path ?? "/"}`,
    "HttpOnly",
    "SameSite=Lax",
  ];
  if (options.maxAge !== undefined) parts.push(`Max-Age=${options.maxAge}`);
  if (options.secure) parts.push("Secure");
  return parts.join("; ");
}

export function buildAuthorizeUrl(
  config: OAuthConfig,
  params: { redirectUri: string; state: string; codeChallenge: string },
): string {
  const url = new URL(`${config.issuer}/oauth2/auth`);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", params.state);
  url.searchParams.set("code_challenge", params.codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  return url.toString();
}

export async function exchangeCodeForUser(
  config: OAuthConfig,
  params: { code: string; redirectUri: string; codeVerifier: string },
  fetchImpl: typeof fetch = fetch,
): Promise<
  | { ok: true; user: { sub: string; email?: string; name?: string } }
  | { ok: false; error: string }
> {
  const tokenRes = await fetchImpl(`${config.issuer}/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code: params.code,
      redirect_uri: params.redirectUri,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      code_verifier: params.codeVerifier,
    }),
  });
  if (!tokenRes.ok) {
    return {
      ok: false,
      error: `OAuth token exchange failed (${tokenRes.status})`,
    };
  }
  const tokenJson = (await tokenRes.json()) as { access_token?: string };
  if (!tokenJson.access_token) {
    return { ok: false, error: "Missing access_token in OAuth response" };
  }

  const userRes = await fetchImpl(`${config.issuer}/userinfo`, {
    headers: { Authorization: `Bearer ${tokenJson.access_token}` },
  });
  if (!userRes.ok) {
    return { ok: false, error: `Userinfo lookup failed (${userRes.status})` };
  }
  const info = (await userRes.json()) as {
    sub?: string;
    email?: string;
    name?: string;
  };
  if (!info.sub) {
    return { ok: false, error: "Missing subject (sub) in userinfo response" };
  }
  return {
    ok: true,
    user: { sub: info.sub, email: info.email, name: info.name },
  };
}

const CREATE_AUTH_SESSIONS_SQL = `
  CREATE TABLE IF NOT EXISTS auth_sessions (
    token TEXT PRIMARY KEY,
    mistral_user_id TEXT NOT NULL,
    mistral_email TEXT,
    mistral_name TEXT,
    student_id TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  )
`;

export async function createAuthSession(
  stores: { db?: D1Database; kv: KVNamespace },
  input: {
    mistralUserId: string;
    email?: string;
    name?: string;
    studentId: string;
  },
): Promise<AuthSession> {
  const token = randomToken(32);
  const now = Date.now();
  const session: AuthSession = {
    token,
    mistralUserId: input.mistralUserId,
    ...(input.email ? { email: input.email } : {}),
    ...(input.name ? { name: input.name } : {}),
    studentId: input.studentId,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + SESSION_TTL_SECONDS * 1000).toISOString(),
  };

  if (stores.db) {
    await stores.db.prepare(CREATE_AUTH_SESSIONS_SQL).run();
    await stores.db
      .prepare(
        `INSERT INTO auth_sessions
          (token, mistral_user_id, mistral_email, mistral_name, student_id, expires_at, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`,
      )
      .bind(
        session.token,
        session.mistralUserId,
        session.email ?? null,
        session.name ?? null,
        session.studentId,
        session.expiresAt,
        session.createdAt,
      )
      .run();
  } else {
    await stores.kv.put(`authsession:${token}`, JSON.stringify(session), {
      expirationTtl: SESSION_TTL_SECONDS,
    });
  }
  return session;
}

export async function getAuthSession(
  stores: { db?: D1Database; kv: KVNamespace },
  token: string | undefined,
): Promise<AuthSession | null> {
  if (!token) return null;
  const nowIso = new Date().toISOString();

  if (stores.db) {
    await stores.db.prepare(CREATE_AUTH_SESSIONS_SQL).run();
    const row = await stores.db
      .prepare(
        `SELECT token, mistral_user_id, mistral_email, mistral_name, student_id, expires_at, created_at
         FROM auth_sessions WHERE token = ?1`,
      )
      .bind(token)
      .first<{
        token: string;
        mistral_user_id: string;
        mistral_email: string | null;
        mistral_name: string | null;
        student_id: string;
        expires_at: string;
        created_at: string;
      }>();
    if (!row || row.expires_at <= nowIso) return null;
    return {
      token: row.token,
      mistralUserId: row.mistral_user_id,
      ...(row.mistral_email ? { email: row.mistral_email } : {}),
      ...(row.mistral_name ? { name: row.mistral_name } : {}),
      studentId: row.student_id,
      expiresAt: row.expires_at,
      createdAt: row.created_at,
    };
  }

  const session = await stores.kv.get<AuthSession>(
    `authsession:${token}`,
    "json",
  );
  if (!session || session.expiresAt <= nowIso) return null;
  return session;
}

export async function deleteAuthSession(
  stores: { db?: D1Database; kv: KVNamespace },
  token: string | undefined,
): Promise<void> {
  if (!token) return;
  if (stores.db) {
    await stores.db.prepare(CREATE_AUTH_SESSIONS_SQL).run();
    await stores.db
      .prepare("DELETE FROM auth_sessions WHERE token = ?1")
      .bind(token)
      .run();
  } else {
    await stores.kv.delete(`authsession:${token}`);
  }
}

export async function findStudentByMistralUser(
  stores: { db?: D1Database; kv: KVNamespace },
  mistralUserId: string,
): Promise<string | null> {
  if (stores.db) {
    const row = await stores.db
      .prepare(
        "SELECT student_id FROM learners WHERE mistral_user_id = ?1 ORDER BY updated_at DESC LIMIT 1",
      )
      .bind(mistralUserId)
      .first<{ student_id: string }>()
      .catch(() => null);
    if (row?.student_id) return row.student_id;
  }
  return await stores.kv.get(`mistraluser:${mistralUserId}`);
}

export async function bindMistralUserToStudent(
  kv: KVNamespace,
  mistralUserId: string,
  studentId: string,
): Promise<void> {
  await kv.put(`mistraluser:${mistralUserId}`, studentId);
}
