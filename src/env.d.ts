/// <reference types="astro/client" />
/// <reference types="@cloudflare/workers-types" />

declare namespace Cloudflare {
  interface Env {
    PROGRESS: KVNamespace;
    DB?: D1Database;
    NOTION_TOKEN?: string;
    NOTION_DATABASE_ID?: string;
    // Mistral OIDC / OAuth2 account linking (#9, optional until registered)
    MISTRAL_OAUTH_ISSUER?: string;
    MISTRAL_OAUTH_CLIENT_ID?: string;
    MISTRAL_OAUTH_CLIENT_SECRET?: string;
    // Cloudflare Access admin guard (#11)
    CF_ACCESS_TEAM_DOMAIN?: string;
    CF_ACCESS_AUD?: string;
    ADMIN_ALLOWED_DOMAIN?: string;
    ADMIN_DEV_EMAIL?: string;
  }
}
