// One React island per chapter page: finds the figure slots in the rendered lesson and fills each one
// (lazily, when it comes near the screen) through a portal. Unknown ids keep their written description.
import { lazy, Suspense, useEffect, useState, type ComponentType } from "react";
import { createPortal } from "react-dom";

const registry: Record<string, () => Promise<{ default: ComponentType<{ id: string }> }>> = {
  "fig-01-rv-lv-comparison": () => import("./figs/Fig01Crescent"),
  "fig-02-occlusion-builder": () => import("./figs/Fig02Occlusion"),
  "fig-03-heart-territory-lab": () => import("./figs/LabFigure"),
  "fig-04-v4r-placement": () => import("./figs/Fig04V4R"),
  "fig-05-v4r-time-course": () => import("./figs/Fig05TimeCourse"),
  "fig-08-pericardial-j-curve": () => import("./figs/Fig08JCurve"),
  "fig-09-interdependence-engine": () => import("./figs/Fig09Interdependence"),
  "fig-01-bruce-treadmill": () => import("./figs/FigHr01Treadmill"),
  "fig-02-u-wave-recovery-clock": () => import("./figs/FigU02Clock"),
  "fig-12-rv-starling": () => import("./figs/Fig12Starling"),
};
import { extra } from "./figs/registry-extra";
Object.assign(registry, extra);
const lazies = Object.fromEntries(Object.entries(registry).map(([k, f]) => [k, lazy(f)]));

export default function FigureHost() {
  const [live, setLive] = useState<{ id: string; stage: HTMLElement }[]>([]);
  useEffect(() => {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) {
        io.unobserve(e.target); const fig = e.target as HTMLElement, stage = fig.querySelector<HTMLElement>("[data-mount]")!;
        stage.innerHTML = ""; stage.classList.add("live"); setLive((l) => [...l, { id: fig.dataset.fig!, stage }]);
      }
    }, { rootMargin: "500px 0px" });
    document.querySelectorAll<HTMLElement>("[data-fig]").forEach((fig) => {
      if (lazies[fig.dataset.fig!]) io.observe(fig);
      else fig.querySelector(".lfig-wait")!.insertAdjacentHTML("beforeend", "<br><small>The interactive version is being drawn. The caption below describes it.</small>");
    });
    return () => io.disconnect();
  }, []);
  return <>{live.map(({ id, stage }) => { const C = lazies[id];
    return createPortal(<Suspense fallback={<p className="lfig-wait">Loading figure…</p>}><C id={id} /></Suspense>, stage, id); })}</>;
}
