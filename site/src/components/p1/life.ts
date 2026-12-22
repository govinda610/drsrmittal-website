import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { loadEcg, seamlessLoop, rPeaks, prefersReducedMotion } from "../../lib/ecg";
gsap.registerPlugin(ScrollTrigger);

export async function initLife() {
  const pin = document.querySelector<HTMLElement>(".life-pin"), track = document.getElementById("life-track");
  const canvas = document.getElementById("life-canvas") as HTMLCanvasElement | null;
  if (!pin || !track || !canvas) return;
  // Phones and Calm mode: a plain vertical list (a sideways-scrolling strip is cramped on a narrow screen,
  // and without motion it has nothing to drive it).
  if (prefersReducedMotion() || innerWidth < 760) { pin.closest(".life")?.classList.add("life-list"); return; }
  const items = [...track.querySelectorAll<HTMLElement>(".beat")];
  const rec = seamlessLoop(await loadEcg("norm")), sig = rec.leads.II, fs = rec.fs;
  const mm = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--mm")) || 4;
  const pps = 25 * mm * 1.6, pk = rPeaks(sig, fs), loopSec = sig.length / fs;
  const ctx = canvas.getContext("2d")!;
  let W = 0, H = 0;
  const gainPx = () => innerHeight * 0.1; // display scale: 1 mV = 10% of the screen height
  const layout = () => {
    const lead = innerWidth * 0.06, margin = innerWidth < 760 ? innerWidth * 0.14 : innerWidth * 0.07;
    H = canvas.getBoundingClientRect().height || innerHeight * 0.24;
    const loopPx = loopSec * pps, peakAt = (x: number) => { // first R peak at or after x
      const k = Math.floor(x / loopPx); for (let n = k; ; n++) for (const p of pk) { const px = (n * loopSec + p / fs) * pps; if (px >= x) return px; } };
    const pinBottom = pin.getBoundingClientRect().bottom; // fit each photo into the space left on screen
    track.querySelectorAll<HTMLImageElement>(".print img").forEach((im) => { im.style.maxHeight = "none";
      const room = pinBottom - im.getBoundingClientRect().top - innerHeight * 0.04; im.style.maxHeight = `${Math.max(120, room)}px`; });
    let x = lead;
    items.forEach((el) => { const px = peakAt(x); el.style.left = `${px}px`; x = px + el.getBoundingClientRect().width + margin; });
    W = Math.ceil(x + innerWidth * 0.8);
    track.style.width = `${W}px`; const d = Math.min(2, devicePixelRatio);
    canvas.style.width = `${W}px`; canvas.width = Math.min(W * d, 32000); canvas.height = H * d; ctx.setTransform(canvas.width / W, 0, 0, d, 0, 0);
  };
  const draw = (upto: number) => {
    ctx.clearRect(0, 0, W, H); ctx.strokeStyle = "#15161a"; ctx.lineWidth = innerWidth < 760 ? 2.2 : 2.8; ctx.lineJoin = "round"; ctx.beginPath();
    const base = H * 0.72;
    for (let x = 0; x <= Math.min(W, upto); x += 0.75) { const tt = (x / pps) % loopSec, i = Math.floor(tt * fs); const y = base - sig[i] * gainPx(); x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
    ctx.stroke();
  };
  layout();
  track.querySelectorAll('img').forEach((im) => { if (!im.complete) im.addEventListener('load', () => { layout(); ScrollTrigger.refresh(); }); });
  if (prefersReducedMotion()) { draw(W); pin.style.height = "auto"; track.parentElement!.style.overflowX = "auto"; return; }
  const headFrac = innerWidth < 760 ? 0.86 : 0.72;
  const st = gsap.to(track, { x: () => -(W - innerWidth), ease: "none",
    scrollTrigger: { trigger: pin, pin: true, scrub: 0.6, start: "top top", end: () => `+=${W}`, invalidateOnRefresh: true,
      onUpdate: (self) => draw(self.progress * (W - innerWidth) + innerWidth * headFrac),
      onRefresh: (self) => { layout(); draw(self.progress * (W - innerWidth) + innerWidth * headFrac); } } }); // layout() resizes (clears) the canvas
  draw(innerWidth * headFrac);
  // Cards already on the first screen never cross the reveal line, so they would stay invisible: show them as they are.
  items.filter((el) => parseFloat(el.style.left) >= innerWidth * 0.78).forEach((el) => gsap.from(el.children, { opacity: 0, y: 14, stagger: 0.06, duration: 0.6, ease: "power3.out",
    scrollTrigger: { trigger: el, containerAnimation: st, start: "left 78%", toggleActions: "play none none reverse" } }));
}
