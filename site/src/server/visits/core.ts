import type { Db } from './db.ts';
import type { Notifier, Outgoing } from './notifier.ts';
import { CONFIG } from './config.ts';
import { fail, today } from './util.ts';

export interface Ctx {
  db: Db;
  notifier: Notifier;
  now: () => number; // epoch ms
  ip: string;
}

/** Record the message in the outbox table, then hand it to the notifier. */
export async function notify(c: Ctx, m: Outgoing & { requestId?: number }): Promise<void> {
  await c.db.run(
    'INSERT INTO messages (to_role, name, phone, email, kind, body, request_id) VALUES (?,?,?,?,?,?,?)',
    [m.to, m.name, m.phone, m.email, m.kind, m.text, m.requestId],
  );
  try { await c.notifier.send(m); } catch { /* the outbox row keeps it; never fail the request */ }
}

/** Throw 429 when this caller already used up its tries in the current window. Does not count a try. */
export async function rateCheck(c: Ctx, bucket: string, max: number, who = c.ip): Promise<void> {
  const row = await c.db.first<{ n: number; reset_at: number }>('SELECT n, reset_at FROM rate_limits WHERE key = ?', [`${bucket}:${who}`]);
  if (row && row.reset_at > Math.floor(c.now() / 1000) && row.n >= max) fail(429, 'Too many tries. Please wait a few minutes and try again.');
}
/** Count one try. */
export async function rateBump(c: Ctx, bucket: string, who = c.ip): Promise<void> {
  const key = `${bucket}:${who}`;
  const nowS = Math.floor(c.now() / 1000);
  const row = await c.db.first<{ n: number; reset_at: number }>('SELECT n, reset_at FROM rate_limits WHERE key = ?', [key]);
  if (!row || row.reset_at <= nowS) await c.db.run('INSERT OR REPLACE INTO rate_limits (key, n, reset_at) VALUES (?,?,?)', [key, 1, nowS + CONFIG.rateLimit.windowSeconds]);
  else await c.db.run('UPDATE rate_limits SET n = n + 1 WHERE key = ?', [key]);
}
/** Allow at most `max` calls per IP per bucket per window. */
export async function rateLimit(c: Ctx, bucket: string, max = CONFIG.rateLimit.max, who = c.ip): Promise<void> {
  await rateCheck(c, bucket, max, who);
  await rateBump(c, bucket, who);
}

export const todayOf = (c: Ctx) => today(c.now());

export interface VisitRow { id: number; date: string; status: string; original_date: string | null; note: string; stay_id?: number; cap?: number }
export const ACTIVE = "('requested','confirmed','suggested')";
