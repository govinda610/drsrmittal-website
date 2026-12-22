// One entry point for both Cloudflare Pages Functions and the local dev server.
import type { Db } from './db.ts';
import type { Notifier } from './notifier.ts';
import { rateLimit, type Ctx } from './core.ts';
import * as pub from './public.ts';
import * as desk from './desk.ts';
import { HttpError, safeEqual, sha256 } from './util.ts';

export interface Env {
  db: Db;
  notifier: Notifier;
  deskPasscode?: string; // DESK_PASSCODE
  deskApiToken?: string; // DESK_API_TOKEN (optional, for the phone agent)
  now?: () => number;
}

const SESSION_SECONDS = 12 * 3600;
const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });

async function sign(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(sig), (x) => x.toString(16).padStart(2, '0')).join('');
}
async function makeSession(env: Env, nowS: number): Promise<string> {
  const exp = String(nowS + SESSION_SECONDS);
  return `${exp}.${await sign(await sha256('desk-session:' + env.deskPasscode), exp)}`;
}
async function validSession(env: Env, cookie: string, nowS: number): Promise<boolean> {
  const m = /(?:^|;\s*)desk=([^;]+)/.exec(cookie);
  if (!m || !env.deskPasscode) return false;
  const [exp, sig] = m[1].split('.');
  if (!exp || !sig || Number(exp) < nowS) return false;
  return safeEqual(sig, await sign(await sha256('desk-session:' + env.deskPasscode), exp));
}
async function isDesk(env: Env, req: Request, nowS: number): Promise<boolean> {
  const bearer = /^Bearer (.+)$/.exec(req.headers.get('authorization') ?? '')?.[1];
  if (bearer && env.deskApiToken && (await safeEqual(bearer, env.deskApiToken))) return true;
  return validSession(env, req.headers.get('cookie') ?? '', nowS);
}

export async function handle(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api\/visits\/?/, '').replace(/\/$/, '');
  const now = env.now ?? Date.now;
  const c: Ctx = { db: env.db, notifier: env.notifier, now,
    ip: req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'local' };
  try {
    let body: any = {};
    if (req.method === 'POST') {
      if (!(req.headers.get('content-type') ?? '').includes('application/json')) return json({ error: 'Bad request.' }, 415);
      const raw = await req.text();
      if (raw.length > 8000) return json({ error: 'Too much text.' }, 413);
      try { body = raw ? JSON.parse(raw) : {}; } catch { return json({ error: 'Bad request.' }, 400); }
    } else if (req.method !== 'GET') return json({ error: 'Not allowed.' }, 405);
    if (body.website) return json({ code: 'XXX-XXX' }); // honeypot field filled in by bots

    if (path === 'public' && req.method === 'GET') return json(await pub.publicState(c));
    if (req.method === 'POST') {
      if (path === 'request') return json(await pub.requestSlot(c, body));
      if (path === 'inquiry') return json(await pub.sendInquiry(c, body));
      if (path === 'notify-me') return json(await pub.notifyMe(c, body));
      if (path === 'status') return json(await pub.status(c, body));
      if (path === 'respond') return json(await pub.respond(c, body));
    }

    if (path === 'desk/login' && req.method === 'POST') {
      await rateLimit(c, 'login', 8);
      if (!env.deskPasscode || !(await safeEqual(String(body.passcode ?? ''), env.deskPasscode))) return json({ error: 'That passcode is not right.' }, 401);
      const secure = url.protocol === 'https:' ? '; Secure' : '';
      return json({ ok: true }, 200, { 'set-cookie': `desk=${await makeSession(env, Math.floor(now() / 1000))}; HttpOnly; SameSite=Strict; Path=/api/visits; Max-Age=${SESSION_SECONDS}${secure}` });
    }
    if (path === 'desk/logout' && req.method === 'POST') return json({ ok: true }, 200, { 'set-cookie': 'desk=; HttpOnly; SameSite=Strict; Path=/api/visits; Max-Age=0' });

    if (path === 'desk/me' && req.method === 'GET') return json({ authed: await isDesk(env, req, Math.floor(now() / 1000)) });

    if (path.startsWith('desk/')) {
      if (!(await isDesk(env, req, Math.floor(now() / 1000)))) return json({ error: 'Please log in.' }, 401);
      if (path === 'desk/state' && req.method === 'GET') return json(await desk.deskState(c));
      if (path === 'desk/outbox' && req.method === 'GET') return json(await desk.outbox(c, Number(url.searchParams.get('since')) || 0));
      if (req.method === 'POST') {
        if (path === 'desk/stay') return json(await desk.addStay(c, body));
        if (path === 'desk/remind') return json(await desk.remind(c, body));
        const m = /^desk\/(request|inquiry|stay|day)\/(\d+)\/(\w+)$/.exec(path);
        if (m) {
          const id = Number(m[2]), a = `${m[1]}/${m[3]}`;
          if (a === 'request/confirm') return json(await desk.confirmRequest(c, id, body));
          if (a === 'request/suggest') return json(await desk.suggestRequest(c, id, body));
          if (a === 'request/decline') return json(await desk.declineRequest(c, id, body));
          if (a === 'inquiry/reply') return json(await desk.replyInquiry(c, id, body));
          if (a === 'stay/confirm') return json(await desk.confirmStay(c, id));
          if (a === 'stay/extend') return json(await desk.resizeStay(c, id, Number(body.days) || 1, body));
          if (a === 'stay/shorten') return json(await desk.resizeStay(c, id, -(Number(body.days) || 1), body));
          if (a === 'stay/postpone') return json(await desk.postponeStay(c, id, body));
          if (a === 'stay/cancel') return json(await desk.cancelStay(c, id, body));
          if (a === 'day/cap') return json(await desk.setCap(c, id, body));
        }
      }
    }
    return json({ error: 'Not found.' }, 404);
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error('[visits api]', e);
    return json({ error: 'Something went wrong. Please try again.' }, 500);
  }
}
