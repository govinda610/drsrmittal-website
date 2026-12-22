// Fig. 12: RV stroke volume against RV filling pressure. Directions only; curves are schematic (per the source).
import { useState } from "react";
import { Shell, Seg, Bar, INK, RED, GREY } from "./ui";

type C = "a" | "b" | "c";
const W = 600, H = 420, X0 = 70, Y0 = 360, PW = 490, PH = 300;
const base: Record<C, (x: number) => number> = {
  a: (x) => 0.95 * (1 - Math.exp(-x / 0.2)),
  b: (x) => 0.55 * (1 - Math.exp(-x / 0.3)),
  c: (x) => { const lim = 0.55, f = 0.55 * (1 - Math.exp(-x / 0.3)); return x <= lim ? f : 0.55 * (1 - Math.exp(-lim / 0.3)) - 1.1 * (x - lim) ** 2; },
};
const NAME: Record<C, string> = { a: "(a) normal RV", b: "(b) stunned RV", c: "(c) stunned RV, tight pericardium" };
const px = (x: number) => X0 + x * PW, py = (y: number) => Y0 - y * PH;

export default function Fig12() {
  const [curve, setCurve] = useState<C>("c"), [x, setX] = useState(0.32), [af, setAf] = useState(false);
  const sv = (c: C, xx: number) => Math.max(0, base[c](xx) * (af ? 0.8 : 1));
  const y = sv(curve, x), clampX = (v: number) => Math.min(0.95, Math.max(0.05, v));
  const path = (c: C) => Array.from({ length: 96 }, (_, i) => { const xx = i / 100; return `${i ? "L" : "M"}${px(xx).toFixed(1)} ${py(sv(c, xx)).toFixed(1)}`; }).join(" ");
  const pastLimit = curve === "c" && x > 0.55;
  const msg = pastLimit ? "Past the pericardial limit: more fluid now lowers the output and pushes the septum into the LV."
    : af ? "Atrial fibrillation: the atrial kick is lost and the whole curve drops." : y < 0.3 ? "Low output: the LV is underfilled and the blood pressure falls." : "Output holds for now.";
  return (
    <Shell schematic
      controls={<>
        <Seg label="This patient's right ventricle" value={curve} options={[["a", "Normal"], ["b", "Stunned"], ["c", "Stunned + pericardium"]]} onChange={setCurve} />
        <div className="fx-field"><span className="fx-l">Move the operating point</span>
          <div className="fx-seg">
            <button onClick={() => setX((v) => clampX(v + 0.12))}>Fluid bolus →</button>
            <button onClick={() => setX((v) => clampX(v - 0.15))}>← Nitrate or diuretic</button>
            <button aria-pressed={af} onClick={() => setAf((v) => !v)}>Atrial fibrillation</button>
            <button onClick={() => { setX(0.32); setAf(false); }}>Reset</button>
          </div></div>
      </>}
      readouts={<>
        <Bar label="LV filling" v={y / 0.95} />
        <Bar label="Arterial pressure" v={0.25 + 0.75 * y / 0.95} tone={y < 0.3 ? "red" : undefined} />
        <p className="fx-note">{msg}</p>
      </>}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="RV stroke volume rises with filling pressure; less in a stunned RV, and it turns down inside a tight pericardium.">
        <path d={`M${X0} ${Y0 - PH - 10} V${Y0} H${X0 + PW + 10}`} fill="none" stroke={INK} strokeWidth="2.4" />
        <text x={X0 - 8} y={Y0 - PH - 18} fontSize="18" fontWeight="700" fontFamily="Brygada 1918, serif" textAnchor="middle">SV</text>
        <text x={X0 + PW + 6} y={Y0 + 30} fontSize="18" fontWeight="700" fontFamily="Brygada 1918, serif" textAnchor="end">RVEDP</text>
        {(["a", "b", "c"] as C[]).map((c) => (
          <g key={c} opacity={c === curve ? 1 : 0.28}>
            <path d={path(c)} fill="none" stroke={c === "c" ? RED : INK} strokeWidth={c === curve ? 3.4 : 2} strokeDasharray={c === "b" ? "9 6" : undefined} />
            <text x={px(c === "a" ? 0.3 : 0.94)} y={py(sv(c, c === "a" ? 0.3 : 0.94)) + (c === "a" ? -14 : 24)} fontSize="15" textAnchor={c === "a" ? "start" : "end"} fontFamily="Source Serif 4, serif">{NAME[c]}</text>
          </g>))}
        {curve === "c" && <path d={`M${px(0.55)} ${Y0} V${Y0 - PH}`} stroke={GREY} strokeDasharray="4 6" />}
        {curve === "c" && <text x={px(0.55) + 6} y={Y0 - 14} fontSize="13" fill={GREY} fontFamily="Martian Mono, monospace">pericardial limit</text>}
        <path d={`M${px(x)} ${Y0} V${py(y)}`} stroke={RED} strokeWidth="1.6" strokeDasharray="5 5" />
        <circle cx={px(x)} cy={py(y)} r="12" fill={RED} style={{ transition: "cx .5s, cy .5s" }} />
        <text x={px(x)} y={py(y) + 5} fontSize="13" fontWeight="700" textAnchor="middle" fill="#fff">O</text>
      </svg>
    </Shell>
  );
}
