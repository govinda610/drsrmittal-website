// Treadmill (Bruce protocol) engine for the exercise lessons.
// Measured values are marked; everything else is schematic, as the lesson's figure specs require.
import { loadEcg, rPeaks } from "../../../lib/ecg";

export type Stage = { key: string; label: string; mph: number; grade: number; mets: number; hr: number | null; measured: boolean; uAmp: number };
// HR means: 10 normal persons (lesson 2, ref 1). METs 4.7 / 7.1 / 10.2 for stages 1–3 (ref 8). Speed/grade: Bruce table (ref 10).
export const HR_STAGES: Stage[] = [
  { key: "S", label: "Supine", mph: 0, grade: 0, mets: 1, hr: 74.4, measured: true, uAmp: 0.06 },
  { key: "X", label: "Standing, before exercise", mph: 0, grade: 0, mets: 1.2, hr: 94.5, measured: true, uAmp: 0.05 },
  { key: "1", label: "Stage 1", mph: 1.7, grade: 10, mets: 4.7, hr: 115.7, measured: true, uAmp: 0.04 },
  { key: "2", label: "Stage 2", mph: 2.5, grade: 12, mets: 7.1, hr: 135.5, measured: true, uAmp: 0.03 },
  { key: "3", label: "Stage 3", mph: 3.4, grade: 14, mets: 10.2, hr: 161.4, measured: true, uAmp: 0.02 },
  { key: "4", label: "Stage 4", mph: 4.2, grade: 16, mets: 13, hr: null, measured: false, uAmp: 0.02 },
  { key: "P", label: "Peak", mph: 4.2, grade: 16, mets: 13, hr: null, measured: false, uAmp: 0.02 },
  ...[1, 2, 3, 5, 7].map((m) => ({ key: `R${m}`, label: `Recovery, minute ${m}`, mph: 0, grade: 0, mets: Math.max(1.3, 6 / m), hr: null, measured: false,
    uAmp: m === 1 ? 0.05 : m === 2 ? 0.07 : m === 3 ? 0.08 : 0.065 })),
];
// U-wave lesson: same engine, fewer points; amplitudes are teaching values (ref 10 gives 38–80 µV after exercise).
export const U_STAGES = HR_STAGES.filter((s) => ["S", "1", "2", "P", "R1", "R2", "R3", "R5", "R7"].includes(s.key));

/** Heart rate at a stage for a given age. Measured means up to stage 3; schematic beyond (towards 90–95% of 220 − age). */
export function hrAt(s: Stage, age: number) {
  if (s.hr) return s.hr;
  const max = 220 - age, peak = Math.max(165, 0.93 * max);
  if (s.key === "4") return Math.min(peak, 161.4 + 0.6 * (peak - 161.4));
  if (s.key === "P") return peak;
  const m = +s.key.slice(1);
  return 88 + (peak - 88) * Math.exp(-m / 1.6);                    // recovery: fast early fall, then slower
}
export const sbpAt = (s: Stage) => Math.round(120 + 10.2 * Math.min(s.mets - 1, 11) * (s.key.startsWith("R") ? 0.8 : 1)); // ref line 10.2 mm Hg/MET
export const dbpAt = (s: Stage) => Math.round(78 - Math.min(6, (s.mets - 1) * 0.6));

/** One real beat (lead II, PTB-XL normal record), median of several, as samples around the R peak. */
export type Beat = { fs: number; pre: number; v: Float32Array };
let beatP: Promise<Beat> | null = null;
export function realBeat(): Promise<Beat> {
  return (beatP ??= loadEcg("norm").then((rec) => {
    const s = rec.leads.II, fs = rec.fs, R = rPeaks(s, fs), pre = Math.round(0.26 * fs), post = Math.round(0.5 * fs);
    const beats = R.filter((r) => r - pre >= 0 && r + post < s.length).slice(0, 7);
    const v = new Float32Array(pre + post);
    for (let i = 0; i < v.length; i++) { const xs = beats.map((r) => s[r - pre + i]).sort((a, b) => a - b); v[i] = xs[xs.length >> 1]; }
    const base = (v[0] + v[1] + v[2] + v[3]) / 4; for (let i = 0; i < v.length; i++) v[i] -= base;
    return { fs, pre, v };
  }));
}

/** Signal at time t (s) of a rhythm at `hr`: real beats repeated, ST-T shortened with rate (Bazett-like), plus a schematic U. */
export function sample(b: Beat, hr: number, t: number, uAmp: number) {
  const rr = 60 / hr, kPost = Math.min(1.05, Math.max(0.55, Math.sqrt(rr / 0.85))), kPre = Math.min(1, 0.8 + 0.2 * rr);
  const tEnd = (b.v.length - b.pre) / b.fs * kPost;                 // end of T after R, in s
  let y = 0;
  const k0 = Math.floor(t / rr);
  for (let k = k0 - 2; k <= k0 + 2; k++) {
    const d = t - k * rr;                                            // time from this beat's R
    const src = d < 0 ? b.pre + (d / kPre) * b.fs : b.pre + (d / kPost) * b.fs;
    if (src >= 0 && src < b.v.length - 1) { const i = Math.floor(src), f = src - i; y += b.v[i] * (1 - f) + b.v[i + 1] * f; }
    const du = d - (tEnd + 0.09 * kPost);                            // U wave just after T
    y += uAmp * Math.exp(-(du * du) / (2 * 0.035 ** 2));
  }
  return y;
}
/** T–P interval (s): time from the end of T to the next P onset; ≤ 0 means T and P have fused. */
export function tpGap(b: Beat, hr: number) {
  const rr = 60 / hr, kPost = Math.min(1.05, Math.max(0.55, Math.sqrt(rr / 0.85))), kPre = Math.min(1, 0.8 + 0.2 * rr);
  const tEnd = ((b.v.length - b.pre) / b.fs) * kPost * 0.86, pOn = (0.22 * kPre);
  return rr - tEnd - pOn;
}
