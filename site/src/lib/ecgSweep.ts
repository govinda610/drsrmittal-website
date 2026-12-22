// Canvas ECG renderer. mode "monitor": write-head sweeps left->right overwriting old trace (bedside monitor).
// mode "paper": paper scrolls left past a fixed pen (ECG machine). Calibration: 25 mm/s, 10 mm/mV.
import { prefersReducedMotion } from "./ecg";

export type SweepOpts = {
  signal: number[]; fs: number;
  pxPerMm?: number; mmPerSec?: number; mmPerMv?: number;
  color?: string; width?: number; glow?: number; headColor?: string;
  mode?: "monitor" | "paper"; gapMm?: number; baseline?: number; // baseline: 0..1 of height
  onBeat?: () => void;
  onFrame?: (headX: number, T: number, canvasRect: DOMRect) => void; // head position in canvas px
};

export class EcgSweep {
  private ctx: CanvasRenderingContext2D; private o: Required<Omit<SweepOpts, "onBeat" | "onFrame">> & { onBeat?: () => void; onFrame?: SweepOpts["onFrame"] };
  private raf = 0; private t0 = 0; private lastX = -1; private visible = true; private io?: IntersectionObserver;
  private w = 0; private h = 0; private dpr = 1; private lastBeatIdx = -1; private peaks: Set<number>;

  constructor(private canvas: HTMLCanvasElement, opts: SweepOpts) {
    this.ctx = canvas.getContext("2d")!;
    this.o = { pxPerMm: 4, mmPerSec: 25, mmPerMv: 10, color: "#111", width: 2, glow: 0, headColor: "#c8102e",
      mode: "monitor", gapMm: 6, baseline: 0.58, ...opts } as any;
    const s = this.o.signal, thr = 0.6 * Math.max(...s);
    this.peaks = new Set(s.map((v, i) => (v > thr && v >= s[i - 1] && v >= s[i + 1] ? i : -1)).filter((i) => i > 0));
    this.resize(); addEventListener("resize", this.resize);
    this.io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (this.visible) this.loop(); });
    this.io.observe(canvas);
    if (prefersReducedMotion()) this.drawStatic(); else this.start();
  }

  resize = () => {
    this.dpr = Math.min(2, devicePixelRatio || 1);
    const r = this.canvas.getBoundingClientRect(); this.w = r.width; this.h = r.height;
    this.canvas.width = Math.round(r.width * this.dpr); this.canvas.height = Math.round(r.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); this.lastX = -1;
    if (prefersReducedMotion()) this.drawStatic();
  };

  private y(v: number) { return this.h * this.o.baseline - v * this.o.mmPerMv * this.o.pxPerMm; }
  private sampleAt(sec: number) { const s = this.o.signal, i = (sec * this.o.fs) % s.length; const a = Math.floor(i); return s[a] + (s[(a + 1) % s.length] - s[a]) * (i - a); }
  private pxPerSec() { return this.o.mmPerSec * this.o.pxPerMm; }

  start() { this.t0 = performance.now(); this.loop(); }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }
  destroy() { this.stop(); this.io?.disconnect(); removeEventListener("resize", this.resize); }

  private loop = () => {
    if (!this.visible || prefersReducedMotion()) { this.raf = 0; return; }
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(() => { this.frame((performance.now() - this.t0) / 1000); this.loop(); });
  };

  /** Draw a finished strip with no motion (Calm mode / reduced motion / print). */
  drawStatic() { const T = this.w / this.pxPerSec(); this.frame(T, true); }

  private frame(T: number, still = false) {
    const { ctx, w, h } = this; const pps = this.pxPerSec(), o = this.o;
    ctx.clearRect(0, 0, w, h);
    ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.lineWidth = o.width; ctx.strokeStyle = o.color;
    if (o.glow) { ctx.shadowColor = o.color; ctx.shadowBlur = o.glow; }
    const gap = o.gapMm * o.pxPerMm, step = 0.5;
    const head = o.mode === "monitor" ? (still ? w : (T * pps) % w) : w * 0.86;
    const bands = 12; // phosphor fade: older trace drawn in fainter bands
    for (let b = 0; b < bands; b++) {
      ctx.globalAlpha = o.mode === "monitor" && !still ? 1 - (b / bands) * 0.75 : 1;
      ctx.beginPath(); let pen = false;
      for (let x = 0; x <= w; x += step) {
        let age: number; // px behind the head
        if (o.mode === "monitor") age = x <= head ? head - x : head + w - x;
        else { if (x > head) break; age = head - x; }
        if (o.mode === "monitor" && !still && age > w - gap) { pen = false; continue; } // erase gap ahead of head
        if (Math.min(bands - 1, Math.floor((age / w) * bands)) !== b) { pen = false; continue; }
        const yy = this.y(this.sampleAt(T - age / pps));
        if (!pen) { ctx.moveTo(x, yy); pen = true; } else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    if (!still && o.headColor) { // glowing write head
      const hy = this.y(this.sampleAt(T));
      const g = ctx.createRadialGradient(head, hy, 0, head, hy, 14); g.addColorStop(0, o.headColor); g.addColorStop(1, "transparent");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(head, hy, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = o.headColor; ctx.beginPath(); ctx.arc(head, hy, o.width * 1.4, 0, Math.PI * 2); ctx.fill();
    }
    if (o.onFrame && !still) o.onFrame(head, T, this.canvas.getBoundingClientRect());
    if (o.onBeat && !still) {
      const idx = Math.floor((T * o.fs) % o.signal.length);
      for (let i = this.lastBeatIdx + 1; i <= idx && i >= 0; i++) if (this.peaks.has(i)) o.onBeat();
      this.lastBeatIdx = idx < this.lastBeatIdx ? -1 : idx;
    }
  }
}
