import { calmUi } from "../../lib/calm";
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { loadEcg, seamlessLoop, prefersReducedMotion } from "../../lib/ecg";
import { EcgSweep } from "../../lib/ecgSweep";
import { Stage, type Condition } from "./stage";
import { initTeaching } from "./teaching";
import { initLife } from "./life";
import { initResearch } from "./research";

gsap.registerPlugin(ScrollTrigger);
const root = document.documentElement;

// Calm mode: persistent, honours the OS setting by default.
const calmBtn = document.getElementById("calm") as HTMLButtonElement;
const stored = localStorage.getItem("calm");
if (stored === "1" || (stored === null && matchMedia("(prefers-reduced-motion: reduce)").matches)) root.dataset.calm = "1";
calmUi(calmBtn, () => location.reload());

// Smooth scroll (off in Calm mode), wired to ScrollTrigger.
if (!prefersReducedMotion()) {
  const lenis = new Lenis({ lerp: 0.11, smoothWheel: true });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
  document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) =>
    a.addEventListener("click", (e) => { e.preventDefault(); const id = a.getAttribute("href")!;
      // sections above may grow while the scroll runs (photos, the research list): if it lands short, finish the trip
      lenis.scrollTo(id, { duration: 1.4, onComplete: () => { const el = document.querySelector(id);
        if (el && Math.abs(el.getBoundingClientRect().top) > 2) lenis.scrollTo(id, { duration: 0.5 }); } }); }));
}
const hdr = document.getElementById("hdr")!;
addEventListener("scroll", () => hdr.classList.toggle("scrolled", scrollY > 40), { passive: true });

// Stage: the heartbeat writes his name; one real lead fills the screen, then becomes the twelve-lead index.
const nameEl = document.getElementById("name")!;
nameEl.setAttribute("aria-label", nameEl.textContent!.replace(/\s+/g, " ").trim());
const words: HTMLElement[] = [];
nameEl.querySelectorAll<HTMLElement>(".l1, .l2").forEach((line) => {
  line.setAttribute("aria-hidden", "true");
  line.innerHTML = line.textContent!.split(" ").map((w) => `<span class="word">${[...w].map((c) => `<span class="ch">${c}</span>`).join("")}</span>`).join(" ");
  words.push(...line.querySelectorAll<HTMLElement>(".word"));
});
nameEl.classList.add("split"); // CSS keeps the unsplit name hidden, so it never paints whole and then wipes
let nextWord = 0;
const inkNextWord = () => { const w = words[nextWord++]; if (!w) return;
  w.querySelectorAll<HTMLSpanElement>(".ch").forEach((c, i) => setTimeout(() => c.classList.add("in"), i * 55)); };
if (prefersReducedMotion()) nameEl.querySelectorAll(".ch").forEach((c) => c.classList.add("in"));
setTimeout(() => { while (nextWord < words.length) inkNextWord(); }, 3600);

(async () => {
  const g12 = document.getElementById("g12")!;
  const cells = [...g12.querySelectorAll<HTMLElement>(".cell:not(.rhythm)")], rhythm = g12.querySelector<HTMLElement>(".cell.rhythm");
  const common = { grid: g12, cells, rhythm, calm: prefersReducedMotion };
  const stage = new Stage({ ...common, canvas: document.getElementById("stage") as HTMLCanvasElement, fixedP: 0 });
  const sheet = new Stage({ ...common, canvas: document.getElementById("index-canvas") as HTMLCanvasElement, fixedP: 1 });
  const hr = [document.getElementById("hr")!, document.getElementById("hrbig")!], dots = [document.getElementById("beatdot")!, document.getElementById("vdot")!];
  const status = document.getElementById("status")!;
  let locked = 0;
  stage.onHR = (v) => { locked = performance.now() + 1700; hr.forEach((e) => (e.textContent = "--")); status.textContent = "Acquiring…"; status.classList.add("wait");
    setTimeout(() => { hr.forEach((e) => (e.textContent = String(v))); status.textContent = "Locked · real recording"; status.classList.remove("wait"); }, prefersReducedMotion() ? 0 : 1700); };
  stage.onBeat = () => { if (performance.now() < locked) return; inkNextWord(); dots.forEach((d) => { d.classList.add("on"); setTimeout(() => d.classList.remove("on"), 90); }); };
  [...cells, rhythm!].forEach((c, i) => { c.addEventListener("pointerenter", () => (sheet.hover = i)); c.addEventListener("pointerleave", () => (sheet.hover = -1));
    c.addEventListener("focus", () => (sheet.hover = i)); c.addEventListener("blur", () => (sheet.hover = -1)); });
  await Promise.all([stage.init(), sheet.init()]);
  const idx = document.querySelector<HTMLElement>(".index-sec")!;
  if (prefersReducedMotion()) idx.classList.add("in");
  else new IntersectionObserver(([e], io) => { if (e.isIntersecting) { idx.classList.add("in"); io.disconnect(); } }, { threshold: 0.35 }).observe(idx);
  let cond: Condition = "norm", lead = "II";
  const ctl = document.querySelector(".trace-ctl")!;
  ctl.querySelectorAll<HTMLButtonElement>("button").forEach((b) => b.addEventListener("click", () => {
    if (b.dataset.cond) cond = b.dataset.cond as Condition; if (b.dataset.lead) lead = b.dataset.lead;
    ctl.querySelectorAll<HTMLButtonElement>("button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.cond === cond || x.dataset.lead === lead)));
    stage.set(cond, lead); sheet.set(cond, "II");
  }));
})();

initTeaching();
initResearch();
// The life timeline pins after its ECG loads; it now sits above the research and lesson sections,
// so re-sort every trigger into page order and recompute positions once its pin exists.
// (ScrollTrigger.sort() alone orders by creation, not by page position, so sort by document order explicitly.)
const pageOrder = (a: ScrollTrigger, b: ScrollTrigger) => {
  const ea = (a.pin || a.trigger) as Element | undefined, eb = (b.pin || b.trigger) as Element | undefined;
  if (!ea || !eb || ea === eb) return 0;
  return ea.compareDocumentPosition(eb) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
};
const remeasure = () => { ScrollTrigger.sort(pageOrder); ScrollTrigger.refresh(); };
initLife().then(remeasure);
// Sections above the lessons grow after load (research list, photos), which would leave the lesson triggers
// pointing at stale positions. Re-measure whenever the page height really changes.
let lastH = 0, rt = 0;
new ResizeObserver(() => { const h = document.body.scrollHeight; if (Math.abs(h - lastH) < 2) return; lastH = h;
  clearTimeout(rt); rt = window.setTimeout(remeasure, 250); }).observe(document.querySelector("main")!);
(async () => { // footer: a calm closing rhythm strip
  const c = document.getElementById("foot-trace") as HTMLCanvasElement | null; if (!c) return;
  const rec = seamlessLoop(await loadEcg("norm")), mm = parseFloat(getComputedStyle(root).getPropertyValue("--mm")) || 4;
  new EcgSweep(c, { signal: rec.leads.II, fs: rec.fs, pxPerMm: mm, color: "#15161a", width: 1.8, headColor: "#d1122b", mode: "paper", baseline: 0.62 });
})();
