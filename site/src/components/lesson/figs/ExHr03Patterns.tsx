// Heart-rate lesson, fig. 3: eleven ways to climb the Bruce stages, as % of MPHR. Types 1 and 2a are measured (ref 1); the rest are drawn from the text.
import { Fragment, useState } from "react";
import { Shell, Seg, Slider, Read, INK, RED, GREY } from "./ui";
import { T, MONO } from "./exkit";

const AX = ["S", "ExS", "St1", "St2", "St3", "St4", "St5"];
const MEAN_MPHR = 176.6;
type P = { v: number[]; mark?: number; note: string; measured?: boolean };
const PAT: Record<string, P> = {
  "1": { v: [42.1, 53.9, 65.6, 76.5, 91.4], note: "Nearly linear: 10 of 75 persons", measured: true },
  "2a": { v: [42.4, 50.8, 72.5, 84.2, 93.8], mark: 2, note: "Largest gain in stage 1", measured: true },
  "2b": { v: [43, 60, 62, 77, 92], mark: 2, note: "Minimal gain in stage 1 after a large pre-exercise jump" },
  "2c": { v: [43, 62.1, 59, 76, 91], mark: 2, note: "Negative change in stage 1 after an even larger jump" },
  "3a": { v: [42, 54, 62, 82, 94], mark: 3, note: "Largest gain in stage 2" },
  "3b": { v: [42, 54, 70, 72, 92], mark: 3, note: "Minimal gain in stage 2" },
  "4a": { v: [42, 54, 66, 75.3, 94.7], mark: 4, note: "Largest gain in stage 3: 75.3% before it, 94.7% after" },
  "4b": { v: [45, 58, 80, 97.2, 98.5], mark: 4, note: "Under 10 bpm in stage 3: already at 97.2% after stage 2" },
  "5a": { v: [42, 54, 64, 72, 80, 95], mark: 5, note: "Largest gain in stage 4: about 80% after stage 3" },
  "5b": { v: [45, 60, 78, 90.5, 98.8, 99.5], mark: 5, note: "Minimal gain in stage 4: already 98.8% after stage 3" },
  "6": { v: [40, 52, 62, 70, 78, 84, 97], mark: 6, note: "Largest rise in stage 5" },
};
const X = (i: number) => 70 + i * 74, Y = (p: number) => 340 - ((p - 30) / 75) * 290;

export default function ExHr03Patterns() {
  const [k, setK] = useState("2a"), [age, setAge] = useState(45);
  const p = PAT[k], M = 220 - age, one = PAT["1"];
  const path = (a: number[]) => a.map((v, i) => `${i ? "L" : "M"}${X(i)} ${Y(v)}`).join(" ");
  const bpm = (pc: number) => Math.round((pc / 100) * M);
  return (
    <Shell schematic
      controls={<>
        <Seg label="Pattern" value={k} options={["1", "2a", "2b", "2c", "3a", "3b", "4a", "4b", "5a", "5b", "6"].map((x) => [x, x] as [string, string])} onChange={setK} />
        <Slider label="Age (turns % into bpm)" value={age} min={20} max={70} onChange={setAge} show={`${age} years`} />
      </>}
      readouts={<>
        <p className="fx-note" style={{ color: INK, fontSize: 17 }}><b>Type {k}.</b> {p.note}. {p.measured ? "Measured means (ref 1)." : "Drawn from the written description, not from plotted means."}</p>
        <div style={{ display: "grid", gridTemplateColumns: "auto 1fr 1fr", gap: "4px 12px", fontFamily: MONO, fontSize: 14 }}>
          {p.v.map((v, i) => <Fragment key={i}><span style={{ color: i === p.mark ? RED : GREY }}>{AX[i]}</span><b>{v}%</b><span>{bpm(v)} bpm</span></Fragment>)}
        </div>
        <p className="fx-note">MPHR at {age} years = 220 − {age} = {M} bpm.</p>
      </>}>
      <svg className="ex" viewBox="0 0 560 400" role="img" aria-label={`Pattern ${k}: ${p.note}`}>
        <path d="M60 50V340H550" stroke={INK} strokeWidth="2.4" fill="none" />
        {[40, 60, 80, 100].map((v) => <g key={v}><path d={`M60 ${Y(v)}H550`} stroke="rgba(21,22,26,.12)" /><T x="52" y={Y(v) + 6} a="end" s={16}>{v}</T></g>)}
        <T x="62" y="40" s={15} c={GREY}>% of MPHR</T>
        <path d={`M60 ${Y(85)}H550`} stroke={RED} strokeDasharray="5 5" /><T x="548" y={Y(85) - 6} a="end" s={15} c={RED}>85%</T>
        <path d={path(one.v)} fill="none" stroke={GREY} strokeWidth="4" strokeLinejoin="round" />
        {k !== "1" && <path d={path(p.v)} fill="none" stroke={INK} strokeWidth="5.5" strokeLinejoin="round" strokeLinecap="round" />}
        {p.v.map((v, i) => <circle key={i} cx={X(i)} cy={Y(v)} r="6" fill="#fff" stroke={INK} strokeWidth="2.6" />)}
        {p.mark != null && <circle cx={(X(p.mark) + X(p.mark - 1)) / 2} cy={(Y(p.v[p.mark]) + Y(p.v[p.mark - 1])) / 2} r="26" fill="none" stroke={RED} strokeWidth="3.4" />}
        {AX.map((a, i) => <T key={a} x={X(i)} y="372" a="middle" s={16} c={i === p.mark ? RED : INK}>{a}</T>)}
        <T x="548" y={Y(48)} a="end" s={16} c={GREY}>grey: type 1</T>
      </svg>
    </Shell>
  );
}
