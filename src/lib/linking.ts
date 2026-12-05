// Short-lived pairing codes for linking Vibe Pass progress across surfaces
// (CLI, VS Code, Desktop, browser) without resetting progress (#8, #9 Option C).

import type { Surface } from "./tracks";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const LINK_CODE_TTL_MS = 15 * 60 * 1000;

export interface LinkCodeRecord {
  code: string;
  studentId: string;
  surface?: Surface;
  expiresAt: string;
  claimedAt?: string;
  createdAt: string;
}

/** Generate a readable 6-character code formatted as XXX-XXX. */
export function generateLinkCode(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let raw = "";
  for (const b of bytes) {
    raw += ALPHABET[b % ALPHABET.length];
  }
  return `${raw.slice(0, 3)}-${raw.slice(3)}`;
}

/** Normalize user-entered codes ("v7k 4m9" -> "V7K-4M9"), or null if invalid. */
export function normalizeLinkCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (cleaned.length !== 6) return null;
  for (const ch of cleaned) {
    if (!ALPHABET.includes(ch)) return null;
  }
  return `${cleaned.slice(0, 3)}-${cleaned.slice(3)}`;
}

const CREATE_LINK_CODES_SQL = `
  CREATE TABLE IF NOT EXISTS link_codes (
    code TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    surface TEXT,
    expires_at TEXT NOT NULL,
    claimed_at TEXT,
    created_at TEXT NOT NULL
  )
`;

export async function createLinkCode(
  stores: { db?: D1Database; kv: KVNamespace },
  studentId: string,
  surface?: Surface,
  nowMs = Date.now(),
): Promise<LinkCodeRecord> {
  const code = generateLinkCode();
  const createdAt = new Date(nowMs).toISOString();
  const expiresAt = new Date(nowMs + LINK_CODE_TTL_MS).toISOString();
  const record: LinkCodeRecord = {
    code,
    studentId,
    ...(surface ? { surface } : {}),
    expiresAt,
    createdAt,
  };

  if (stores.db) {
    await stores.db.prepare(CREATE_LINK_CODES_SQL).run();
    await stores.db
      .prepare(
        `INSERT INTO link_codes (code, student_id, surface, expires_at, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5)`,
      )
      .bind(code, studentId, surface ?? null, expiresAt, createdAt)
      .run();
  } else {
    await stores.kv.put(`linkcode:${code}`, JSON.stringify(record), {
      expirationTtl: Math.ceil(LINK_CODE_TTL_MS / 1000),
    });
  }

  return record;
}

export async function claimLinkCode(
  stores: { db?: D1Database; kv: KVNamespace },
  rawCode: unknown,
  nowMs = Date.now(),
): Promise<
  | { ok: true; record: LinkCodeRecord }
  | { ok: false; status: 400 | 404 | 410; error: string }
> {
  const code = normalizeLinkCode(rawCode);
  if (!code) {
    return { ok: false, status: 400, error: "Invalid link code format" };
  }

  const nowIso = new Date(nowMs).toISOString();

  if (stores.db) {
    await stores.db.prepare(CREATE_LINK_CODES_SQL).run();
    const row = await stores.db
      .prepare(
        `SELECT code, student_id, surface, expires_at, claimed_at, created_at
         FROM link_codes WHERE code = ?1`,
      )
      .bind(code)
      .first<{
        code: string;
        student_id: string;
        surface: string | null;
        expires_at: string;
        claimed_at: string | null;
        created_at: string;
      }>();

    if (!row) {
      return { ok: false, status: 404, error: "Link code not found" };
    }
    if (row.claimed_at) {
      return {
        ok: false,
        status: 410,
        error: "Link code has already been used",
      };
    }
    if (row.expires_at <= nowIso) {
      return { ok: false, status: 410, error: "Link code has expired" };
    }

    await stores.db
      .prepare("UPDATE link_codes SET claimed_at = ?1 WHERE code = ?2")
      .bind(nowIso, code)
      .run();

    return {
      ok: true,
      record: {
        code: row.code,
        studentId: row.student_id,
        ...(row.surface ? { surface: row.surface as Surface } : {}),
        expiresAt: row.expires_at,
        claimedAt: nowIso,
        createdAt: row.created_at,
      },
    };
  }

  const record = await stores.kv.get<LinkCodeRecord>(
    `linkcode:${code}`,
    "json",
  );
  if (!record) {
    return { ok: false, status: 404, error: "Link code not found or expired" };
  }
  if (record.claimedAt) {
    return { ok: false, status: 410, error: "Link code has already been used" };
  }
  if (record.expiresAt <= nowIso) {
    return { ok: false, status: 410, error: "Link code has expired" };
  }
  record.claimedAt = nowIso;
  await stores.kv.put(`linkcode:${code}`, JSON.stringify(record), {
    expirationTtl: 60,
  });
  return { ok: true, record };
}
