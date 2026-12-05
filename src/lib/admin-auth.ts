// Cloudflare Access authentication guard for /admin and /api/admin/* (#11).
// Allows verified @mistral.ai emails authenticated by Cloudflare Access
// (plus optional explicit ADMIN_DEV_EMAIL for local development only).

export interface AdminIdentity {
  email: string;
  source: "cloudflare-access" | "dev-override";
}

export type AdminAuthResult =
  | { ok: true; admin: AdminIdentity }
  | { ok: false; status: 401 | 403; error: string };

function decodeBase64UrlJson<T>(segment: string): T | null {
  try {
    const padded = segment
      .replace(/-/g, "+")
      .replace(/_/g, "/")
      .padEnd(Math.ceil(segment.length / 4) * 4, "=");
    return JSON.parse(atob(padded)) as T;
  } catch {
    return null;
  }
}

function emailMatchesDomain(email: string, allowedDomain: string): boolean {
  const normalized = email.trim().toLowerCase();
  const domain = allowedDomain.trim().toLowerCase().replace(/^@/, "");
  const at = normalized.lastIndexOf("@");
  if (at <= 0) return false;
  return normalized.slice(at + 1) === domain;
}

/**
 * Verify that the incoming request is authenticated by Cloudflare Access
 * for an @mistral.ai account. When CF_ACCESS_AUD is configured, also checks
 * the JWT assertion's audience and expiration claims.
 */
export function verifyMistralAdmin(
  request: Request,
  env: {
    CF_ACCESS_AUD?: string;
    ADMIN_ALLOWED_DOMAIN?: string;
    ADMIN_DEV_EMAIL?: string;
  } = {},
): AdminAuthResult {
  const allowedDomain = env.ADMIN_ALLOWED_DOMAIN?.trim() || "mistral.ai";

  const cfEmail = request.headers
    .get("cf-access-authenticated-user-email")
    ?.trim();
  const cfJwt = request.headers.get("cf-access-jwt-assertion")?.trim();

  if (cfEmail) {
    if (env.CF_ACCESS_AUD?.trim()) {
      if (!cfJwt) {
        return {
          ok: false,
          status: 401,
          error: "Missing Cloudflare Access JWT assertion",
        };
      }
      const parts = cfJwt.split(".");
      const payload =
        parts.length === 3
          ? decodeBase64UrlJson<{
              aud?: string | string[];
              email?: string;
              exp?: number;
            }>(parts[1])
          : null;
      if (!payload) {
        return {
          ok: false,
          status: 401,
          error: "Malformed Cloudflare Access JWT",
        };
      }
      const audList = Array.isArray(payload.aud)
        ? payload.aud
        : payload.aud
          ? [payload.aud]
          : [];
      if (!audList.includes(env.CF_ACCESS_AUD.trim())) {
        return {
          ok: false,
          status: 403,
          error: "Cloudflare Access audience mismatch",
        };
      }
      if (payload.exp && payload.exp * 1000 <= Date.now()) {
        return {
          ok: false,
          status: 401,
          error: "Cloudflare Access session expired",
        };
      }
      if (
        payload.email &&
        payload.email.toLowerCase() !== cfEmail.toLowerCase()
      ) {
        return {
          ok: false,
          status: 403,
          error: "Cloudflare Access identity mismatch",
        };
      }
    }

    if (!emailMatchesDomain(cfEmail, allowedDomain)) {
      return {
        ok: false,
        status: 403,
        error: `Admin access is restricted to @${allowedDomain} accounts`,
      };
    }

    return {
      ok: true,
      admin: { email: cfEmail.toLowerCase(), source: "cloudflare-access" },
    };
  }

  // Explicit local-dev override only (never set in production).
  const devEmail = env.ADMIN_DEV_EMAIL?.trim();
  if (devEmail && emailMatchesDomain(devEmail, allowedDomain)) {
    return {
      ok: true,
      admin: { email: devEmail.toLowerCase(), source: "dev-override" },
    };
  }

  return {
    ok: false,
    status: 401,
    error:
      "Sign in with a @mistral.ai account through Cloudflare Access to view the admin dashboard",
  };
}
