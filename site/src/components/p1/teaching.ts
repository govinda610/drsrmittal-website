import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { prefersReducedMotion } from "../../lib/ecg";
gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

export function initTeaching() {
  const svg = document.querySelector<SVGSVGElement>(".teach .pen");
  const stage = document.querySelector<HTMLElement>(".teach .stage");
  const steps = [...document.querySelectorAll<HTMLElement>(".teach .step")];
  if (!svg || !stage) return;
  const strokes = (sel: string) => svg.querySelectorAll<SVGPathElement>(`${sel} path`);
  const calm = prefersReducedMotion();

  // Build one timeline per step; each plays when its step reaches the centre of the screen.
  const tl: gsap.core.Timeline[] = [
    gsap.timeline({ paused: true })
      .from(strokes(".s0"), { drawSVG: 0, duration: 1.1, stagger: 0.1, ease: "power2.inOut" })
      .from(svg.querySelectorAll(".s0.lbl text"), { opacity: 0, y: 6, duration: 0.5, stagger: 0.15 }, "-=0.5"),
    gsap.timeline({ paused: true })
      .from(strokes(".s1"), { drawSVG: 0, duration: 1.4, ease: "power1.inOut" })
      .from(svg.querySelector(".occl"), { scale: 2.4, opacity: 0, transformOrigin: "286px 104px", duration: 0.5, ease: "back.out(2.5)" }),
    gsap.timeline({ paused: true })
      .from(svg.querySelector(".arrow"), { drawSVG: 0, duration: 1.0, ease: "power2.inOut" })
      .from(svg.querySelector(".arrowhead"), { opacity: 0, duration: 0.2 })
      .from(svg.querySelector(".v4r text"), { opacity: 0, duration: 0.4 })
      .from(svg.querySelector(".cx"), { drawSVG: 0, duration: 0.8, ease: "none" })
      .from(svg.querySelector(".st"), { drawSVG: 0, duration: 0.7, ease: "power1.out" }),
  ];
  if (calm) { tl.forEach((t) => t.progress(1)); steps.forEach((s) => s.classList.add("on")); return; }
  tl.forEach((t) => t.progress(0).pause());

  steps.forEach((el, i) => ScrollTrigger.create({
    trigger: el, start: "top 60%", end: "bottom 40%",
    onToggle: (self) => el.classList.toggle("on", self.isActive),
    onEnter: () => { for (let k = 0; k <= Math.min(i, 2); k++) tl[k].timeScale(k < i ? 4 : 1).play(); /* earlier steps finish fast */ },
    onEnterBack: () => { },
    onLeaveBack: () => { if (i <= 2) tl[i].reverse(); },
  }));

  // Predict-then-reveal
  const opts = document.querySelectorAll<HTMLButtonElement>(".predict .opts button");
  const ans = document.querySelector<HTMLElement>(".predict .ans")!;
  opts.forEach((b) => b.addEventListener("click", () => {
    b.classList.add(b.dataset.a === "yes" ? "right" : "wrong");
    if (b.dataset.a === "yes") { ans.hidden = false; dispatchEvent(new Event("heart:occlude")); gsap.from(ans, { opacity: 0, y: 12, duration: 0.6, ease: "power3.out" }); }
  }));
}
