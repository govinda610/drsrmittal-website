// Fig. 7: how the right-sided signal is masked or imitated. Traces are SYNTHETIC, constructed from the published description
// of refs 48 (posterior LV infarction masks), 52 (RBBB: concordant T waves) and 49 (slurred R wave in V4R and aVR).
import { useState } from "react";
import { Shell, Seg, Read, INK, RED, GREY } from "./ui";
import { T, Paper, gs, sig, calm, useClock } from "./exkit";

const MM = 7.2, X0 = 84, SEC = 3, PXS = 25 * MM, RR = 0.85;
type Lead = "V1" | "V3R" | "V4R" | "AVR";
const DIR: Record<Lead, [number, number]> = { V1: [-0.25, 0.97], V3R: [-0.8, 0.6], V4R: [-0.95, 0.3], AVR: [-0.5, 0.0] }; // transverse plane: x to the patient's left, y anterior
const RV: [number, number] = [-0.85, 0.5 * 1], POST: [number, number] = [0.85, -0.5];
type P = { st: number; t: number; rbbb: boolean; slur: number; aVR?: boolean };
/** one synthetic complex, mV, tb seconds after the R peak */
function cplx(tb: number, p: P) {
  const w = sig((tb - (p.rbbb ? 0.1 : 0.06)) / 0.012) * (1 - sig((tb - 0.34) / 0.03));
  let v = gs(tb, -0.18, 0.03, 0.07) + (p.st / 10) * w + gs(tb, 0.27, 0.07, p.t / 10);
  if (p.aVR) v += gs(tb, -0.012, 0.01, 0.12) - gs(tb, 0.02, 0.014, 0.6);       // aVR: mostly negative QRS
  else if (p.rbbb) v += gs(tb, -0.015, 0.01, 0.15) + gs(tb, 0.02, 0.012, -0.55) + gs(tb, 0.085, 0.022, 0.6);  // rSR'
  else v += gs(tb, -0.012, 0.008, 0.14) + gs(tb, 0.02, 0.012, -0.7);                                         // rS
  if (p.slur) v += gs(tb, -0.045, 0.016, p.slur * 0.38);                                                      // ledge on the upstroke
  return v;
}
const beats = (t: number, p: P) => { const k = Math.round(t / RR); return cplx(t - k * RR, p) + cplx(t - (k - 1) * RR, p) + cplx(t - (k + 1) * RR, p); };
const dot = (a: [number, number], b: [number, number]) => a[0] * b[0] + a[1] * b[1];
const strip = (f: (t: number) => number, y: number, t0: number) => {
  let d = ""; for (let i = 0; i <= SEC * 125; i++) { const t = t0 + i / 125; d += `${i ? "L" : "M"}${(X0 + (i / 125) * PXS).toFixed(1)} ${(y - f(t) * 10 * MM).toFixed(1)}`; } return d;
};
export default function Fig07() {
  const [panel, setPanel] = useState<"a" | "b" | "c">("a"), [post, setPost] = useState(false), [rbbb, setRbbb] = useState(false), [rv, setRv] = useState(true);
  const t0 = useClock(!calm()) * 1, leads: Lead[] = panel === "c" ? ["V3R", "V4R", "AVR"] : ["V1", "V3R", "V4R"];
  const sum: [number, number] = [(rv ? RV[0] : 0) + (post ? POST[0] * 0.92 : 0), (rv ? RV[1] : 0) + (post ? POST[1] * 0.92 : 0)];
  const par = (l: Lead): P => {
    const st = l === "AVR" ? 0 : Math.max(0, dot(sum, DIR[l]) * 2.4), up = st > 0.8;
    const useRbbb = rbbb && panel === "b" && l !== "AVR";
    return { st, rbbb: useRbbb, aVR: l === "AVR", t: l === "AVR" ? -2 : useRbbb ? (up ? 4 : -3) : 1.5 + 0.4 * st, slur: panel === "c" && rv && post && l !== "V3R" ? 1 : 0 };
  };
  const ghost = (l: Lead): P => ({ st: 0, rbbb: rbbb && panel === "b" && l !== "AVR", aVR: l === "AVR", t: l === "AVR" ? -2 : rbbb && panel === "b" ? -3 : 1.5, slur: 0 });
  const Y = [100, 212, 324], name = (l: Lead) => l === "AVR" ? "aVR" : l;
  const cx = 250, cy = 548, a = 120, b = 108;
  const vec = (v: [number, number], k: number, col: string, dash?: string) => <path d={`M${cx} ${cy} l${v[0] * k} ${-v[1] * k}`} stroke={col} strokeWidth="5" strokeDasharray={dash} markerEnd={`url(#m${col === RED ? "r" : "k"})`} />;
  const st = (l: Lead) => par(l).st, concord = rbbb && panel === "b" && st("V4R") > 0.8;
  return (
    <Shell schematic
      controls={<>
        <Seg label="Panel" value={panel} options={[["a", "(a) Posterior LV"], ["b", "(b) RBBB"], ["c", "(c) R-wave slurring"]]} onChange={setPanel} />
        <label className="rvf-chk"><input type="checkbox" checked={rv} onChange={(e) => setRv(e.target.checked)} />RV injury present</label>
        <label className="rvf-chk"><input type="checkbox" checked={post} onChange={(e) => setPost(e.target.checked)} />Add true posterior LV infarction</label>
        <label className="rvf-chk"><input type="checkbox" checked={rbbb} onChange={(e) => setRbbb(e.target.checked)} />Add right bundle branch block</label>
      </>}
      readouts={<>
        {panel !== "c" && leads.map((l) => <Read key={l} label={`ST in ${name(l)} (schematic)`} value={`${st(l).toFixed(1)} mm`} tone={st(l) > 1 ? "red" : "ink"} />)}
        {panel === "a" && <p className="fx-note">{post && rv ? "The posterior injury vector opposes the RV vector. The two add to almost nothing, so the right-sided ST elevation is lost." : "RV injury alone: the vector points to the right and forwards, towards V3R and V4R."} <span className="cite">(48)</span></p>}
        {panel === "b" && <p className="fx-note">{rbbb ? (concord ? "RBBB with RV infarction: the T waves in the right-sided leads turn upright, concordant with the terminal R′." : "RBBB alone: the T waves are inverted, opposite to the terminal R′.") : "Add RBBB to see the T waves."} <span className="cite">(52)</span></p>}
        {panel === "c" && <p className="fx-note">With true posterior infarction the usual criteria fail. Slurring of the R wave in V4R or aVR diagnosed RV involvement with sensitivity 70% and specificity 94% <span className="cite">(49)</span>. Tick the posterior box to see the slur.</p>}
        <p className="fx-note"><b>Constructed from the published description.</b> The traces are synthetic, not patient recordings.</p>
      </>}>
      <svg className="ex" viewBox="0 0 640 700" role="img" aria-label={`Panel ${panel}: leads ${leads.join(", ")}, synthetic.`}>
        <defs>{[["r", RED], ["k", INK]].map(([i, c]) => <marker key={i} id={`m${i}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="16" markerHeight="16" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L10 5L0 10z" fill={c} /></marker>)}</defs>
        <Paper x={X0} y={20} w={SEC * PXS} h={360} mm={MM} />
        {leads.map((l, i) => (
          <g key={l}>
            <T x="8" y={Y[i] + 8} s={26} w={700} f="Brygada 1918, serif">{name(l)}</T>
            <path d={strip((t) => beats(t, ghost(l)), Y[i], t0)} fill="none" stroke={GREY} strokeWidth="2.4" strokeDasharray="5 5" />
            <path d={strip((t) => beats(t, par(l)), Y[i], t0)} fill="none" stroke={st(l) > 1 || par(l).slur ? RED : INK} strokeWidth="3.4" strokeLinejoin="round" />
          </g>
        ))}
        <T x={X0 + 4} y="402" s={17} c={GREY}>grey dashed: before the infarct</T>
        {panel === "a" ? <g>
          <ellipse cx={cx} cy={cy} rx={a} ry={b} fill="none" stroke={INK} strokeWidth="3" />
          <circle cx={cx} cy={cy} r="38" fill="#fbe7e4" stroke={INK} strokeWidth="2.4" />
          <T x={cx - 62} y={cy - 40} s={20} w={700} f="Brygada 1918, serif" a="middle">RV</T><T x={cx + 52} y={cy + 6} s={20} w={700} f="Brygada 1918, serif">LV</T>
          {leads.map((l) => <g key={l}><circle cx={cx + DIR[l][0] * a} cy={cy - DIR[l][1] * b} r="7" fill={INK} /><T x={cx + DIR[l][0] * (a + 14) - (DIR[l][0] < -0.5 ? 60 : 0)} y={cy - DIR[l][1] * (b + 14)} s={18} w={700}>{name(l)}</T></g>)}
          {rv && vec(RV, 72, RED)}{post && vec(POST, 72, GREY)}{rv && post && vec(sum, 72, INK, "7 6")}
          {rv && <T x="396" y="470" s={18} w={700} c={RED}>RV vector</T>}{post && <T x="396" y="498" s={18} w={700} c={GREY}>posterior vector</T>}{rv && post && <T x="396" y="526" s={18} w={700}>sum (dashed)</T>}
          <T x="396" y="570" s={16} c={GREY}>top view of the chest</T>
        </g> : <g>
          {(panel === "b" ? ["Pre-existing RBBB: T wave inverted,", "opposite to the terminal R′.", "Add RV infarction: T upright,", "concordant. (52)"] : ["Look at the upstroke of the R wave:", "a ledge, or slur, in V4R and aVR", "marks RV involvement when the", "posterior wall is also infarcted. (49)"]).map((s, i) => <T key={i} x="90" y={450 + i * 34} s={19}>{s}</T>)}
        </g>}
        <T x="320" y="684" s={18} a="middle" c={RED} w={700}>constructed from the published description</T>
      </svg>
    </Shell>
  );
}
