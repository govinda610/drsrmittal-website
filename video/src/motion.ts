// Timing logic for the recorded tour: zoom keyframes from clicks, cursor path from logged moves, captions.
import tl from "./timeline.json";

export const W = tl.width, H = tl.height;
type Row = [number, ...any[]];
const clicks = (tl.clicks as Row[]).slice().sort((a, b) => a[0] - b[0]);
const moves = tl.moves as [number, number, number][];
export const caps = tl.caps as [number, string][];
export const navs = tl.navs as [number, string, number][];
export const clickTimes = clicks as [number, number, number][];

export const ease = (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const clamp01 = (p: number) => Math.min(1, Math.max(0, p));

// Zoom: clicks less than 2.4 s apart share one zoom-in; the view glides between them, then eases back out.
const Z = 1.28;
type Key = [number, number, number, number]; // time, scale, centre x, centre y
export const zoomKeys: Key[] = (() => {
  const out: Key[] = [];
  for (let i = 0; i < clicks.length; ) {
    let j = i;
    while (j + 1 < clicks.length && clicks[j + 1][0] - clicks[j][0] < 2.4) j++;
    const first = clicks[i], last = clicks[j];
    const start = Math.max(first[0] - 0.5, out.length ? out[out.length - 1][0] + 0.05 : 0);
    out.push([start, 1, first[1], first[2]]);
    for (let k = i; k <= j; k++) out.push([Math.max(clicks[k][0], start + 0.2), Z, clicks[k][1], clicks[k][2]]);
    out.push([last[0] + 1.5, Z, last[1], last[2]], [last[0] + 2.2, 1, last[1], last[2]]);
    i = j + 1;
  }
  return out;
})();

export function zoomAt(t: number): [number, number, number] {
  const k = zoomKeys;
  if (!k.length || t <= k[0][0] || t >= k[k.length - 1][0]) return [1, W / 2, H / 2];
  let i = 0; while (i + 1 < k.length && k[i + 1][0] <= t) i++;
  const a = k[i], b = k[i + 1], p = ease(clamp01((t - a[0]) / Math.max(0.001, b[0] - a[0])));
  return [lerp(a[1], b[1], p), lerp(a[2], b[2], p), lerp(a[3], b[3], p)];
}

// Cursor: moves are logged as (start, end) pairs per glide; ease within each glide, rest in between.
export function cursorAt(t: number): [number, number] {
  if (!moves.length) return [W / 2, 30];
  if (t <= moves[0][0]) return [moves[0][1], moves[0][2]];
  for (let i = 0; i + 1 < moves.length; i++) {
    const a = moves[i], b = moves[i + 1];
    if (t >= a[0] && t < b[0]) {
      const p = ease(clamp01((t - a[0]) / Math.max(0.001, b[0] - a[0])));
      return [lerp(a[1], b[1], p), lerp(a[2], b[2], p)];
    }
  }
  const l = moves[moves.length - 1]; return [l[1], l[2]];
}

// Caption on screen at time t, with its opacity (fade in 0.35 s, fade out 0.3 s when cleared).
export function captionAt(t: number): [string, number] {
  let i = -1; for (let k = 0; k < caps.length; k++) if (caps[k][0] <= t) i = k;
  if (i < 0) return ["", 0];
  const [ti, text] = caps[i];
  // A page change after the caption was set means that caption belongs to the page we just left: fade it out.
  const leftAt = navs.map((n) => n[0]).filter((n) => n > ti && n <= t).pop();
  if (leftAt !== undefined) return [text, text ? 1 - clamp01((t - leftAt) / 0.3) : 0];
  if (text) return [text, clamp01((t - ti) / 0.35)];
  const prev = i > 0 ? caps[i - 1][1] : "";
  return [prev, prev ? 1 - clamp01((t - ti) / 0.3) : 0];
}

// Page changes: cover the blank moment while the next page loads with a soft paper-coloured fade.
export function navCover(t: number): number {
  for (const [t0, , t1] of navs) {
    if (t >= t0 - 0.2 && t <= t1 + 0.5) return t < t0 ? (t - (t0 - 0.2)) / 0.2 : t <= t1 ? 1 : 1 - (t - t1) / 0.5;
  }
  return 0;
}
