// Fig. 16: 2025 ASE reference limits for RV systolic function (ref 102, table 1; grades of TAPSE, S' and FAC from section 6.2). No other numbers.
import { useState } from "react";
import { Shell, Slider, Read, INK, RED, GREY } from "./ui";
import { T } from "./exkit";

type M = { k: string; name: string; unit: string; lo: number; hi: number; step: number; cuts: number[]; mid?: boolean; dec: number };
// cuts: severe upper edge, moderate upper edge, mild upper edge (= normal limit). Severe is "x or less", normal is "above".
const MS: M[] = [
  { k: "tapse", name: "TAPSE", unit: "cm", lo: 0.5, hi: 3, step: 0.1, cuts: [1.0, 1.3, 1.7], dec: 1 },
  { k: "s", name: "S′ (tissue Doppler)", unit: "cm/s", lo: 2, hi: 16, step: 0.5, cuts: [5.0, 7.2, 9.5], dec: 1 },
  { k: "fac", name: "FAC", unit: "%", lo: 10, hi: 60, step: 1, cuts: [22, 29, 35], dec: 0 },
  { k: "fws", name: "Free-wall strain", unit: "% (absolute)", lo: 0, hi: 35, step: 1, cuts: [11, 20, 20], mid: true, dec: 0 },
];
const GR = ["Severe", "Moderate", "Mild", "Normal"], FILL = [RED, "#ea8a93", "#f6cfd2", "#fffdfb"];
const X0 = 40, W = 560;
function grade(m: M, v: number) {
  if (m.mid) return v > 20 ? 3 : v < 11 ? 0 : -1;       // strain: intermediate grades are not reproduced in the lesson
  return v <= m.cuts[0] ? 0 : v <= m.cuts[1] ? 1 : v <= m.cuts[2] ? 2 : 3;
}
export default function Fig16() {
  const [v, setV] = useState<Record<string, number>>({ tapse: 1.5, s: 8, fac: 32, fws: 16 });
  const [tr, setTr] = useState(false), [wire, setWire] = useState(false), [poor, setPoor] = useState(false);
  const g = (m: M) => grade(m, v[m.k]), tg = g(MS[0]), fg = g(MS[2]);
  const msgs: string[] = [];
  if (wire) msgs.push("Pacing wire in the RV: interference from indwelling pacemakers or catheters can make TAPSE underestimate RV function.");
  if (poor) msgs.push("Poor image quality or a misaligned M-mode cursor can make TAPSE underestimate RV function.");
  if (tr) msgs.push("Severe functional tricuspid regurgitation, with altered haemodynamics, can make TAPSE overestimate RV function.");
  const abn = tg < 3;
  return (
    <Shell
      controls={<>
        {MS.map((m) => <Slider key={m.k} label={`${m.name}, ${m.unit}`} value={v[m.k]} min={m.lo} max={m.hi} step={m.step} onChange={(x) => setV({ ...v, [m.k]: x })} show={v[m.k].toFixed(m.dec)} />)}
        {([["Severe TR", tr, setTr], ["Pacing wire in the RV", wire, setWire], ["Poor image quality", poor, setPoor]] as const).map(([n, on, set]) =>
          <label key={n} className="rvf-chk"><input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} />{n}</label>)}
      </>}
      readouts={<>
        {MS.map((m) => { const k = g(m); return <Read key={m.k} label={m.name} value={k < 0 ? "intermediate" : GR[k]} tone={k >= 0 && k < 3 ? "red" : "ink"} />; })}
        {msgs.length > 0 && <div className="fx-warn"><b>TAPSE may mislead.</b> {msgs.join(" ")} {abn ? `An abnormal TAPSE should be reported only if supported by an abnormal fractional area change or 3D ejection fraction. Here FAC is ${GR[fg].toLowerCase()}${fg < 3 ? ": it supports the finding." : ": it does not support it."}` : "A normal TAPSE here should not reassure on its own: look at FAC and 3D ejection fraction."}</div>}
        <p className="fx-note">TAPSE is not to be used alone: consider RV size and function, supportive findings and the clinical setting. Limits: 2025 ASE guideline, table 1 <span className="cite">(102)</span>. Strain between 11% and 20% is graded in the guideline table and is not reproduced here.</p>
      </>}>
      <svg className="ex" viewBox="0 0 640 650" role="img" aria-label="Four bars of ASE 2025 reference limits with the measurements marked.">
        {MS.map((m, i) => {
          const y = 34 + i * 156, X = (x: number) => X0 + ((Math.min(m.hi, Math.max(m.lo, x)) - m.lo) / (m.hi - m.lo)) * W, k = g(m);
          const edges = m.mid ? [m.lo, 11, 20, m.hi] : [m.lo, ...m.cuts, m.hi], fm = (x: number) => x.toFixed(m.dec);
          return (
            <g key={m.k}>
              <T x={X0} y={y} s={24} w={700} f="Brygada 1918, serif">{m.name} <tspan fontSize="18" fontWeight="500" fill={GREY}>{m.unit}</tspan></T>
              {edges.slice(0, -1).map((e, j) => { const gi = m.mid ? [0, -1, 3][j] : j;
                return <g key={j}><rect x={X(e)} y={y + 58} width={X(edges[j + 1]) - X(e)} height="38" fill={gi < 0 ? "none" : FILL[gi]} stroke={INK} strokeWidth="2.6" strokeDasharray={gi < 0 ? "5 5" : undefined} />
                  {X(edges[j + 1]) - X(e) > 56 && <T x={(X(e) + X(edges[j + 1])) / 2} y={y + 83} s={18} a="middle" w={700} c={gi === 0 ? "#fff" : INK}>{gi < 0 ? "not shown" : X(edges[j + 1]) - X(e) < 100 ? ["Sev", "Mod", "Mild"][gi] : GR[gi]}</T>}</g>; })}
              {(m.mid ? [11, 20] : m.cuts).map((c, j) => <T key={j} x={X(c)} y={y + 122} s={18} a="middle" w={700}>{fm(c)}</T>)}
              <path d={`M${X(v[m.k])} ${y + 54} l-11 -18 h22 z`} fill={k >= 0 && k < 3 ? RED : INK} stroke="#fff" strokeWidth="2" />
              <T x={X(v[m.k])} y={y + 32} s={21} a="middle" w={700} c={k >= 0 && k < 3 ? RED : INK} halo="#fffdfb">{fm(v[m.k])}</T>
            </g>);
        })}
      </svg>
    </Shell>
  );
}
