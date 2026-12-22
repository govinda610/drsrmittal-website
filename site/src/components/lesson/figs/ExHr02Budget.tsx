// Heart-rate lesson, fig. 2: the pre-exercise jump is paid back in stage 1. Presets are measured (ref 1); the line between them is a straight interpolation.
import { useState } from "react";
import { Shell, Seg, Read, INK, RED, GREY } from "./ui";
import { T, Knob, useDrag, clamp, MONO, SERIF } from "./exkit";

const SUP = 74.4, MPHR = 176.6; // supine mean (ref 1); MPHR of the group derived from 74.4 bpm = 42.1%
const PRE: [number, number][] = [[14.8, 38.3], [38.8, 4], [44.8, -5]]; // stage-1 gain: 38.3 / under 5 / mild fall (4 and -5 are drawn values)
const gain1 = (g: number) => { const [a, b] = g < 38.8 ? [PRE[0], PRE[1]] : [PRE[1], PRE[2]]; return a[1] + ((b[1] - a[1]) * (g - a[0])) / (b[0] - a[0]); };
const Y = (v: number) => 330 - ((v - 60) / 80) * 280, V = (y: number) => 60 + ((330 - y) / 280) * 80;

export default function ExHr02Budget() {
  const [g, setG] = useState(14.8);
  const d = useDrag((_, __, y) => setG(Math.round(clamp(V(y) - SUP, 14, 45) * 10) / 10));
  const s1 = gain1(g), l2 = SUP + g, l3 = l2 + s1, neg = s1 < 0;
  const near = (v: number) => Math.abs(g - v) < 0.05;
  return (
    <Shell schematic
      controls={<>
        <Seg label="Set Ex start to a measured group mean" value={near(14.8) ? "a" : near(38.8) ? "b" : near(44.8) ? "c" : "x"}
          options={[["a", "Small 14.8"], ["b", "Large 38.8"], ["c", "Larger 44.8"]] as [string, string][]} onChange={(v) => setG(v === "a" ? 14.8 : v === "b" ? 38.8 : 44.8)} />
        <p className="fx-note">Or drag the red handle on the middle bar.</p>
      </>}
      readouts={<>
        <Read label="Pre-exercise gain" value={`+${g.toFixed(1)} bpm`} />
        <Read label="Stage 1 gain" value={`${s1 >= 0 ? "+" : "−"}${Math.abs(s1).toFixed(1)} bpm`} tone={neg ? "red" : "ink"} />
        <Read label="End of stage 1" value={`${Math.round(l3)} bpm (${Math.round((100 * l3) / MPHR)}%)`} />
        <p className="fx-note">Measured (ref 1): gains 14.8, 38.8, 44.8 bpm; stage 1 gains 38.3, under 5 and a mild fall. The line between the presets is a straight interpolation, not data.</p>
      </>}>
      <svg viewBox="0 0 560 400" role="img" aria-label={`Pre-exercise gain ${g} bpm, stage 1 gain ${s1.toFixed(0)} bpm`} {...d}>
        <rect x="40" y={Y(0.7 * MPHR)} width="500" height={Y(0.65 * MPHR) - Y(0.7 * MPHR)} fill="rgba(138,133,128,.22)" />
        <T x="48" y={Y(0.7 * MPHR) - 30} s={16} c={GREY}>target band</T><T x="48" y={Y(0.7 * MPHR) - 10} s={16} c={GREY}>65–70% of MPHR</T>
        <path d={`M40 ${Y(60)}H540M40 50V${Y(60)}`} stroke={INK} strokeWidth="2.4" fill="none" />
        {[60, 80, 100, 120, 140].map((v) => <g key={v}><path d={`M34 ${Y(v)}h6`} stroke={INK} strokeWidth="2" /><T x="30" y={Y(v) + 6} a="end" s={16}>{v}</T></g>)}
        <rect x="70" y={Y(SUP)} width="90" height={Y(60) - Y(SUP)} fill="none" stroke={INK} strokeWidth="3" />
        <rect x="235" y={Y(l2)} width="90" height={Y(SUP) - Y(l2)} fill="rgba(21,22,26,.12)" stroke={INK} strokeWidth="3" />
        <rect x="400" y={Math.min(Y(l2), Y(l3))} width="90" height={Math.max(3, Math.abs(Y(l3) - Y(l2)))} fill={neg ? "rgba(209,18,43,.25)" : "rgba(21,22,26,.12)"} stroke={neg ? RED : INK} strokeWidth="3" />
        <path d={`M160 ${Y(SUP)}H235M325 ${Y(l2)}H400`} stroke={INK} strokeDasharray="4 5" />
        <T x="115" y="372" a="middle" s={17}>Supine</T><T x="280" y="372" a="middle" s={17}>Ex start</T><T x="445" y="372" a="middle" s={17}>Stage 1</T>
        <T x="115" y={Y(SUP) - 8} a="middle" s={18}>74.4</T><T x="280" y={(Y(l2) + Y(SUP)) / 2 + 6} a="middle" s={20} f={SERIF} w={700}>+{g.toFixed(1)}</T>
        <T x="445" y={Math.min(Y(l2), Y(l3)) - 10} a="middle" s={18} c={neg ? RED : INK} f={SERIF}>{s1 >= 0 ? "+" : "−"}{Math.abs(s1).toFixed(1)}</T>
        <path d={`M392 ${Y(l3)}l-14 -9v18z`} fill={RED} /><path d={`M400 ${Y(l3)}H490`} stroke={RED} strokeWidth="3" />
        <Knob d="g" x={280} y={Y(l2)} />
      </svg>
    </Shell>
  );
}
