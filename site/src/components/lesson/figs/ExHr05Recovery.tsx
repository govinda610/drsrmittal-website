// Heart-rate lesson, fig. 5: three recovery patterns (57, 22, 16 normal persons, ref 3). Group sizes and the two findings are measured; curve shapes are drawn.
import { useState } from "react";
import { Shell, Seg, Read, INK, RED, GREY } from "./ui";
import { T, Knob, useDrag, clamp, SERIF } from "./exkit";

const KT = [0, 1, 2, 3, 5, 7];
const SHAPE: Record<string, number[]> = { "1": [0, 0.55, 0.75, 0.88, 0.96, 0.985], "2": [0, 0.3, 0.6, 0.88, 0.96, 0.985], "3": [0, 0.45, 0.67, 0.89, 0.96, 0.985] };
const N: Record<string, string> = { "1": "57 persons: largest fall in minute 1", "2": "22 persons: largest fall in minutes 2 and 3", "3": "16 persons: similar fall in minute 1 and minutes 2–3" };
const PRE = 80, FLOOR = 86; // pre-exercise rate and the level the curve approaches (never reached by minute 7)
function mono(xs: number[], ys: number[]) { // monotone cubic Hermite
  const n = xs.length, d = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i])), m = [d[0]];
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2); m.push(d[n - 2]);
  for (let i = 0; i < n - 1; i++) { if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; } const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b; if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; } }
  return (x: number) => { let i = Math.min(n - 2, Math.max(0, xs.findIndex((v) => v > x) - 1)); if (x >= xs[n - 1]) i = n - 2; const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1]; };
}
const X = (t: number) => 104 + (t / 7) * 426, Y = (b: number) => 340 - ((b - 60) / 150) * 290, B = (y: number) => 60 + ((340 - y) / 290) * 150;

export default function ExHr05Recovery() {
  const [g, setG] = useState("1"), [pk, setPk] = useState(175), [t, setT] = useState(3);
  const d = useDrag((k, x, y) => k === "pk" ? setPk(Math.round(clamp(B(y), 140, 200))) : setT(Math.round(clamp(((x - 104) / 426) * 7, 0, 7) * 10) / 10));
  const f = mono(KT, SHAPE[g].map((s) => s * (pk - FLOOR)));
  const hr = (tt: number) => pk - f(tt), fall = f(t);
  const pts = Array.from({ length: 71 }, (_, i) => `${i ? "L" : "M"}${X(i / 10).toFixed(1)} ${Y(hr(i / 10)).toFixed(1)}`).join("");
  const low = f(3) < 50;
  return (
    <Shell schematic
      controls={<>
        <Seg label="Recovery group" value={g} options={[["1", "Group 1"], ["2", "Group 2"], ["3", "Group 3"]]} onChange={setG} />
        <Seg label="Read the fall at minute" value={String(t)} options={[["1", "1"], ["3", "3"], ["5", "5"], ["7", "7"]]} onChange={(v) => setT(+v)} />
        <p className="fx-note">Drag the red handle for the peak, the black one along the time axis.</p>
      </>}
      readouts={<>
        <p className="fx-note" style={{ color: INK, fontSize: 17 }}>{N[g]} (ref 3).</p>
        <Read label={`Heart rate at minute ${t}`} value={`${Math.round(hr(t))} bpm`} />
        <Read label="Fall from peak" value={`${Math.round(fall)} bpm`} tone={t === 3 && low ? "red" : "ink"} />
        <p className="fx-note">Measured (ref 3): every person fell 50 bpm or more in 3 minutes and none reached the pre-exercise rate by minute 7. Curve shapes follow the written description; the pre-exercise level here (80 bpm) is drawn for teaching.</p>
      </>}>
      <svg viewBox="0 0 560 400" role="img" aria-label={`Recovery group ${g}: from ${pk} bpm, fall ${Math.round(fall)} at minute ${t}`} {...d}>
        <rect x={X(3)} y={Y(pk)} width={X(7) - X(3)} height={Y(pk - 50) - Y(pk)} fill="rgba(209,18,43,.12)" />
        <T x={X(7) - 6} y={Y(pk) + 22} a="end" s={14} c={RED}>proposed abnormal zone</T>
        <path d="M96 36V340H540" stroke={INK} strokeWidth="2.4" fill="none" />
        {[80, 120, 160, 200].map((v) => <g key={v}><path d={`M96 ${Y(v)}H540`} stroke="rgba(21,22,26,.1)" /><T x="72" y={Y(v) + 6} a="end" s={16}>{v}</T></g>)}
        {[0, 1, 2, 3, 4, 5, 6, 7].map((m) => <T key={m} x={X(m)} y="368" a="middle" s={16}>{m ? `R${m}` : "Pk"}</T>)}
        <path d={`M96 ${Y(pk - 50)}H${X(3)}`} stroke={RED} strokeWidth="2.6" strokeDasharray="6 5" />
        <T x={X(3) - 8} y={Y(pk - 50) - 8} a="end" s={14} c={RED} halo="#fffdfb">peak − 50 at R3</T>
        <path d={`M96 ${Y(PRE)}H540`} stroke={GREY} strokeWidth="2.4" strokeDasharray="3 6" /><T x="110" y={Y(PRE) + 22} s={14} c={GREY}>Pre-exercise rate: not reached</T>
        <path d={pts} fill="none" stroke={INK} strokeWidth="5.5" strokeLinecap="round" />
        <path d={`M${X(t)} 40V340`} stroke={INK} strokeDasharray="3 5" /><circle cx={X(t)} cy={Y(hr(t))} r="8" fill={INK} />
        <Knob d="t" x={X(t)} y={338} c={INK} r={10} />
        <Knob d="pk" x={X(0)} y={Y(pk)} /><T x={X(0) + 18} y={Y(pk) - 14} s={17} f={SERIF} w={700}>{pk}</T>
      </svg>
    </Shell>
  );
}
