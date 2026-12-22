// Heart-rate lesson, fig. 4: 220 - age with the 85% threshold, and the 80% level proposed for women over 50 (ref 4). Lines are formulas, not data.
import { useState } from "react";
import { Shell, Seg, Slider, Read, INK, RED, GREY } from "./ui";
import { T, Knob, useDrag, clamp, SERIF } from "./exkit";

const X = (a: number) => 80 + ((a - 20) / 50) * 450, Y = (b: number) => 350 - ((b - 90) / 120) * 300, B = (y: number) => 90 + ((350 - y) / 300) * 120;
export default function ExHr04Ceiling() {
  const [age, setAge] = useState(58), [sex, setSex] = useState<"f" | "m">("f"), [pk, setPk] = useState(140);
  const d = useDrag((_, __, y) => setPk(Math.round(clamp(B(y), 90, 210))));
  const M = 220 - age, pct = (100 * pk) / M, w50 = sex === "f" && age > 50;
  const label = pct >= 85 ? "Reached" : w50 && pct >= 80 ? "Below 85%, but above the proposed 80%" : w50 ? "Below 80%" : "Below 85%";
  const ok = pct >= 85 || (w50 && pct >= 80);
  const seg = (f: number, a0 = 20) => `M${X(a0)} ${Y(f * (220 - a0))}L${X(70)} ${Y(f * 150)}`;
  return (
    <Shell schematic
      controls={<>
        <Slider label="Age" value={age} min={20} max={70} onChange={setAge} show={`${age} years`} />
        <Seg label="Sex" value={sex} options={[["f", "Woman"], ["m", "Man"]]} onChange={setSex} />
        <p className="fx-note">Drag the red handle to set the peak heart rate.</p>
      </>}
      readouts={<>
        <Read label="Age-predicted maximum" value={`${M} bpm`} />
        <Read label="85% threshold" value={`${Math.round(0.85 * M)} bpm`} />
        {w50 && <Read label="Proposed 80% level" value={`${Math.round(0.8 * M)} bpm`} />}
        <Read label={`Peak ${pk} bpm = ${pct.toFixed(0)}%`} value={label} tone={ok ? "ink" : "red"} />
        <p className="fx-note">Lines are the formula 220 − age (ref 11), not data. The 85% rule is from ref 5; the 80% level is Dr. Mittal's proposal from 70 normal persons (ref 4), awaiting larger samples.</p>
      </>}>
      <svg viewBox="0 0 560 400" role="img" aria-label={`Age ${age}: maximum ${M}, 85% is ${Math.round(0.85 * M)}. Peak ${pk}: ${label}`} {...d}>
        <path d="M80 40V350H540" stroke={INK} strokeWidth="2.4" fill="none" />
        {[100, 140, 180].map((v) => <g key={v}><path d={`M80 ${Y(v)}H540`} stroke="rgba(21,22,26,.1)" /><T x="72" y={Y(v) + 6} a="end" s={16}>{v}</T></g>)}
        {[20, 30, 40, 50, 60, 70].map((a) => <T key={a} x={X(a)} y="376" a="middle" s={16}>{a}</T>)}
        <T x="540" y="396" a="end" s={14} c={GREY}>age, years</T><T x="84" y="34" s={14} c={GREY}>peak heart rate, bpm</T>
        <path d={seg(1)} stroke={INK} strokeWidth="4" /><T x={X(20) + 6} y={Y(200) - 10} s={15}>220 − age</T>
        <path d={seg(0.85)} stroke={RED} strokeWidth="3.4" strokeDasharray="8 6" /><T x={X(20) + 6} y={Y(170) - 12} s={16} c={RED}>85% threshold</T>
        {sex === "f" && <path d={`M${X(50)} ${Y(0.8 * 170)}L${X(70)} ${Y(0.8 * 150)}`} stroke={RED} strokeWidth="3.4" strokeDasharray="2 7" strokeLinecap="round" />}
        {sex === "f" && <T x={X(70) - 4} y={Y(0.8 * 150) + 22} a="end" s={16} c={RED}>80% (proposed)</T>}
        <path d={`M${X(age)} 40V350`} stroke={GREY} strokeDasharray="3 5" />
        <circle cx={X(age)} cy={Y(M)} r="7" fill={INK} /><T x={X(age) - 10} y={Y(M) - 14} a="end" s={16} f={SERIF} w={700}>{M}</T>
        <Knob d="pk" x={X(age)} y={Y(pk)} c={ok ? INK : RED} r={13} /><T x={X(age) + 22} y={Y(pk) + 6} s={17} f={SERIF} w={700} c={ok ? INK : RED}>{pk}</T>
      </svg>
    </Shell>
  );
}
