// Fig. 15: the RV on echo. Schematic. D-shape from refs 3 and 14; McConnell's sign proportions from ref 108.
import { useState } from "react";
import { Shell, Slider, Seg, Bar, Read, INK, RED, GREY } from "./ui";
import { T, useClock } from "./exkit";

const bez = (s: number) => { // RV free wall, apex (top) to base, as a cubic bezier
  const P = [[330, 385], [255, 410], [225, 520], [240, 610]], u = 1 - s;
  const f = (i: number) => u * u * u * P[0][i] + 3 * u * u * s * P[1][i] + 3 * u * s * s * P[2][i] + s * s * s * P[3][i];
  return [f(0), f(1)];
};
const SEG: [string, number, number][] = [["apex", 0.14, 24], ["mid", 0.5, 5], ["base", 0.86, 3]]; // arrow lengths: apex spared, mid and base hypokinetic (schematic)
export default function Fig15() {
  const [p, setP] = useState(0), [cond, setCond] = useState<"pe" | "rvi">("rvi"), t = useClock(true);
  const ph = 0.5 - 0.5 * Math.cos(t * 5.5), lx = 330, cy = 190, R = 70, flat = p * 0.55, rvRx = R * (0.95 + p * 0.75), rvRy = R * (1.15 + p * 0.3), rvCx = lx - R * 0.62 - p * 28;
  const lv = Array.from({ length: 97 }, (_, i) => { const a = (i / 96) * Math.PI * 2, push = flat * Math.max(0, -Math.cos(a)) ** 3, r = R * (1 - push * 0.5); return `${i ? "L" : "M"}${(lx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`; }).join(" ") + "Z";
  const lab = p < 0.2 ? "(a) normal: crescent RV, round LV" : p > 0.7 ? "(b) dilated RV, flat septum: D-shaped LV" : "RV filling pressure rising";
  return (
    <Shell schematic
      controls={<>
        <Slider label="RV filling pressure" value={p} min={0} max={1} step={0.01} onChange={setP} show={p < 0.2 ? "normal" : p > 0.7 ? "high" : "rising"} />
        <Bar label="LV filling (relative)" v={1 - 0.62 * p} tone={p > 0.6 ? "red" : undefined} />
        <Seg label="Panel (c): condition" value={cond} options={[["pe", "Pulmonary embolism"], ["rvi", "RV infarction"]]} onChange={setCond} />
      </>}
      readouts={<>
        <Read label="Septum" value={p > 0.6 ? "flattened in diastole" : "curved toward RV"} tone={p > 0.6 ? "red" : "ink"} />
        <div className="fx-warn"><b>{cond === "rvi" ? "RV infarction" : "Pulmonary embolism"}:</b> the free-wall motion and the apical shift look the same in both. {cond === "rvi" ? "Clues: inferior ST elevation, ST elevation in V4R, the coronary territory." : "The ECG, the coronary territory and the clinical setting decide."}</div>
        <p className="fx-note">McConnell's sign was present in 43.4% of 53 patients with pulmonary embolism and in 53.3% of 30 with RV infarction (p &gt; 0.05). An apical strain ratio of 1.18 or more corresponded to an apical shift above 5 mm <span className="cite">(108)</span>. D-shape: <span className="cite">(3, 14)</span>.</p>
      </>}>
      <svg className="ex" viewBox="0 0 640 700" role="img" aria-label={`${lab}. Apical four-chamber view with apical sparing of the RV free wall in ${cond === "rvi" ? "RV infarction" : "pulmonary embolism"}.`}>
        <T x="12" y="30" s={22} w={700} f="Brygada 1918, serif">Short axis</T><T x="320" y="334" s={19} a="middle" c={p > 0.7 ? RED : INK} w={700}>{lab}</T>
        <ellipse cx={rvCx} cy={cy} rx={rvRx} ry={rvRy} fill={p > 0.5 ? "#fbe1df" : "#fffdfb"} stroke={p > 0.5 ? RED : INK} strokeWidth="3.4" />
        <path d={lv} fill="#f2d6d0" stroke={INK} strokeWidth="3.4" />
        <circle cx={lx + flat * 8} cy={cy} r={R * (0.6 - flat * 0.2)} fill="#fffdfb" stroke={INK} strokeWidth="2.6" />
        <T x={lx + flat * 8} y={cy + 9} s={26} a="middle" w={700} f="Brygada 1918, serif">LV</T><T x={(rvCx - rvRx + lx - R) / 2} y={cy + 9} s={26} a="middle" w={700} f="Brygada 1918, serif" c={p > 0.5 ? RED : INK}>RV</T>
        <T x={lx - R + 4 + flat * 28} y={cy - 28} s={20} w={700} f="Brygada 1918, serif" halo="#fffdfb">S</T>
        <path d="M24 350 H616" stroke={GREY} strokeDasharray="3 7" />
        <T x="12" y="378" s={22} w={700} f="Brygada 1918, serif">(c) Apical four-chamber</T>
        <path d="M330 385 C255 410 225 520 240 610 H330 Z" fill="#fbe7e4" stroke={GREY} strokeWidth="2.6" strokeDasharray="6 6" />
        <path d="M330 385 C395 392 470 470 470 560 C470 600 440 612 410 612 H330 Z" fill="#f2d6d0" stroke={INK} strokeWidth="3.4" />
        <ellipse cx="270" cy="650" rx="48" ry="30" fill="#fffdfb" stroke={INK} strokeWidth="3" /><ellipse cx="400" cy="650" rx="52" ry="30" fill="#fffdfb" stroke={INK} strokeWidth="3" />
        <T x="270" y="657" s={20} a="middle" w={700} f="Brygada 1918, serif">RA</T><T x="400" y="657" s={20} a="middle" w={700} f="Brygada 1918, serif">LA</T>
        <T x="268" y="520" s={24} a="middle" w={700} f="Brygada 1918, serif" c={RED}>RV</T><T x="400" y="520" s={24} a="middle" w={700} f="Brygada 1918, serif">LV</T><T x="338" y="470" s={19} w={700} f="Brygada 1918, serif">S</T>
        {SEG.map(([n, s, len]) => { const [x, y] = bez(s), d = len * ph; return <g key={n}>
          <path d={`M${x} ${y} h${len}`} stroke={n === "apex" ? RED : GREY} strokeWidth={n === "apex" ? 5 : 3.5} markerEnd="url(#e15)" />
          <circle cx={x + d} cy={y} r="8" fill={n === "apex" ? RED : INK} />
          {n === "apex" ? <T x={x - 14} y={y + 6} s={18} a="end" w={700}>apex moves</T>
            : <><T x={x - 14} y={y - 4} s={18} a="end" w={700}>{n}:</T><T x={x - 14} y={y + 18} s={18} a="end" w={700}>hypokinetic</T></>}</g>; })}
        <defs><marker id="e15" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="14" markerHeight="14" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L10 5L0 10z" fill={INK} /></marker></defs>
        {["McConnell's", "sign:", "apical", "sparing"].map((w, i) => <T key={w} x="630" y={436 + i * 25} s={20} a="end" w={700} c={RED}>{w}</T>)}
        <T x="628" y="692" s={16} a="end" c={GREY}>{cond === "rvi" ? "RV infarction" : "pulmonary embolism"}: same picture</T>
      </svg>
    </Shell>
  );
}
