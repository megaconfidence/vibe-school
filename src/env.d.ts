/// <reference types="astro/client" />
/// <reference types="@cloudflare/workers-types" />

declare namespace Cloudflare {
  interface Env {
    PROGRESS: KVNamespace;
    DB?: D1Database;
    NOTION_TOKEN?: string;
    NOTION_DATABASE_ID?: string;
  }
}
