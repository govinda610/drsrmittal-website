import { CONFIG } from './config.ts';

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}
export const fail = (status: number, message: string): never => { throw new HttpError(status, message); };

/** Today's date in India as YYYY-MM-DD. */
export function today(nowMs: number): string {
  return new Date(nowMs + CONFIG.timezoneOffsetMinutes * 60000).toISOString().slice(0, 10);
}
export function addDays(date: string, n: number): string {
  const d = new Date(date + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function niceDate(date: string): string {
  const d = new Date(date + 'T00:00:00Z');
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}
export function niceTime(t: string | null): string {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

// 31 symbols, no 0/O/1/I/L, so a code can be read aloud or copied by hand. 31^6 is about 887 million.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function makeCode(): string {
  let out = '';
  while (out.length < 6) { // rejection sampling: no modulo bias
    for (const x of crypto.getRandomValues(new Uint8Array(12))) if (x < 248 && out.length < 6) out += ALPHABET[x % 31];
  }
  return out;
}
export const showCode = (c: string) => c.slice(0, 3) + '-' + c.slice(3);
export const normCode = (s: unknown) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
export function email(v: unknown): string {
  const s = text(v, 120, 'email', false).toLowerCase();
  if (s && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)) fail(400, 'Please check the email address, or leave it empty.');
  return s;
}

export function text(v: unknown, max: number, label: string, required = true): string {
  const s = String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim();
  if (required && !s) fail(400, `Please fill in: ${label}.`);
  if (s.length > max) fail(400, `${label} is too long.`);
  return s;
}
export function phone(v: unknown): { phone: string } {
  let d = String(v ?? '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  if (d.length < 10 || d.length > 13) fail(400, 'Please check the phone number (10 digits).');
  return { phone: d };
}
export function isDate(v: unknown): string { return /^\d{4}-\d{2}-\d{2}$/.test(String(v)) && !isNaN(Date.parse(String(v))) ? String(v) : fail(400, 'Please pick a valid date.'); }
export function isTime(v: unknown): string { return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(v)) ? String(v) : fail(400, 'Please pick a valid time.'); }

const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), (x) => x.toString(16).padStart(2, '0')).join('');
export async function sha256(s: string): Promise<string> {
  return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
}
/** Compare two strings by hashing both first, then XOR-ing the digests (constant time). */
export async function safeEqual(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([sha256(a), sha256(b)]);
  let diff = 0; for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}
