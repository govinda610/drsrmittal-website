// Fig. 19: survival by hemodynamic class (ref 78) and survival after the first year (ref 124). Only the numbers printed in the lesson are used.
import { useState } from "react";
import { Shell, Seg, Read, INK, RED, GREY } from "./ui";
import { T, calm } from "./exkit";

const CLS = [
  { k: "A", name: "RV dysfunction, no failure", share: 64, ppci: 21, none: 32 },
  { k: "B", name: "RV failure", share: 24, ppci: 38, none: 48 },
  { k: "C", name: "Cardiogenic shock", share: 12, ppci: 70, none: 85 },
];
const BX = 60, BW = 540, BY = 360, BH = 250; // bars: width of each = share of patients; height = mortality (0 to 100%)
const tr = () => (calm() ? undefined : "height .5s cubic-bezier(.2,.7,.2,1), y .5s cubic-bezier(.2,.7,.2,1)");
export default function Fig19() {
  const [mode, setMode] = useState<"ppci" | "none">("ppci"), [pick, setPick] = useState<string | null>(null);
  let x = BX;
  const KX = (yr: number) => 80 + (yr / 10) * 500, KY = (s: number) => 700 - ((s - 40) / 60) * 110; // survival 40 to 100%
  const curves: [string, number, number, string][] = [["isolated RCA", 18, 62, INK], ["plus left coronary", 27, 52, RED]];
  return (
    <Shell
      controls={<>
        <Seg label="Reperfusion" value={mode} options={[["ppci", "With successful PPCI"], ["none", "Without reperfusion"]]} onChange={setMode} />
        <p className="fx-note">Tap a bar for its numbers. Bar width is the share of patients in the class; height is the mortality.</p>
      </>}
      readouts={<>
        {CLS.map((c) => <Read key={c.k} label={`Class ${c.k}: ${c.name} (${c.share}% of patients)`} value={<>{mode === "ppci" ? c.ppci : c.none}%<small> died</small></>} tone={pick === c.k ? "red" : "ink"} />)}
        <p className="fx-note">679 patients with RV infarction. Class sizes 64%, 24% and 12%. {mode === "ppci" ? "Long-term mortality after successful primary intervention: 21%, 38%, 70%" : "8-year mortality without reperfusion: 32%, 48%, 85%"} (p &lt; 0.001 for the ladder with PPCI) <span className="cite">(78)</span>.</p>
        <p className="fx-note">Lower panel: 69 patients in one US county. First-year mortality 18% with isolated RCA disease and 27% with additional left coronary disease, then about 2% and 3% a year; 10-year survival 62% and 52% <span className="cite">(124)</span>. The lines join the measured points.</p>
      </>}>
      <svg className="ex" viewBox="0 0 640 750" role="img" aria-label="Mortality by hemodynamic class A, B and C, with and without reperfusion, and survival after the first year.">
        <T x="12" y="30" s={22} w={700} f="Brygada 1918, serif">Mortality by class, {mode === "ppci" ? "after successful PPCI" : "8 years, no reperfusion"}</T>
        <path d={`M${BX} ${BY - BH - 8} V${BY} H${BX + BW}`} stroke={INK} strokeWidth="2" fill="none" />
        {[0, 50, 100].map((v) => <g key={v}><path d={`M${BX - 6} ${BY - (v / 100) * BH} h6`} stroke={INK} strokeWidth="2" /><T x={BX - 10} y={BY - (v / 100) * BH + 6} s={18} a="end" w={700}>{v}%</T></g>)}
        {CLS.map((c) => {
          const w = (c.share / 100) * BW, x0 = x; x += w; const v = mode === "ppci" ? c.ppci : c.none, other = mode === "ppci" ? c.none : c.ppci, h = (v / 100) * BH, ho = (other / 100) * BH, on = pick === c.k;
          return (
            <g key={c.k} onClick={() => setPick(on ? null : c.k)} style={{ cursor: "pointer" }}>
              <rect x={x0 + 2} y={BY - BH} width={w - 4} height={BH} fill="transparent" />
              <rect x={x0 + 2} y={BY - ho} width={w - 4} height={ho} fill="none" stroke={GREY} strokeWidth="2.4" strokeDasharray="5 5" />
              <rect x={x0 + 2} width={w - 4} style={{ y: BY - h, height: h, transition: tr() }} fill={c.k === "C" ? RED : INK} opacity={pick && !on ? 0.4 : 1} />
              <T x={x0 + w / 2} y={BY - h - 10} s={26} a="middle" w={700} c={c.k === "C" ? RED : INK}>{v}%</T>
              <T x={x0 + w / 2} y={BY + 28} s={24} a="middle" w={700} f="Brygada 1918, serif">{c.k}</T>
              <T x={x0 + w / 2} y={BY + 52} s={17} a="middle" c={GREY}>{c.share}%</T>
            </g>);
        })}
                <T x={BX + 8} y="62" s={17} c={GREY}>grey dashed: {mode === "ppci" ? "without reperfusion" : "with PPCI"}</T>
        <T x="12" y="474" s={22} w={700} f="Brygada 1918, serif">Survival after the first year</T>
        <path d={`M80 ${KY(100) - 4} V700 H580`} stroke={INK} strokeWidth="2" fill="none" />
        {[[0, "0"], [1, "1"], [5, "5"], [10, "10 years"]].map(([yr, n]) => <T key={n as string} x={KX(yr as number)} y="726" s={18} a="middle" w={700}>{n as string}</T>)}
        {[100, 60].map((s) => <T key={s} x="72" y={KY(s) + 6} s={18} a="end" w={700}>{s}%</T>)}
        {curves.map(([n, m1, s10, col], i) => <g key={n}>
          <path d={`M${KX(0)} ${KY(100)} L${KX(1)} ${KY(100 - m1)} L${KX(10)} ${KY(s10)}`} fill="none" stroke={col} strokeWidth="3.6" strokeLinejoin="round" />
          <T x={KX(10) + 6} y={KY(s10) + 6} s={20} w={700} c={col}>{s10}%</T>          <T x="12" y={506 + i * 26} s={18} w={700} c={col}>{n}: {m1}% in year 1, {s10}% at 10 y</T></g>)}
      </svg>
    </Shell>
  );
}
