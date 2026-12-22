// Hero stage: one real ECG capture at display scale that morphs (on scroll) into the full 12-lead printout.
// Data: PTB-XL (PhysioNet, CC BY 4.0). All 12 leads are simultaneous, cropped to the same seamless loop.
import { loadEcg, rPeaks, type EcgRecord } from "../../lib/ecg";

export type Condition = "norm" | "imi";
export type Fid = { p: number; q: number; r: number; s: number; j: number; st: number; t: number; stMm: number; base: number };
export type Track = { sig: number[]; fid: Fid[]; fs: number; hr: number };
export const LEADS = ["I", "AVR", "V1", "V4", "II", "AVL", "V2", "V5", "III", "AVF", "V3", "V6"]; // standard 4x3 order
const SUB = "₀₁₂₃₄₅₆₇₈₉";
const sub = (n: number) => String(n).split("").map((d) => SUB[+d]).join("");
const med = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Fiducial points per beat. R timing comes from lead II; waves are located in the requested lead. */
export function buildTrack(rec: EcgRecord, lead: string): Track {
  const fs = rec.fs, pk = rPeaks(rec.leads.II, fs);
  const a = Math.max(0, pk[0] - Math.round(0.4 * fs)), b = pk[pk.length - 1] - Math.round(0.4 * fs);
  const raw = rec.leads[lead].slice(a, b), b0 = med(raw);
  const s = raw.map((_, i) => { const g = (k: number) => raw[Math.min(raw.length - 1, Math.max(0, i + k))];
    return (g(-2) + 2 * g(-1) + 3 * g(0) + 2 * g(1) + g(2)) / 9 - b0; });
  const ms = (x: number) => Math.round((x / 1000) * fs);
  const best = (i0: number, i1: number, f: (x: number) => number) => { let k = i0; for (let i = i0; i <= i1; i++) if (f(s[i]) > f(s[k])) k = i; return k; };
  const fid: Fid[] = [];
  for (const p0 of pk) {
    const R = p0 - a; if (R < 0.3 * fs || R > s.length - 0.5 * fs) continue;
    const base = med(s.slice(R - ms(95), R - ms(55)));
    const r = best(R - ms(40), R + ms(40), (x) => x);
    const q = best(R - ms(60), r, (x) => -x), sI = best(r, R + ms(70), (x) => -x);
    const j = sI + ms(25), st = j + ms(60);
    const p = best(R - ms(260), R - ms(90), (x) => Math.abs(x - base));
    const t = best(R + ms(200), R + ms(430), (x) => Math.abs(x - base));
    fid.push({ p, q, r, s: sI, j, st, t, stMm: (s[st] - base) * 10, base });
  }
  // baseline wander: linear interpolation through each beat's isoelectric (PR) level, subtracted
  const knots = fid.map((f) => [f.r - ms(75), f.base] as const);
  if (knots.length > 1) for (let i = 0; i < s.length; i++) {
    let k = 0; while (k < knots.length - 2 && i > knots[k + 1][0]) k++;
    const [x0, y0] = knots[k], [x1, y1] = knots[k + 1], t = Math.min(1.2, Math.max(-0.2, (i - x0) / (x1 - x0)));
    s[i] -= y0 + (y1 - y0) * t;
  }
  for (const f of fid) f.base = 0; // stMm was measured against the local base before correction
  const rr = fid.slice(1).map((f, i) => (f.r - fid[i].r) / fs);
  return { sig: s, fid, fs, hr: Math.round(60 / (rr.reduce((x, y) => x + y, 0) / rr.length)) };
}

type Lane = { x: number; w: number; base: number; gain: number; pps: number };
export type StageOpts = {
  canvas: HTMLCanvasElement;
  grid: HTMLElement;               // the .g12 overlay; zoomed with the same camera as the canvas
  cells: HTMLElement[];            // 12 cells in LEADS order
  rhythm: HTMLElement | null;      // lead II rhythm strip (hidden on small screens)
  calm: () => boolean;
  fixedP?: number;                 // 0 = single giant lead (hero); 1 = the twelve-lead sheet
};

export class Stage {
  private ctx: CanvasRenderingContext2D; private w = 0; private h = 0;
  private recs!: Record<Condition, EcgRecord>; private tracks: Record<string, Track> = {};
  cond: Condition = "norm"; focus = "II"; p = 0; target = 0;
  private t0 = performance.now(); private tLock = performance.now(); private raf = 0; private lastIdx = -1;
  private ptr: { x: number; y: number } | null = null; hover = -1; private visible = true;
  onBeat?: () => void; onHR?: (hr: number) => void;

  private dead = false;
  constructor(private o: StageOpts) {
    const c = o.canvas as HTMLCanvasElement & { __stage?: Stage };
    c.__stage?.destroy(); c.__stage = this; // never two animations on one canvas (e.g. after a hot reload)
    this.ctx = o.canvas.getContext("2d")!;
    if (o.fixedP !== undefined) this.p = this.target = o.fixedP;
  }
  destroy() { this.dead = true; cancelAnimationFrame(this.raf); }

  async init() {
    this.recs = { norm: await loadEcg("norm"), imi: await loadEcg("imi") };
    this.fit(); addEventListener("resize", () => this.fit());
    const c = this.o.canvas;
    c.addEventListener("pointermove", (e) => { const r = c.getBoundingClientRect(); this.ptr = { x: e.clientX - r.left, y: e.clientY - r.top }; });
    c.addEventListener("pointerleave", () => (this.ptr = null));
    new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (this.visible) this.loop(); }).observe(c);
    this.set("norm", "II");
  }
  set(cond: Condition, focus: string) {
    this.cond = cond; this.focus = focus; this.tracks = {};
    for (const l of LEADS) this.tracks[l] = buildTrack(this.recs[cond], l);
    this.t0 = performance.now(); this.tLock = this.t0; this.lastIdx = -1;
    this.onHR?.(this.tracks.II.hr); this.loop();
  }
  private fit() {
    const d = Math.min(2, devicePixelRatio || 1), r = this.o.canvas.getBoundingClientRect();
    this.w = r.width; this.h = r.height; this.o.canvas.width = r.width * d; this.o.canvas.height = r.height * d;
    this.ctx.setTransform(d, 0, 0, d, 0, 0); this.loop();
  }
  private dur() { return this.tracks.II.sig.length / this.tracks.II.fs; }
  private at(tr: Track, sec: number) { const s = tr.sig, i = ((sec * tr.fs) % s.length + s.length) % s.length, a = Math.floor(i);
    return s[a] + (s[(a + 1) % s.length] - s[a]) * (i - a); }
  private loop = () => {
    if (this.dead || !this.visible || !this.tracks.II) return; cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(() => {
      const calm = this.o.calm();
      this.p = calm ? this.target : this.p + (this.target - this.p) * 0.16;
      const pin = this.o.canvas.parentElement!; pin.style.setProperty("--p", this.p.toFixed(4)); pin.classList.toggle("live", this.p > 0.85);
      this.frame(calm ? 6 : (performance.now() - this.t0) / 1000, calm);
      if (!calm || Math.abs(this.target - this.p) > 0.001) this.loop();
    });
  };
  /** Called by the scroll trigger and on calm/condition changes. */
  kick() { this.loop(); }

  /** Layout boxes in pin coordinates, unaffected by the CSS zoom transform. */
  private boxOf(el: HTMLElement) { const g = this.o.grid;
    return { x: g.offsetLeft + el.offsetLeft, y: g.offsetTop + el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }; }
  private lanes() {
    const { w, h } = this, mob = w < 760;
    const ref = Math.max(...["II", "III", "AVF"].map((l) => { const a = this.tracks[l].sig.map(Math.abs).sort((x, y) => x - y); return a[Math.floor(a.length * 0.995)]; }));
    const hero: Lane = { x: 0, w, base: h * (mob ? 0.43 : 0.6), gain: (h * (mob ? 0.17 : 0.25)) / Math.max(0.6, ref), pps: w / (mob ? 2.3 : 3.6) };
    const cell = (r: { x: number; y: number; w: number; h: number }, secs: number): Lane => ({ x: r.x, w: r.w, base: r.y + r.h * 0.42, gain: r.h * 0.26, pps: r.w / secs });
    const rh = this.o.rhythm && this.o.rhythm.offsetWidth > 0 ? cell(this.boxOf(this.o.rhythm), 10) : null;
    return { hero, cells: this.o.cells.map((c) => cell(this.boxOf(c), 2.5)), rhythm: rh };
  }

  private frame(T: number, still: boolean) {
    const { ctx, w, h } = this, mob = w < 760, p = this.p, e = p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
    ctx.clearRect(0, 0, w, h); ctx.lineJoin = "round"; ctx.lineCap = "round";
    const L = this.lanes(), fi = LEADS.indexOf(this.focus), F = L.cells[fi], H = L.hero, lockAt = (tau: number) => (still ? 1 : smooth(0.7, 1.7, tau));
    // One camera for everything: at e=0 the focus lead's cell fills the screen as the hero lane; at e=1 the sheet is at rest.
    const s0 = H.w / F.w, sy0 = H.gain / F.gain, s = s0 ** (1 - e), sy = sy0 ** (1 - e);
    const ox = lerp(H.x, F.x, e), oy = lerp(H.base, F.base, e), k = lerp(H.pps / (F.pps * s0), 1, e);
    const cam = (c: Lane): Lane => ({ x: (c.x - F.x) * s + ox, w: c.w * s, base: (c.base - F.base) * sy + oy, gain: c.gain * sy, pps: c.pps * s * k });
    const others = smooth(0.04, 0.42, p);
    LEADS.forEach((l, i) => { if (i !== fi && others > 0.01) this.sweep(this.tracks[l], cam(L.cells[i]), T, still, lerp(3, 1.6, e), i === this.hover ? "#d1122b" : "#15161a", others, false, lockAt); });
    if (L.rhythm && others > 0.01) this.sweep(this.tracks.II, cam(L.rhythm), T, still, 1.6, this.hover === 12 ? "#d1122b" : "#15161a", smooth(0.3, 0.8, p), false, lockAt);
    const lane = cam(F), lw = lerp(mob ? 3 : 4.2, 1.6, e);
    this.sweep(this.tracks[this.focus], lane, T, still, lw, this.hover === fi ? "#d1122b" : "#15161a", 1, true, lockAt);
    const ann = (1 - smooth(0, 0.16, p)) * lockAt(T);
    if (ann > 0.01) this.annotate(this.tracks[this.focus], lane, T, still, ann, mob, lockAt);
    if (!still) this.beat(T);
    if (this.ptr && p < 0.06 && lockAt(T) > 0.99) this.calliper(this.tracks[this.focus], lane, T, still);
  }

  /** Monitor sweep inside a lane: write head moves right, old trace fades, a gap is erased ahead of the head. */
  private sweep(tr: Track, ln: Lane, T: number, still: boolean, lw: number, color: string, alpha: number, glow: boolean, lockAt: (t: number) => number) {
    const ctx = this.ctx, gap = still ? 0 : Math.max(10, ln.w * 0.045), head = still ? ln.w : (T * ln.pps) % ln.w;
    ctx.strokeStyle = color; ctx.lineWidth = lw; let px = NaN, py = NaN, chunk = 0, a0 = -1;
    for (let dx = 0; dx <= ln.w; dx += 1) {
      const age = still ? ln.w - dx : ((head - dx) % ln.w + ln.w) % ln.w, tau = T - age / ln.pps;
      if (age > ln.w - gap || tau < 0) { if (chunk) ctx.stroke(); px = NaN; chunk = 0; continue; }
      const k = lockAt(tau), noise = (1 - k) * 0.035 * (Math.sin(tau * 61) + 0.6 * Math.sin(tau * 173 + 1));
      const x = ln.x + dx, y = ln.base - (this.at(tr, tau) * k + noise) * ln.gain;
      const a = alpha * (still ? 1 : 1 - 0.6 * (age / ln.w));
      if (isNaN(px)) { px = x; py = y; continue; }
      if (!chunk || Math.abs(a - a0) > 0.04) { if (chunk) ctx.stroke(); ctx.globalAlpha = a; a0 = a; ctx.beginPath(); ctx.moveTo(px, py); chunk = 0; }
      ctx.lineTo(x, y); px = x; py = y; chunk++;
    }
    if (chunk) ctx.stroke(); ctx.globalAlpha = 1;
    if (still) return;
    const hx = ln.x + head, hy = ln.base - (this.at(tr, T) * lockAt(T)) * ln.gain, r = glow ? 26 : 8;
    const g = ctx.createRadialGradient(hx, hy, 0, hx, hy, r); g.addColorStop(0, `rgb(209 18 43 / ${0.55 * alpha})`); g.addColorStop(1, "rgb(209 18 43 / 0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(hx, hy, r, 0, 7); ctx.fill();
    ctx.globalAlpha = alpha; ctx.fillStyle = "#d1122b"; ctx.beginPath(); ctx.arc(hx, hy, Math.max(2, lw * 1.4), 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  }

  private annotate(tr: Track, ln: Lane, T: number, still: boolean, alpha: number, mob: boolean, lockAt: (t: number) => number) {
    const ctx = this.ctx, fs = tr.fs, dur = this.dur(), gap = still ? 0 : ln.w * 0.045, head = still ? ln.w : (T * ln.pps) % ln.w, s = tr.sig;
    const occ: { f: Fid; x: (i: number) => number }[] = [];
    for (let n = Math.floor((T - ln.w / ln.pps) / dur) - 1; n <= Math.floor(T / dur); n++) for (const f of tr.fid) {
      const tr0 = n * dur + f.p / fs, age = (T - (n * dur + f.r / fs)) * ln.pps;
      if (age < 0 || age > ln.w - gap - 40 || tr0 < 0 || lockAt(tr0) < 0.99 || (T - (n * dur + f.t / fs)) < 0) continue;
      const x = (i: number) => { const a = (T - (n * dur + i / fs)) * ln.pps; return ln.x + (still ? ln.w - a : ((head - a) % ln.w + ln.w) % ln.w); };
      occ.push({ f, x });
    }
    occ.sort((a, b) => a.x(a.f.r) - b.x(b.f.r));
    const y = (i: number) => ln.base - s[i] * ln.gain, fz = mob ? 15 : 22;
    ctx.globalAlpha = alpha; ctx.textAlign = "center";
    occ.forEach(({ f, x }, k) => {
      const n = sub(k + 1);
      if (f.stMm >= 1) { // injury current: the ST segment in red, with its height
        ctx.strokeStyle = "#d1122b"; ctx.lineWidth = mob ? 4.5 : 6.5; ctx.beginPath();
        for (let i = f.j; i <= f.t - Math.round(0.07 * fs); i++) i === f.j ? ctx.moveTo(x(i), y(i)) : ctx.lineTo(x(i), y(i));
        ctx.stroke();
      }
      const put = (t: string, i: number, above: boolean, color = "#15161a", dy = 0) => {
        ctx.font = `700 ${fz}px "Brygada 1918", serif`; ctx.fillStyle = color;
        ctx.fillText(t, x(i), y(i) + (above ? -16 - dy : fz + 14 + dy));
      };
      const up = (i: number) => s[i] >= f.base;
      put("P" + n, f.p, up(f.p)); put("R" + n, f.r, true); put("T" + n, f.t, up(f.t));
      if (!mob && s[f.q] < f.base - 0.1) put("Q", f.q, false);
      if (!mob && s[f.s] < f.base - 0.1) put("S", f.s, false, "#15161a", 6);
      if (f.stMm >= 1) {
        const yb = Math.max(y(f.j), y(f.s)) + fz + 18; // below the segment, clear of the T label
        ctx.font = `700 ${fz}px "Brygada 1918", serif`; ctx.fillStyle = "#d1122b"; ctx.fillText("ST" + n, x(f.st), yb);
        ctx.font = `500 ${mob ? 10 : 13}px "Martian Mono", monospace`; ctx.fillText(`+${f.stMm.toFixed(1)} mm`, x(f.st), yb + (mob ? 14 : 19));
      }
    });
    ctx.globalAlpha = 1;
  }

  private beat(T: number) {
    const tr = this.tracks.II, idx = Math.floor((T * tr.fs) % tr.sig.length);
    if (T > 1.7) for (const f of tr.fid) if (f.r <= idx && f.r > this.lastIdx) this.onBeat?.();
    this.lastIdx = idx < this.lastIdx ? -1 : idx;
  }

  private calliper(tr: Track, ln: Lane, T: number, still: boolean) {
    const ctx = this.ctx, { x: px } = this.ptr!, fs = tr.fs, s = tr.sig, mob = this.w < 760;
    const head = still ? ln.w : (T * ln.pps) % ln.w, dx = px - ln.x, age = still ? ln.w - dx : ((head - dx) % ln.w + ln.w) % ln.w;
    if (age > ln.w * 0.95) return;
    const tau = (((T - age / ln.pps) % this.dur()) + this.dur()) % this.dur(), i = Math.round(tau * fs);
    const f = tr.fid.reduce((a, b) => (Math.abs(b.r - i) < Math.abs(a.r - i) ? b : a)), ms = (x: number) => Math.round((x / 1000) * fs);
    const k = tr.fid.indexOf(f), nb = tr.fid[k + 1] ?? tr.fid[k - 1], rr = nb ? Math.abs(nb.r - f.r) / fs : 0;
    let name = rr ? `Baseline · RR ${Math.round(rr * 1000)} ms = ${Math.round(60 / rr)} bpm` : "Baseline";
    if (Math.abs(i - f.p) < ms(55)) name = "P wave: the atria contract";
    else if (i > f.p && i < f.q) name = "PR segment: the AV node holds";
    else if (i >= f.q && i <= f.s + ms(10)) name = "QRS complex: the ventricles fire";
    else if (i > f.s && i < f.t - ms(90)) name = f.stMm >= 1 ? `ST segment raised ${f.stMm.toFixed(1)} mm: injury` : "ST segment: flat, as it should be";
    else if (Math.abs(i - f.t) <= ms(130)) name = "T wave: the ventricles recover";
    const y = ln.base - (s[i] ?? 0) * ln.gain, mv = ((s[i] ?? 0) - f.base) * 10;
    ctx.save(); ctx.setLineDash([5, 6]); ctx.strokeStyle = "#d1122b"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, this.h); ctx.stroke(); ctx.restore();
    ctx.fillStyle = "#d1122b"; ctx.beginPath(); ctx.arc(px, y, 7, 0, 7); ctx.fill();
    const text = `${name}  ·  ${mv >= 0 ? "+" : ""}${mv.toFixed(1)} mm`;
    ctx.font = `600 ${mob ? 14 : 17}px "Source Serif 4", serif`; const tw = ctx.measureText(text).width + 28;
    const bx = Math.min(Math.max(8, px + 16), this.w - tw - 8), by = Math.max(70, y - 76);
    ctx.fillStyle = "#15161a"; ctx.beginPath(); ctx.roundRect(bx, by, tw, 40, 10); ctx.fill();
    ctx.fillStyle = "#fffdfb"; ctx.textAlign = "left"; ctx.fillText(text, bx + 14, by + 26);
  }
}
