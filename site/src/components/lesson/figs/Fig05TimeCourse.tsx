// Fig. 5: right-sided ST elevation fades within hours. One sourced anchor only: gone within 10 h in half of patients (41).
import { useState } from "react";
import { Shell, Slider, Seg, Read, INK, RED, GREY } from "./ui";
import { complexPath } from "./complex";

const W = 640, H = 440, MM = 10;
const T0 = 60, TW = 540, TY = 400, TH = 120; // timeline chart
export default function Fig05() {
  const [t, setT] = useState(2), [rep, setRep] = useState<"none" | "early">("none"), [rt, setRt] = useState(3);
  const mid = rep === "none" ? 10 : Math.min(10, rt + 2.5);                  // qualitative: resolves earlier after reperfusion
  const stAt = (h: number) => 2.6 / (1 + Math.exp((h - mid) / 1.5));
  const st = stAt(t), tx = (h: number) => T0 + (h / 24) * TW, ty = (v: number) => TY - (v / 2.8) * TH;
  const curve = Array.from({ length: 97 }, (_, i) => { const h = i / 4; return `${i ? "L" : "M"}${tx(h).toFixed(1)} ${ty(stAt(h)).toFixed(1)}`; }).join(" ");
  const state = st > 1.5 ? "elevated" : st > 0.5 ? "partly resolved" : "isoelectric";
  return (
    <Shell schematic
      controls={<>
        <Slider label="Time since the pain began" value={t} min={0} max={24} step={0.5} onChange={setT} show={`${t} h`} />
        <Seg label="Reperfusion" value={rep} options={[["none", "None"], ["early", "Artery opened"]]} onChange={setRep} />
        {rep === "early" && <Slider label="Opened at" value={rt} min={1} max={12} step={0.5} onChange={setRt} show={`${rt} h`} />}
      </>}
      readouts={<>
        <Read label="ST in V4R" value={`${st.toFixed(1)} mm · ${state}`} tone={st > 1 ? "red" : "ink"} />
        <p className="fx-note">The only measured point: ST elevation in the right-sided leads had gone within 10 hours in half of 67 patients <span className="cite">(41)</span>. Record V4R as soon as the patient arrives.</p>
      </>}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`V4R complex ${t} hours after onset: ST ${state}.`}>
        <text x="24" y="40" fontSize="24" fontWeight="700" fontFamily="Brygada 1918, serif">V<tspan fontSize="16" dy="6">4</tspan><tspan dy="-6">R</tspan></text>
        <path d={`M40 ${170} H${W - 30}`} stroke={GREY} strokeDasharray="3 6" />
        <path d={complexPath(170, 175, MM, st)} fill="none" stroke={st > 0.5 ? RED : INK} strokeWidth="3.4" strokeLinejoin="round" strokeLinecap="round" />
        <text x={W - 30} y="40" fontSize="15" textAnchor="end" fontFamily="Martian Mono, monospace">{t} h after onset</text>
        <path d={`M${T0} ${TY - TH - 6} V${TY} H${T0 + TW}`} fill="none" stroke={INK} strokeWidth="2" />
        {[0, 6, 12, 18, 24].map((h) => <text key={h} x={tx(h)} y={TY + 22} fontSize="13" textAnchor="middle" fontFamily="Martian Mono, monospace">{h} h</text>)}
        <text x={T0 - 8} y={TY - TH} fontSize="13" textAnchor="end" fontFamily="Martian Mono, monospace">ST↑</text>
        <path d={curve} fill="none" stroke={INK} strokeWidth="2.6" />
        <path d={`M${tx(10)} ${TY} V${TY - TH - 4}`} stroke={RED} strokeWidth="1.5" strokeDasharray="4 4" />
        <text x={tx(10) + 6} y={TY - TH + 6} fontSize="14" fill={RED} fontFamily="Source Serif 4, serif">10 h: gone in half of patients</text>
        <circle cx={tx(t)} cy={ty(st)} r="8" fill={RED} />
      </svg>
    </Shell>
  );
}
