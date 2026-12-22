// U-wave lesson, fig. 4: inverted U wave in one region, a larger upright U on the opposite side. Horizontal chest section; vector reasoning only, nothing measured.
import { useState } from "react";
import { Shell, Seg, Slider, Read, INK, RED, GREY } from "./ui";
import { T, gs, line } from "./exkit";

const rad = (d: number) => (d * Math.PI) / 180;
const C = [175, 200], RX = 150, RY = 118;
const LEADS: { n: string; a: number; side: "ant" | "post" }[] = [{ n: "V2", a: -80, side: "ant" }, { n: "V3", a: -62, side: "ant" }, { n: "V4", a: -42, side: "ant" }, { n: "V8", a: 58, side: "post" }];
const ep = (a: number, k = 1) => [C[0] + RX * k * Math.cos(rad(a)), C[1] + RY * k * Math.sin(rad(a))];
export default function ExU04Reciprocal() {
  const [region, setRegion] = useState<"ant" | "post">("ant"), [s, setS] = useState(0.7);
  const facing = (side: string) => side === region;
  const tU = (side: string): [number, number] => facing(side) ? [0.5, 0.08 - 0.55 * s] : [0.5 - 0.3 * s, 0.08 + 0.45 * s]; // [T mV, U mV]
  const arrow = region === "ant" ? [C[0] + 8, C[1] + 6 + 44 * s] : [C[0] + 8, C[1] - 6 - 44 * s];
  return (
    <Shell schematic
      controls={<>
        <Seg label="Where the U wave is inverted" value={region} options={[["ant", "Anterior"], ["post", "Inferoposterior"]]} onChange={setRegion} />
        <Slider label="Size of the inverted U wave" value={s} min={0} max={1} step={0.05} onChange={setS} show={s < 0.1 ? "none" : `${Math.round(s * 100)}%`} />
      </>}
      readouts={<>
        <Read label={region === "ant" ? "V2 to V4" : "V8 (back)"} value="inverted U" tone="red" />
        <Read label={region === "ant" ? "V8 (back)" : "V2 to V4"} value={s < 0.1 ? "ordinary U" : "larger U, flatter T"} />
        <p className="fx-note">The leads on the far side of the heart face the opposite end of the same vector. Support in the literature: prominent U waves after anterior infarction (ref 7). Vector reasoning from ref 1; geometry and scaling are teaching aids, not measured.</p>
      </>}>
      <svg className="ex" viewBox="0 0 560 440" role="img" aria-label="Horizontal chest section with leads V2 to V4 on the front and V8 on the back, and each lead's T and U wave">
        <ellipse cx={C[0]} cy={C[1]} rx={RX} ry={RY} fill="none" stroke={GREY} strokeWidth="2.6" strokeDasharray="4 6" />
        <T x="40" y="44" s={15} c={GREY}>front ↑</T><T x="40" y="424" s={15} c={GREY}>back ↓</T>
        <ellipse cx={C[0] + 20} cy={C[1] + 6} rx="64" ry="54" fill="rgba(21,22,26,.05)" stroke={INK} strokeWidth="4" />
        <path d={`M${C[0] - 28} ${C[1] - 38}A62 52 0 0 1 ${C[0] + 62} ${C[1] - 44}`} fill="none" stroke={region === "ant" ? RED : "none"} strokeWidth="9" strokeLinecap="round" opacity=".6" />
        <path d={`M${C[0] - 30} ${C[1] + 44}A62 52 0 0 0 ${C[0] + 70} ${C[1] + 40}`} fill="none" stroke={region === "post" ? RED : "none"} strokeWidth="9" strokeLinecap="round" opacity=".6" />
        <T x={C[0] + 20} y={C[1] + 94} a="middle" s={15} c={GREY}>left ventricle</T>
        {s > 0.05 && <path d={`M${C[0] + 8} ${C[1] + (region === "ant" ? -4 : 6)}L${arrow[0]} ${arrow[1]}m${-6} ${region === "ant" ? -9 : 9}l6 ${region === "ant" ? 9 : -9}l6 ${region === "ant" ? -9 : 9}`} stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />}
        {LEADS.map((l, i) => { const [x, y] = ep(l.a), f = facing(l.side), y0 = 64 + i * 92;
          return <g key={l.n}><path d={`M${x} ${y}L${C[0] + 20} ${C[1] + 6}`} stroke={f ? RED : INK} strokeWidth="1.6" strokeDasharray="3 5" opacity=".6" />
            <circle cx={x} cy={y} r="10" fill={f ? RED : INK} stroke="#fff" strokeWidth="3" /><T x={x + (l.side === "ant" ? (l.a < -60 ? -14 : 16) : 16)} y={y + (l.side === "ant" ? -14 : 24)} a={l.side === "ant" && l.a < -60 ? "end" : "start"} s={18} w={700}>{l.n}</T>
            <rect x="370" y={y0} width="178" height="78" fill="#fff8f4" stroke="rgba(222,102,94,.5)" /><path d={`M370 ${y0 + 50}H548`} stroke="rgba(222,102,94,.5)" strokeDasharray="2 5" />
            <path d={line((t) => { const [tm, um] = tU(l.side); return gs(t, 0, 0.01, 0.5) + gs(t, 0.2, 0.055, tm) + gs(t, 0.42, 0.04, um); }, -0.06, 0.5, 120, (t) => 380 + (t + 0.06) * 300, (v) => y0 + 50 - v * 80)} fill="none" stroke={f ? RED : INK} strokeWidth="3.6" strokeLinejoin="round" />
            <T x="372" y={y0 - 8} s={17} w={700}>{l.n}</T><T x="548" y={y0 - 8} a="end" s={15} c={f ? RED : GREY}>{f ? "inverted U" : s < 0.1 ? "U" : "big U, flat T"}</T></g>; })}
      </svg>
    </Shell>
  );
}
