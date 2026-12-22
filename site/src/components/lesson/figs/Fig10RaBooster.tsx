// Fig. 10: right atrial W and M patterns and the RV dip-and-plateau. Wave SHAPES are schematic. Numbers are the group means of ref 14:
// W group RV peak 29.6, cardiac output 3.4; M group 25.5 and 2.9; RV end-diastolic pressure 13.7 mm Hg (16 patients).
import { useState } from "react";
import { Shell, Seg, Slider, Read, INK, RED, GREY } from "./ui";
import { T, gs, calm, useClock } from "./exkit";

const X0 = 74, PXS = 140, SEC = 3.8, RR = 0.86;
const W_ = { A: 1.0, X: -0.95, V: 0.5, Y: -0.2, m: 0.5 }, M_ = { A: 0.3, X: -0.3, V: 0.8, Y: -0.65, m: 0.4 };
const beatT = (k: number, af: boolean) => k * RR + (af ? 0.14 * RR * Math.sin(k * k * 1.3 + 1) : 0);
/** right atrial pressure, relative units */
function ra(t: number, p: typeof W_, af: boolean) {
  let v = p.m;
  for (let k = Math.floor(t / RR) - 1; k <= Math.floor(t / RR) + 2; k++) {
    const u = t - beatT(k, af);
    v += (af ? 0 : p.A * gs(u, 0.12, 0.035, 1)) + p.X * gs(u, af ? 0.3 : 0.3, 0.05, af ? 0.35 : 1) + p.V * gs(u, 0.52, 0.065, 1) + p.Y * gs(u, 0.74, 0.06, 1);
  }
  return v;
}
/** RV pressure in mm Hg: starts from the end-diastolic pressure, systolic bell, early-diastolic dip, then plateau at `edp` */
const sg = (x: number) => 1 / (1 + Math.exp(-x));
function rv(t: number, peak: number, edp: number, af: boolean) {
  let kk = Math.floor(t / RR); while (beatT(kk, af) > t) kk--; while (beatT(kk + 1, af) <= t) kk++;
  const u = (t - beatT(kk, af)) / (beatT(kk + 1, af) - beatT(kk, af));
  const dip = sg((u - 0.36) / 0.02) * Math.exp(-Math.max(0, u - 0.36) / 0.13);
  return edp * (1 - dip) + (peak - edp) * Math.exp(-(((u - 0.2) / 0.09) ** 2));
}
const path = (f: (t: number) => number, y0: number, k: number, t0: number) => {
  let d = ""; for (let i = 0; i <= SEC * 100; i++) { const t = t0 + i / 100; d += `${i ? "L" : "M"}${(X0 + (i / 100) * PXS).toFixed(1)} ${(y0 - f(t) * k).toFixed(1)}`; } return d;
};
export default function Fig10() {
  const [isch, setIsch] = useState(false), [af, setAf] = useState(false), [s, setS] = useState(1);
  const t0 = useClock(!calm()), p = isch ? M_ : W_, peak = isch ? 25.5 : 29.6, edp = 2 + s * 11.7;
  const kA = 56, yA = 196, yR = 566, kR = 7.2;                                   // px per unit / per mm Hg
  const kb = Math.floor((t0 + 1.4) / RR), c = [kb - 1, kb, kb + 1].map((k) => ({ k, x: X0 + (beatT(k, af) - t0) * PXS })).find((b) => b.x > X0 + 90 && b.x < X0 + 330);
  const lab = (u: number, txt: string, dy: number) => c && <T key={txt} x={c.x + u * PXS} y={yA - ra(beatT(c.k, af) + u, p, af) * kA + dy} s={22} w={700} a="middle" c={RED}>{txt}</T>;
  return (
    <Shell schematic
      controls={<>
        <Seg label="Right atrium" value={isch ? "m" : "w"} options={[["w", "Atrium not injured"], ["m", "Atrium ischemic (proximal occlusion)"]]} onChange={(v) => setIsch(v === "m")} />
        <Seg label="Rhythm" value={af ? "af" : "sr"} options={[["sr", "Sinus"], ["af", "Atrial fibrillation"]]} onChange={(v) => setAf(v === "af")} />
        <Slider label="RV end-diastolic pressure" value={s} min={0} max={1} step={0.05} onChange={setS} show={s >= 1 ? "13.7 mm Hg" : s <= 0 ? "normal" : "rising"} />
      </>}
      readouts={<>
        <Read label="Pattern" value={af ? "no A wave (AF)" : isch ? "M pattern" : "W pattern"} tone="red" />
        <Read label="RV peak pressure" value={<>{peak} mm Hg <small>{isch ? "vs 29.6 in W" : "vs 25.5 in M"}</small></>} />
        <Read label="Cardiac output" value={<>{isch ? 2.9 : 3.4} l/min <small>{isch ? "vs 3.4 in W" : "vs 2.9 in M"}</small></>} />
        <p className="fx-note">Group means of 8 patients each (ref 14): W pattern {"29.6 mm Hg, 3.4 l/min"}; M pattern 25.5 mm Hg, 2.9 l/min. RV end-diastolic pressure 13.7 mm Hg in all 16, with the dip and plateau (the square-root sign) <span className="cite">(14)</span>. {af ? "In atrial fibrillation the atrial kick is lost; the W group was improved dramatically by restoring a physiological rhythm. " : ""}Wave shapes are schematic.</p>
      </>}>
      <svg className="ex" viewBox="0 0 640 640" role="img" aria-label={`Right atrial tracing, ${isch ? "M" : "W"} pattern, and RV pressure tracing.`}>
        <clipPath id="c10"><rect x={X0} y="0" width={SEC * PXS} height="640" /></clipPath>
        <T x="8" y="46" s={22} w={700} f="Brygada 1918, serif">Right atrium (RA)</T>
        <path d={`M${X0} 40 V${yA + 56} H${X0 + SEC * PXS}`} stroke={INK} strokeWidth="2" fill="none" />
        <path d={path((t) => ra(t, p, af), yA, kA, t0)} fill="none" stroke={INK} strokeWidth="3.6" strokeLinejoin="round" clipPath="url(#c10)" />
        {!af && lab(0.12, "A", -16)}{lab(0.3, "X", 30)}{lab(0.52, "V", -16)}{lab(0.74, "Y", 30)}
        <T x="8" y="300" s={22} w={700} f="Brygada 1918, serif">Right ventricle (RV)</T>
        {[0, 10, 20, 30].map((v) => <g key={v}><path d={`M${X0} ${yR - v * kR} H${X0 + SEC * PXS}`} stroke={GREY} strokeWidth="1" strokeDasharray="2 6" /><T x={X0 - 8} y={yR - v * kR + 6} s={17} a="end" c={GREY}>{v}</T></g>)}
        <T x={X0 + 6} y="340" s={16} c={GREY}>mm Hg</T>
        <path d={path((t) => rv(t, peak, edp, af), yR, kR, t0)} fill="none" stroke={RED} strokeWidth="3.6" strokeLinejoin="round" clipPath="url(#c10)" />
        <T x={X0 + SEC * PXS} y="610" s={19} a="end" w={700}>{s > 0.55 ? "dip and plateau (square-root sign)" : "normal diastole: low and flat"}</T>
        <T x="8" y="634" s={16} c={GREY}>schematic shapes; RV scale: ref 14</T>
      </svg>
    </Shell>
  );
}
