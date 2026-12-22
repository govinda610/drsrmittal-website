// U-wave lesson, fig. 1: end of the T wave by the tangent in V2, then is the V3 deflection part of the T wave or a U wave? Drawn leads, no timings quoted by the source.
import { useState } from "react";
import { Shell, Seg, Slider, Read, INK, RED, GREY } from "./ui";
import { T, Knob, Paper, useDrag, clamp, gs, line } from "./exkit";

const PX = 640, X = (t: number) => 40 + t * PX, TX = (x: number) => (x - 40) / PX;
const v2 = (t: number) => gs(t, 0, 0.011, 6) + gs(t, 0.03, 0.012, -8) + gs(t, 0.2, 0.062, 6.5) + gs(t, -0.16, 0.022, 0.8);
const base3 = (t: number) => gs(t, 0, 0.011, 9) + gs(t, 0.03, 0.012, -5) + gs(t, 0.2, 0.066, 8) + gs(t, -0.16, 0.022, 0.8);
// tangent method: steepest point of the descending limb, followed to the baseline
let best = 0.2, slope = 0; for (let t = 0.2; t < 0.4; t += 0.001) { const s = (v2(t + 0.001) - v2(t)) / 0.001; if (s < slope) { slope = s; best = t; } }
const tTan = best - v2(best) / slope;
export default function ExU01BifidTangent() {
  const [cur, setCur] = useState(0.3), [start, setStart] = useState(0.34), [hint, setHint] = useState(false);
  const d = useDrag((_, x) => setCur(Math.round(clamp(TX(x), 0.15, 0.62) * 1000) / 1000));
  const c = start + 0.06, v3 = (t: number) => base3(t) + gs(t, c, 0.03, 1.6);
  const isT = start < cur, off = Math.round((cur - tTan) * 1000), ok = Math.abs(off) <= 15;
  const Y2 = (v: number) => 145 - v * 9, Y3 = (v: number) => 305 - v * 9;
  return (
    <Shell schematic
      controls={<>
        <p className="fx-note">Drag the red handle to where the T wave in V2 comes back to the baseline.</p>
        <Slider label="Start of the V3 deflection" value={start} min={0.2} max={0.55} step={0.005} onChange={setStart} show={`${Math.round(start * 1000)} ms`} />
        <Seg label="Help" value={hint ? "on" : "off"} options={[["off", "Hide tangent"], ["on", "Show tangent"]]} onChange={(v) => setHint(v === "on")} />
      </>}
      readouts={<>
        <Read label="The V3 deflection is" value={isT ? "Part of the T wave" : "A U wave"} tone={isT ? "ink" : "red"} />
        <Read label="Cursor" value={`${Math.round(cur * 1000)} ms`} />
        <p className="fx-note" style={{ color: INK, fontSize: 17 }}>{ok ? "The cursor sits on the end of the T wave." : off < 0 ? "The cursor is too early: the T wave has not ended yet." : "The cursor is too late: the T wave ended earlier."} {isT ? "It starts before that line: the terminal part (x) of the T wave." : "It starts after that line: a separate wave."}</p>
        <p className="fx-note">Drawn leads to show the method of comparing the QT interval in other leads (ref 1). No amplitudes or timings are quoted by the source.</p>
      </>}>
      <svg viewBox="0 0 560 430" role="img" aria-label="Leads V2 and V3 with a vertical cursor at the end of the T wave" {...d}>
        <Paper x={40} y={20} w={500} h={160} /><Paper x={40} y={180} w={500} h={160} />
        <path d={`M40 145H540M40 305H540`} stroke="rgba(222,102,94,.6)" strokeDasharray="2 6" />
        <path d={line(v2, -0.05, 0.7, 380, X, Y2)} fill="none" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        <path d={line(v3, -0.05, 0.7, 380, X, Y3)} fill="none" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        <T x="532" y="46" a="end" s={22} w={700}>V2</T><T x="532" y="206" a="end" s={22} w={700}>V3</T>
        {hint && <path d={`M${X(best - 0.05)} ${Y2(v2(best) - slope * 0.05)}L${X(tTan + 0.03)} ${Y2(slope * 0.03)}`} stroke={RED} strokeWidth="2.6" strokeDasharray="6 5" />}
        {hint && <circle cx={X(tTan)} cy={Y2(0)} r="6" fill="none" stroke={RED} strokeWidth="3" />}
        <path d={`M${X(cur)} 20V360`} stroke={ok ? INK : RED} strokeWidth="3.4" />
        <T x={X(start + 0.06)} y={Y3(0) + 30} a="middle" s={17} w={700} c={isT ? INK : RED} halo="#fff8f4">{isT ? "x: part of the T wave" : "U wave"}</T>
        <path d="M40 380H540" stroke={INK} strokeWidth="2.4" /><T x="540" y="426" a="end" s={14} c={GREY}>time after the R wave, ms</T>
        {[0, 0.2, 0.4, 0.6].map((t) => <g key={t}><path d={`M${X(t)} 374v12`} stroke={INK} strokeWidth="2.4" /><T x={X(t)} y="402" a="middle" s={15}>{Math.round(t * 1000)}</T></g>)}
        <rect data-d="c" x={X(cur) - 22} y="20" width="44" height="340" fill="transparent" /><Knob d="c" x={X(cur)} y={380} />
      </svg>
    </Shell>
  );
}
