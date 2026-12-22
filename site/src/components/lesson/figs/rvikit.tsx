// Shared helpers for the RV-infarction figures 6, 7, 10 and 11-19: a real inferior-STEMI loop, source notes, evidence badges.
import { useEffect, useState, type ReactNode } from "react";
import { loadEcg, rPeaks } from "../../../lib/ecg";
import { INK, RED, GREY } from "./ui";

export type Loop = { fs: number; leads: Record<string, number[]>; R: number[]; st: Record<string, number> };
let loopP: Promise<Loop> | null = null;
/** Real PTB-XL inferior STEMI (public/ecg/imi.json): the regular beats before the one ectopic beat, cut as a seamless loop. */
export function useRealEcg(): Loop | null {
  const [l, setL] = useState<Loop | null>(null);
  useEffect(() => {
    loopP ??= loadEcg("imi").then((rec) => {
      const fs = rec.fs, pk = rPeaks(rec.leads.II, fs), rr = pk.slice(1).map((p, i) => p - pk[i]);
      const med = [...rr].sort((a, b) => a - b)[rr.length >> 1], bad = rr.findIndex((d) => d < 0.75 * med);
      const good = bad < 0 ? pk : pk.slice(0, bad + 1), a = good[0] - 88, b = good[good.length - 1] - 88;
      const leads: Record<string, number[]> = {}, st: Record<string, number> = {};
      const R = good.map((p) => p - a).slice(0, -1);
      for (const [k, v] of Object.entries(rec.leads)) {
        const seg = v.slice(a, b), base = [...seg].sort((x, y) => x - y)[seg.length >> 1];
        leads[k] = seg.map((x) => x - base);
        // ST measured 100 ms after the R peak, against the 50 to 15 ms before it, median of the beats; 10 mm = 1 mV
        const m = R.slice(1).map((r) => { const pre = (leads[k][r - 12] + leads[k][r - 8] + leads[k][r - 4]) / 3; return (leads[k][r + Math.round(0.1 * fs)] - pre) * 10; });
        st[k] = [...m].sort((x, y) => x - y)[m.length >> 1];
      }
      return { fs, leads, R, st };
    });
    loopP.then(setL);
  }, []);
  return l;
}

/** Evidence level badge (RCT, MA, Obs, Exp, EO): text plus fill, never colour alone. */
export const LEVELS: Record<string, { name: string; fill: string; ink: string }> = {
  RCT: { name: "Randomized trial", fill: INK, ink: "#fffdfb" },
  MA: { name: "Meta-analysis", fill: "#3a3d46", ink: "#fffdfb" },
  Obs: { name: "Observational", fill: "#fffdfb", ink: INK },
  Exp: { name: "Experimental", fill: "#fbe7e4", ink: INK },
  EO: { name: "Expert opinion", fill: "#f2f0ec", ink: "#4a4742" },
};
export function Badge({ k }: { k: string }) {
  const L = LEVELS[k];
  return <span className="rvf-badge" style={{ background: L.fill, color: L.ink }} title={L.name}>{k}</span>;
}
/** A short source note that opens under a lever or rung. */
export function Note({ children, onClose }: { children: ReactNode; onClose?: () => void }) {
  return <div className="rvf-note" role="region">{children}{onClose && <button className="rvf-x" onClick={onClose}>Close</button>}</div>;
}
export const wrapSt = (x: number, n: number) => ((x % n) + n) % n;
export { RED };
/** Reference numbers as links to the lesson's reference list, e.g. "73, 75". */
export function RefLinks({ refs }: { refs: string }) {
  const ns = refs.split(",").map((x) => x.trim());
  return <span className="cite">({ns.map((n, i) => <span key={n}>{i ? ", " : ""}<a href={`../10-references/#ref-${n}`} data-ref={n}>{n}</a></span>)})</span>;
}
