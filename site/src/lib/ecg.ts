// Real ECG playback at clinical calibration. Data: PTB-XL (PhysioNet, CC BY 4.0), 250 Hz, mV.
export type EcgRecord = { source: string; fs: number; units: string; leads: Record<string, number[]> };
const cache = new Map<string, Promise<EcgRecord>>();

export function loadEcg(name: "norm" | "imi"): Promise<EcgRecord> {
  if (!cache.has(name)) cache.set(name, fetch(`/ecg/${name}.json`).then((r) => r.json()));
  return cache.get(name)!;
}

/** Indices of R peaks in a lead (simple slope + threshold detector, good enough for clean records). */
export function rPeaks(sig: number[], fs: number): number[] {
  const max = Math.max(...sig.map(Math.abs));
  const thr = 0.55 * max, refractory = Math.round(0.3 * fs), out: number[] = [];
  for (let i = 1; i < sig.length - 1; i++) {
    if (Math.abs(sig[i]) > thr && Math.abs(sig[i]) >= Math.abs(sig[i - 1]) && Math.abs(sig[i]) >= Math.abs(sig[i + 1])) {
      if (!out.length || i - out[out.length - 1] > refractory) out.push(i);
    }
  }
  return out;
}

/** Cut a seamless loop: from 0.35 s before the first R to 0.35 s before the last R (same rhythm phase). */
export function seamlessLoop(rec: EcgRecord, refLead = "II"): { fs: number; leads: Record<string, number[]> } {
  const fs = rec.fs, pk = rPeaks(rec.leads[refLead], fs), pre = Math.round(0.35 * fs);
  const a = Math.max(0, pk[0] - pre), b = Math.max(a + fs, pk[pk.length - 1] - pre);
  const leads: Record<string, number[]> = {};
  for (const [k, v] of Object.entries(rec.leads)) {
    const seg = v.slice(a, b), base = median(seg);
    leads[k] = seg.map((x) => x - base); // remove baseline offset so loops join on the isoelectric line
  }
  return { fs, leads };
}

function median(a: number[]) { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; }

export const prefersReducedMotion = () =>
  typeof matchMedia !== "undefined" && (matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.calm === "1");
