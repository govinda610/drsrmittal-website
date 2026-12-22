// ST lesson, fig. 5: lead V3 across exercise and recovery, two scenarios. Drawn from the written descriptions (ref 1, 1.7), not measured traces.
import { useState } from "react";
import { Shell, Seg, Slider, Read, INK, RED, GREY } from "./ui";
import { T, Paper, gs, sig, line } from "./exkit";

const AMBER = "#c77700";
// keyframes at m = -1 (rest), 0 (peak), 1, 3, 5, 11 (recovery minute): [R, S, ST, T] in mm
const KM = [-1, 0, 1, 3, 5, 11];
const RAPID = [[6, -12, 0, 5], [8, -5, 2, 8], [11, -1, 10, 8], [9, -3, 3, 13], [7, -10, 0, 6], [6, -12, 0, 5]];
const PERSIST = [[6, -12, 0, 5], [8, -5, 2, 8], [11, -1, 10, 9], [10, -1, 6, 13], [10, -2, 6, 14], [10, -2, 5, 15]];
function at(table: number[][], m: number) {
  let i = 0; while (i < KM.length - 2 && m > KM[i + 1]) i++;
  const f = Math.min(1, Math.max(0, (m - KM[i]) / (KM[i + 1] - KM[i])));
  return table[i].map((v, k) => v + (table[i + 1][k] - v) * f);
}
const wave = ([R, S, ST, Tw]: number[]) => (t: number) => { // mm vs seconds after the R peak
  const u = (t - 0.05) / 0.3, w = sig((t - 0.05) / 0.006) * (1 - sig((t - 0.36) / 0.03));
  return gs(t, -0.16, 0.022, 0.8) + gs(t, -0.03, 0.007, -0.6) + gs(t, 0, 0.011, R) + gs(t, 0.03, 0.011, S) + ST * w * (1 - 0.35 * u * u) + gs(t, 0.29, 0.06, Tw) * w;
};
export default function ExSt05TimeCourse() {
  const [k, setK] = useState(2), [sc, setSc] = useState<"r" | "p">("r");
  const m = k - 1, label = k === 0 ? "Rest" : k === 1 ? "Peak" : `Recovery ${m}`;
  const tab = sc === "r" ? RAPID : PERSIST, p = at(tab, k === 0 ? -1 : m), f = wave(p), f0 = wave(RAPID[0]);
  const X = (t: number) => 30 + (t + 0.2) * 520 / 1.6, Y = (v: number) => 178 - v * 8;
  const beats = (g: (t: number) => number) => (t: number) => g(t) + g(t - 0.9) + g(t + 0.9);
  const pos = (kk: number) => 40 + (kk / 12) * 480, tomb = p[2] > 8;
  return (
    <Shell schematic
      controls={<>
        <Seg label="Scenario" value={sc} options={[["r", "Rapid resolution"], ["p", "Persisting"]]} onChange={setSc} />
        <Slider label="Time" value={k} min={0} max={12} onChange={setK} show={label} />
      </>}
      readouts={<>
        <Read label="ST in V3" value={`+${p[2].toFixed(1)} mm`} tone={p[2] > 1 ? "red" : "ink"} />
        <Read label="S wave" value={p[1] > -2 ? "lost" : `${Math.abs(p[1]).toFixed(0)} mm deep`} />
        <Read label="T wave" value={p[3] > 11 ? "tall" : `${p[3].toFixed(0)} mm`} />
        {tomb && <p className="fx-note" style={{ color: INK }}>Tombstoning: the convex ST peak rises above the R wave.</p>}
        {sc === "p" && <div className="fx-warn" style={{ borderColor: AMBER, background: "rgba(199,119,0,.1)", fontSize: 17 }}>{m >= 10 ? "Persisting beyond 10 minutes: needs urgent assessment by the treating team." : "Scrub to Recovery 10 or 11 to see the 10-minute rule."}</div>}
        <p className="fx-note">Drawn from the written descriptions and example captions in ref 1, 1.7. The ten-minute marker is Dr. Mittal's statement.</p>
      </>}>
      <svg className="ex" viewBox="0 0 560 420" role="img" aria-label={`Lead V3, ${label}, ${sc === "r" ? "rapid resolution" : "persisting"}`}>
        <Paper x={30} y={30} w={520} h={250} />
        <path d={line(beats(f0), -0.2, 1.4, 320, X, Y)} fill="none" stroke={GREY} strokeWidth="2.4" strokeDasharray="5 5" />
        <path d={line(beats(f), -0.2, 1.4, 640, X, Y)} fill="none" stroke={p[2] > 1 ? RED : INK} strokeWidth="4" strokeLinejoin="round" />
        <T x="40" y="56" s={24} w={700}>V3</T><T x="262" y="56" s={18} halo="#fffdfb">{label}</T><T x="150" y="274" s={14} c={GREY}>grey dashed: at rest</T>
        <path d="M40 330H520" stroke={INK} strokeWidth="3" />
        {[[0, "Rest"], [1, "Pk"], [2, "R1"], [4, "R3"], [6, "R5"], [12, "R11"]].map(([kk, n]) => <g key={n as string}><path d={`M${pos(kk as number)} 324v12`} stroke={INK} strokeWidth="2.4" /><T x={pos(kk as number)} y="362" a="middle" s={16}>{n as string}</T></g>)}
        <path d={`M${pos(11)} 300V336`} stroke={sc === "p" ? AMBER : GREY} strokeWidth="4" strokeDasharray={sc === "p" ? undefined : "4 5"} /><T x={pos(11)} y="292" a="middle" s={15} c={sc === "p" ? AMBER : GREY}>10 min</T>
        <circle cx={pos(k)} cy="330" r="11" fill={RED} stroke="#fff" strokeWidth="3" />
      </svg>
    </Shell>
  );
}
