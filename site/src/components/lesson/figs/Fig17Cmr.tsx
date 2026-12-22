// Fig. 17: imaging layers on a short-axis cardiac MR slice (2D, with a slice-level slider in place of a 3D clipping plane).
// Numbers are from ref 18 (242 patients with reperfused STEMI, RV oedema 51%, RV late enhancement 31% at 1 week, enhancement 10% at 4 months) and ref 10 (MVO 67% against 39%).
// Layer SHAPES are illustrative.
import { useState } from "react";
import { Shell, Slider, Read, INK, RED, GREY } from "./ui";
import { T } from "./exkit";

const CX = 385, CY = 270, rad = (d: number) => (d * Math.PI) / 180;
const pt = (c: number[], r: number, a: number) => [c[0] + r * Math.cos(rad(a)), c[1] + r * Math.sin(rad(a))];
/** polygon between two arcs (same centre), from angle a0 to a1 */
function sector(c: number[], r0: number, r1: number, a0: number, a1: number) {
  const n = 28, o: string[] = [];
  for (let i = 0; i <= n; i++) o.push(pt(c, r1, a0 + ((a1 - a0) * i) / n).map((v) => v.toFixed(1)).join(" "));
  for (let i = n; i >= 0; i--) o.push(pt(c, r0, a0 + ((a1 - a0) * i) / n).map((v) => v.toFixed(1)).join(" "));
  return "M" + o.join("L") + "Z";
}
const DOTS = (n: number, col: string) => (
  <svg viewBox="0 0 120 120" style={{ width: 120, flex: "none" }} aria-hidden>
    {Array.from({ length: 100 }, (_, i) => <circle key={i} cx={6 + (i % 10) * 12} cy={6 + Math.floor(i / 10) * 12} r="4.4" fill={i < n ? col : "none"} stroke={INK} strokeWidth="1.4" />)}
  </svg>
);
export default function Fig17() {
  const [f, setF] = useState(0), [slice, setSlice] = useState(0.35), [e, setE] = useState(true), [g, setG] = useState(true), [m, setM] = useState(true);
  const Rin = 82 - 30 * slice, Rout = 150 - 28 * slice, ext = 1 - 0.25 * slice, rvS = 1 - 0.5 * slice;
  const oe = 1 - 0.88 * f, le = 1 - 0.6 * f, lv = [CX, CY], rvc = [CX - 74, CY + 12];
  const wk = f < 0.02, mo = f > 0.98, rvO = [CX - 74, CY + 12], RO = Rout + 34 * rvS;
  const hw = (half: number, k: number) => half * ext * k;                       // half-width in degrees of a layer
  return (
    <Shell schematic
      controls={<>
        <Slider label="Time after the infarct" value={f} min={0} max={1} step={0.02} onChange={setF} show={wk ? "1 week" : mo ? "4 months" : "between scans"} />
        <Slider label="Slice level" value={slice} min={0} max={1} step={0.02} onChange={setSlice} show={slice < 0.25 ? "base" : slice > 0.75 ? "apex" : "mid"} />
        {([["Oedema (E)", e, setE], ["Late enhancement (LGE)", g, setG], ["Microvascular obstruction (MVO)", m, setM]] as const).map(([n, on, set]) =>
          <label key={n} className="rvf-chk"><input type="checkbox" checked={on} onChange={(ev) => set(ev.target.checked)} />{n}</label>)}
      </>}
      readouts={<>
        {wk && <><Read label="RV oedema, 1 week" value="51% of patients" /><Read label="RV enhancement, 1 week" value="31% of patients" tone="red" /></>}
        {mo && <Read label="RV enhancement, 4 months" value="10% of patients" tone="red" />}
        {!wk && !mo && <p className="fx-note">No scan between 1 week and 4 months: the drawing is interpolated. Move to either end for the measured values.</p>}
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
          {wk && <div style={{ maxWidth: 150 }}>{DOTS(51, "#f2b8bd")}<p className="fx-note">oedema, per 100 patients</p></div>}
          {(wk || mo) && <div style={{ maxWidth: 150 }}>{DOTS(wk ? 31 : 10, INK)}<p className="fx-note">enhancement, per 100 patients</p></div>}
        </div>
        <p className="fx-note">MVO: in 291 patients with RCA infarction, 67% of those with permanent RV infarction had microvascular obstruction against 39% of the rest <span className="cite">(10)</span>. Percentages above: 242 patients with reperfused STEMI scanned at 1 week and 4 months <span className="cite">(18)</span>.</p>
      </>}>
      <svg className="ex" viewBox="0 0 640 560" role="img" aria-label={`Short-axis cardiac MR, ${wk ? "1 week" : mo ? "4 months" : "between scans"}, with oedema, enhancement and microvascular obstruction layers.`}>
        <defs><pattern id="h17" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><rect width="9" height="9" fill="#f7d3d6" /><path d="M0 0V9" stroke="#d1122b" strokeWidth="2" /></pattern></defs>
        <T x="12" y="30" s={22} w={700} f="Brygada 1918, serif">Short axis, both ventricles</T>
        <circle cx={rvO[0]} cy={rvO[1]} r={RO} fill="#fffdfb" stroke={INK} strokeWidth="3.4" />
        <path d={sector(rvO, RO - 14, RO, 100, 260)} fill="#f2d6d0" stroke={INK} strokeWidth="1.6" />
        {e && <path d={sector(rvO, RO - 14, RO, 100, 100 + hw(110, oe))} fill="url(#h17)" stroke={RED} strokeWidth="2" />}
        {g && <path d={sector(rvO, RO - 14, RO - 3, 100, 100 + hw(52, le))} fill={INK} />}
        <circle cx={CX} cy={CY} r={Rout} fill="#f2d6d0" stroke={INK} strokeWidth="3.4" />
        {e && <path d={sector(lv, Rin, Rout, 105 - hw(78, oe), 105 + hw(78, oe))} fill="url(#h17)" stroke={RED} strokeWidth="2" />}
        {g && <path d={sector(lv, Rin, Rin + (Rout - Rin) * (0.45 + 0.45 * le), 105 - hw(40, le), 105 + hw(40, le))} fill={INK} />}
        {m && <path d={sector(lv, Rin, Rin + 11, 105 - hw(16, le), 105 + hw(16, le))} fill="#fffdfb" stroke={RED} strokeWidth="2.6" opacity={1 - f} />}
        <circle cx={CX} cy={CY} r={Rin} fill="#fffdfb" stroke={INK} strokeWidth="3" />
        <T x={CX} y={CY - 4} s={26} a="middle" w={700} f="Brygada 1918, serif">LV</T><T x={CX - 74 - RO + 40} y={CY - 110} s={26} a="middle" w={700} f="Brygada 1918, serif">RV</T>
        {e && <g><path d={`M${pt(lv, (Rin + Rout) / 2 + 12, 105 - hw(60, oe))} L548 440`} stroke={INK} strokeWidth="2" /><T x="552" y="450" s={26} w={700} c={RED}>E</T></g>}
        {g && <g><path d={`M${pt(lv, Rin + 14, 105 + hw(20, le))} L548 490`} stroke={INK} strokeWidth="2" /><T x="552" y="500" s={26} w={700}>LGE</T></g>}
        {m && f < 0.6 && <g><path d={`M${pt(lv, Rin + 5, 105)} L548 540`} stroke={INK} strokeWidth="2" /><T x="552" y="550" s={26} w={700} c={RED}>MVO</T></g>}
        <T x="12" y="548" s={18} c={GREY}>layer shapes illustrative</T>
      </svg>
    </Shell>
  );
}
