// Heart-rate lesson, fig. 6: heart-rate clues by ischemia severity (81 patients, ref 5). Bars are measured; the recovery curves are drawn from the text.
import { useEffect, useState } from "react";
import { Shell, Seg, Read, INK, RED, GREY } from "./ui";
import { T, calm, useClock, SERIF } from "./exkit";

const G = [
  { k: "m", n: "Mild", dur: 10.25, ci: [1, 26], fall: 33.9 },
  { k: "d", n: "Moderate", dur: 8.35, ci: [2, 25], fall: 20.4 },
  { k: "s", n: "Severe", dur: 6.32, ci: [7, 30], fall: 19.1 },
];
function Panel({ x, title, vals, sel, max, fmt }: { x: number; title: string; vals: number[]; sel: number; max: number; fmt: (i: number) => string }) {
  return (
    <g transform={`translate(${x} 150)`}>
      <T x={0} y={0} s={14} w={700}>{title}</T>
      {vals.map((v, i) => { const h = Math.max(3, (v / max) * 110); return (
        <g key={i}><rect x={i * 58} y={150 - h} width="46" height={h} fill={i === sel ? (i === 2 ? RED : INK) : "none"} stroke={i === 2 ? RED : INK} strokeWidth="2.6" />
          <T x={i * 58 + 23} y={150 - h - 8} a="middle" s={15} w={i === sel ? 800 : 500}>{fmt(i)}</T><T x={i * 58 + 23} y={174} a="middle" s={14} c={i === sel ? INK : GREY}>{G[i].n.slice(0, 3)}</T></g>); })}
      <path d="M-4 150H170" stroke={INK} strokeWidth="2.4" />
    </g>
  );
}
export default function ExHr06Ischemia() {
  const [i, setI] = useState(1), [rise, setRise] = useState(false), [run, setRun] = useState(0);
  const g = G[i], clk = useClock(true);
  useEffect(() => { if (calm()) { setRun(g.dur); return; } setRun(0); const t0 = performance.now(); const id = setInterval(() => { const e = ((performance.now() - t0) / 5000) * 10.25; setRun(Math.min(g.dur, e)); if (e >= g.dur) clearInterval(id); }, 60); return () => clearInterval(id); }, [i]);
  const moving = run < g.dur, sw = moving ? Math.sin(clk * 9) * 22 : 0;
  const mm = Math.floor(run), ss = Math.floor((run - mm) * 60);
  const RX = (m: number) => 30 + (m / 9) * 480, RY = (b: number) => 470 - ((b - 70) / 120) * 120;
  const norm = (m: number) => 175 - 85 * (1 - Math.exp(-m / 1.6)), sev = (m: number) => (m <= 2 ? 170 - 17 * m : 136 + 5.5 * (m - 2));
  const path = (f: (m: number) => number) => Array.from({ length: 46 }, (_, k) => `${k ? "L" : "M"}${RX(k / 5).toFixed(1)} ${RY(f(k / 5)).toFixed(1)}`).join("");
  return (
    <Shell schematic
      controls={<>
        <Seg label="Severity of ischemia" value={g.k} options={G.map((x) => [x.k, x.n] as [string, string])} onChange={(v) => setI(G.findIndex((x) => x.k === v))} />
        <Seg label="Recovery curve" value={rise ? "on" : "off"} options={[["off", "Hide"], ["on", "Show rising HR (severe)"]]} onChange={(v) => setRise(v === "on")} />
      </>}
      readouts={<>
        <Read label="Mean exercise duration" value={`${g.dur} min`} />
        <Read label="Chronotropic incompetence" value={`${g.ci[0]} of ${g.ci[1]} (${((100 * g.ci[0]) / g.ci[1]).toFixed(1)}%)`} tone={i === 2 ? "red" : "ink"} />
        <Read label="Fall in first minute of recovery" value={`${g.fall} bpm`} />
        <p className="fx-note">Measured (ref 5): a rising recovery rate in 15 of 30 severe patients and 9 of 97 persons without ischemia. The curves are drawn from the written description, not patient traces.</p>
      </>}>
      <svg className="ex" viewBox={`0 0 560 ${rise ? 540 : 340}`} role="img" aria-label={`${g.n} ischemia: duration ${g.dur} min, CI ${g.ci[0]} of ${g.ci[1]}, first-minute fall ${g.fall} bpm`}>
        <g transform="translate(10 4)">
          <path d="M10 98H250" stroke={INK} strokeWidth="5" strokeLinecap="round" /><path d="M10 108H250" stroke={INK} strokeWidth="2.4" strokeDasharray="10 8" strokeDashoffset={moving ? -clk * 60 : 0} />
          <circle cx="130" cy="30" r="10" fill="none" stroke={INK} strokeWidth="3" />
          <path d={`M130 40V68M130 46L${118 + sw * 0.4} 62M130 46L${142 - sw * 0.4} 62M130 68L${130 + sw} 96M130 68L${130 - sw} 96`} stroke={INK} strokeWidth="3.4" strokeLinecap="round" fill="none" />
        </g>
        <T x="290" y="46" s={34} f={SERIF} w={700}>{mm}:{String(ss).padStart(2, "0")}</T><T x="290" y="78" s={16} c={moving ? INK : RED}>{moving ? "walking…" : `stopped at ${g.dur} min`}</T>
        <Panel x={20} title="Min walked" vals={G.map((x) => x.dur)} sel={i} max={11} fmt={(k) => String(G[k].dur)} />
        <Panel x={200} title="CI, %" vals={G.map((x) => (100 * x.ci[0]) / x.ci[1])} sel={i} max={25} fmt={(k) => `${((100 * G[k].ci[0]) / G[k].ci[1]).toFixed(1)}`} />
        <Panel x={380} title="R1 fall" vals={G.map((x) => x.fall)} sel={i} max={36} fmt={(k) => String(G[k].fall)} />
        {rise && <g transform="translate(0 40)">
          <path d="M30 330V470H520" stroke={INK} strokeWidth="2.4" fill="none" />
          {[0, 2, 4, 6, 8].map((m) => <T key={m} x={RX(m)} y="494" a="middle" s={15}>{m ? `R${m}` : "Pk"}</T>)}
          <path d={path(norm)} stroke={GREY} strokeWidth="4.4" fill="none" /><T x={RX(3.2)} y={RY(norm(3.2)) - 14} s={16} c={GREY}>normal: falls</T>
          <path d={path(sev)} stroke={RED} strokeWidth="5" fill="none" /><T x="516" y={RY(sev(9)) - 18} a="end" s={16} c={RED}>severe: rises after R2</T>
          <T x="32" y="322" s={14} c={GREY}>heart rate (schematic)</T>
        </g>}
      </svg>
    </Shell>
  );
}
