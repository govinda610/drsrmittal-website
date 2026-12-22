// Any <canvas data-live="record:lead"> becomes a live sweep of a real recording.
import { loadEcg, seamlessLoop } from "../../lib/ecg";
import { EcgSweep } from "../../lib/ecgSweep";
for (const c of document.querySelectorAll<HTMLCanvasElement>("canvas[data-live]")) {
  const [rec, lead] = c.dataset.live!.split(":");
  loadEcg(rec as "imi" | "norm").then((r) => { const L = seamlessLoop(r, lead);
    new EcgSweep(c, { signal: L.leads[lead], fs: L.fs, pxPerMm: Math.min(9, Math.max(6, c.clientWidth / 70)), color: "#d1122b", width: 4, mode: "monitor", baseline: 0.55 }); });
}
