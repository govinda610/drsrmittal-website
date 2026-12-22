// U-wave lesson, fig. 5: counts from the abstract of Gerson 1979 (ref 5). Every number is measured; no sensitivity is drawn because none can be computed.
import { useState } from "react";
import { Shell, Seg, Read, INK, RED, GREY } from "./ui";
import { T } from "./exkit";

const W = 470, X0 = 30, k = (n: number) => (n / 248) * W;
const pc = (a: number, b: number) => `${((100 * a) / b).toFixed(1)}%`;
export default function ExU05Funnel() {
  const [step, setStep] = useState(1), [pct, setPct] = useState(true);
  const num = (a: number, b: number, of: string) => (pct ? `${pc(a, b)} of ${of}` : `${a} of ${b}`);
  const row = (i: number) => 30 + i * 78;
  const hit = (i: number) => () => setStep(i === step - 1 ? Math.min(4, step + 1) : i + 1);
  const rows = [
    { y: row(0), segs: [[248, INK]], label: "All patients", sub: pct ? "248" : "" },
    { y: row(1), segs: [[36, RED]], label: "Exercise-induced U inversion", sub: pct ? `36 (${pc(36, 248)})` : "36" },
    { y: row(2), segs: [[35, INK], [1, GREY]], label: "Stenosis 75% or more", sub: pct ? `35 = ${pc(35, 36)} of the 36; 1 without` : "35 of the 36; 1 without" },
    { y: row(3), segs: [[24, RED], [9, INK]], label: "Proximal LAD or left main: 33", sub: pct ? `${pc(33, 36)} of the 36; 24 had no anterior infarct (${pc(24, 33)} of the 33)` : "33 of the 36; 24 had no anterior infarct on the ECG" },
  ];
  return (
    <Shell
      controls={<>
        <Seg label="Step down the funnel" value={String(step)} options={[["1", "All"], ["2", "Inversion"], ["3", "Stenosis"], ["4", "LAD or LM"]]} onChange={(v) => setStep(+v)} />
        <Seg label="Show" value={pct ? "p" : "n"} options={[["p", "Percentages"], ["n", "People"]]} onChange={(v) => setPct(v === "p")} />
      </>}
      readouts={<>
        <Read label="Inversion in persons without significant CAD" value={num(1, 82, "82")} />
        <Read label="Inversion in all patients" value={num(36, 248, "248")} />
        <p className="fx-note">All counts (248, 36, 35, 33, 24, 82, 1) are from the abstract of ref 5. Sensitivity cannot be computed: the abstract gives no count of all patients with LAD disease, so none is shown.</p>
      </>}>
      <svg className="ex" viewBox="0 0 560 440" role="img" aria-label="Funnel from 248 patients to 24 with proximal LAD or left main disease and no anterior infarct">
        {rows.slice(0, step).map((r, i) => { let x = X0; const w0 = i ? k([248, 36, 35, 33][i - 1]) : 0, w1 = k([248, 36, 35, 33][i]);
          return <g key={i} role="button" tabIndex={0} aria-label={r.label} style={{ cursor: "pointer" }} onClick={hit(i)} onKeyDown={(e) => e.key === "Enter" && hit(i)()}>
            {i > 0 && <path d={`M${X0} ${r.y - 40}H${X0 + w0}L${X0 + w1} ${r.y}H${X0}Z`} fill="rgba(21,22,26,.07)" />}
            {r.segs.map(([n, c], j) => { const w = Math.max(3, k(n as number)), xx = x; x += k(n as number); return <rect key={j} x={xx} y={r.y} width={w} height="36" fill={c as string} stroke={INK} strokeWidth="2.4" />; })}
            {i === 0 && <T x={X0 + 12} y={r.y + 25} s={18} w={700} c="#fff">{r.label}: 248</T>}
            {i > 0 && <><T x={X0 + k(rows[i].segs.reduce((a, s) => a + (s[0] as number), 0)) + 14} y={r.y + 16} s={17} w={700}>{r.label}</T>{r.sub.split("; ").map((ln, j) => <T key={j} x={X0 + k(rows[i].segs.reduce((a, s) => a + (s[0] as number), 0)) + 14} y={r.y + 38 + j * 19} s={15} c={i === 3 || i === 1 ? RED : GREY}>{ln}</T>)}</>}
          </g>; })}
        <path d="M30 378H530" stroke={GREY} strokeDasharray="4 6" /><T x="30" y="400" s={15} c={GREY}>Comparison: no significant coronary disease</T>
        <rect x={X0} y="408" width={k(82)} height="22" fill="none" stroke={INK} strokeWidth="2.4" /><rect x={X0} y="408" width="3" height="22" fill={RED} />
        <T x={X0 + k(82) + 12} y="425" s={16}>{pct ? `82; 1 had inversion (${pc(1, 82)})` : "82; 1 had inversion"}</T>
      </svg>
    </Shell>
  );
}
