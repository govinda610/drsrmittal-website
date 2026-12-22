// Small fetch helpers + date words shared by the three islands.
export async function call(path: string, body?: unknown): Promise<any> {
  let res: Response;
  try {
    res = await fetch('/api/visits/' + path, body === undefined ? undefined : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new Error('Could not reach the server. Please check your internet and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e: any = new Error(data.error || 'Something went wrong. Please try again.'); e.status = res.status; throw e; }
  return data;
}
const D = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTH_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function nice(date: string): string {
  const d = new Date(date + 'T00:00:00Z');
  return `${D[d.getUTCDay()]} ${d.getUTCDate()} ${M[d.getUTCMonth()]}`;
}
export function niceTime(t?: string | null): string {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}
export const STATUS_WORD: Record<string, string> = { planned: 'planned, not yet confirmed', confirmed: 'confirmed', postponed: 'postponed', cancelled: 'cancelled' };
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
}

// ---- Requests remembered on this device (localStorage), so no typing is needed to check one ----
const KEY = 'visits.mine';
export const rawCode = (s: string) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
export const prettyCode = (s: string) => { const c = rawCode(s); return c.slice(0, 3) + (c.length > 3 ? '-' + c.slice(3) : ''); };
export function savedCodes(): string[] {
  try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a.map(rawCode).filter((c) => c.length === 6).slice(0, 6) : []; } catch { return []; }
}
const store = (a: string[]) => { try { localStorage.setItem(KEY, JSON.stringify(a.slice(0, 6))); } catch { /* private mode: the code is still shown on screen */ } };
export const saveCode = (code: string) => store([rawCode(code), ...savedCodes().filter((c) => c !== rawCode(code))]);
export const forgetCode = (code: string) => store(savedCodes().filter((c) => c !== rawCode(code)));
export const statusUrl = (code: string) => `${location.origin}/visits/status/?code=${rawCode(code)}`;
export const shareText = (code: string) => `My request to see Dr. Mittal in Ajmer. Code ${prettyCode(code)}. See how it is going: ${statusUrl(code)}`;
export const whatsappHref = (code: string) => 'https://wa.me/?text=' + encodeURIComponent(shareText(code));

/** Look up every saved code. Codes the server does not know are forgotten. */
export async function loadMine(): Promise<any[]> {
  const out: any[] = [];
  for (const code of savedCodes()) {
    try { out.push(await call('status', { code })); } catch (e: any) { if (e.status === 404) forgetCode(code); }
  }
  return out;
}
export const range = (a: string, b: string) => (a === b ? nice(a) : `${nice(a)} to ${nice(b)}`);
