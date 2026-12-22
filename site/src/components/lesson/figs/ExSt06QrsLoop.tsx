// ST lesson, fig. 6: frontal QRS and T loops in old inferior infarction, rotated to the right during exercise. Loop shapes and the rotation (up to 45 degrees) are drawn, not measured.
import { useState } from "react";
import { Shell, Seg, Slider, Read, INK, RED, GREY } from "./ui";
import { T, Paper, gs, line } from "./exkit";

const rad = (d: number) => (d * Math.PI) / 180;
const P = (a: number, r: number): [number, number] => [r * Math.cos(rad(a)), r * Math.sin(rad(a))]; // angle clockwise from patient's left, 90 = down
// QRS loop: starts at the origin, first goes up and left-ward (away from the dead inferior wall), swings through the maximum, returns from the lower side
const QRS = [[0, 0], P(-62, 0.35), P(-62, 0.78), P(-34, 1.0), P(0, 0.95), P(28, 0.65), P(40, 0.3), [0, 0]] as [number, number][];
const TAXIS = -10, TMAG = 0.62; // T vector at rest (inverted in III)
function spline(pts: [number, number][], n: number) { // Catmull-Rom through the points
  const out: [number, number][] = [], g = (i: number) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let s = 0; s < pts.length - 1; s++) for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t, p0 = g(s - 1), p1 = g(s), p2 = g(s + 1), p3 = g(s + 2);
    out.push([0, 1].map((c) => 0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3)) as [number, number]); }
  out.push(pts[pts.length - 1]); return out;
}
const rot = (p: [number, number], d: number): [number, number] => [p[0] * Math.cos(rad(d)) - p[1] * Math.sin(rad(d)), p[0] * Math.sin(rad(d)) + p[1] * Math.cos(rad(d))];
const III = (p: [number, number]) => p[0] * Math.cos(rad(120)) + p[1] * Math.sin(rad(120));
const O = [165, 190], S = 150;
export default function ExSt06QrsLoop() {
  const [ex, setEx] = useState(60), [which, setWhich] = useState<"q" | "t">("q");
  const D = (ex / 100) * 45, base = spline(QRS, 8);
  const loop = (d: number) => base.map((p) => rot(p, d));
  const qrsV = (d: number) => loop(d).map(III);
  const tV = (d: number) => TMAG * Math.cos(rad(TAXIS + d - 120));
  const qrs = (d: number) => { const v = qrsV(d), n = v.length - 1; return (t: number) => (t < 0 || t > 0.09 ? 0 : v[Math.round((t / 0.09) * n)]); };
  const trace = (d: number) => { const q = qrs(d), tv = tV(d); return (t: number) => q(t) + gs(t, 0.3, 0.06, tv); };
  const X = (t: number) => 330 + (t + 0.05) * 390, Y = (v: number) => 205 - v * 125, cur = trace(D), rest = trace(0);
  const qMin = Math.min(...qrsV(D)), rMax = Math.max(...qrsV(D), 0);
  const mapP = (p: [number, number]) => `${O[0] + p[0] * S} ${O[1] + p[1] * S}`;
  const tAng = TAXIS + D, tLoop: [number, number][] = Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * 2 * Math.PI; return rot([TMAG * (0.5 + 0.5 * Math.cos(a - Math.PI)) * 1, 0.17 * Math.sin(a)], tAng); });
  const show = which === "q" ? loop(D) : tLoop, ghost = which === "q" ? loop(0) : Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * 2 * Math.PI; return rot([TMAG * (0.5 + 0.5 * Math.cos(a - Math.PI)), 0.17 * Math.sin(a)], TAXIS); });
  const proj = show.filter((_, i) => i % 6 === 0).map((p) => { const k = III(p); return `M${mapP(p)}L${O[0] + k * Math.cos(rad(120)) * S} ${O[1] + k * Math.sin(rad(120)) * S}`; }).join("");
  return (
    <Shell schematic
      controls={<>
        <Slider label="Exercise" value={ex} min={0} max={100} step={5} onChange={setEx} show={ex === 0 ? "Rest" : ex === 100 ? "Peak" : `${ex}% to peak`} />
        <Seg label="Loop shown" value={which} options={[["q", "QRS loop"], ["t", "T-wave loop"]]} onChange={setWhich} />
      </>}
      readouts={<>
        <Read label="Q wave in III" value={`${(Math.abs(qMin) * 10).toFixed(1)} mm deep`} tone={ex ? "ink" : "red"} />
        <Read label="R wave in III" value={rMax > 0.03 ? `${(rMax * 10).toFixed(1)} mm` : "none"} />
        <Read label="T wave in III" value={tV(D) < -0.05 ? "inverted" : tV(D) < 0.05 ? "flat" : "upright"} />
        <p className="fx-note">Rightward rotation of the loop puts more of the late QRS vector on the positive side of lead III: the Q shrinks and the R grows. Harmless. Loop shapes and the rotation are drawn after ref 1, 1.5; the 45 degrees at Peak is arbitrary, not a measured axis shift.</p>
      </>}>
      <svg className="ex" viewBox="0 0 560 370" role="img" aria-label="Frontal QRS loop and lead III">
        {[[120, "III", RED], [-150, "aVR", GREY]].map(([a, n, c]) => <g key={n as string}><path d={`M${O[0] - 150 * Math.cos(rad(a as number))} ${O[1] - 150 * Math.sin(rad(a as number))}L${O[0] + 150 * Math.cos(rad(a as number))} ${O[1] + 150 * Math.sin(rad(a as number))}`} stroke={c as string} strokeWidth={n === "III" ? 2.4 : 1.6} strokeDasharray={n === "III" ? undefined : "5 5"} />
          <T x={O[0] + 162 * Math.cos(rad(a as number))} y={O[1] + 162 * Math.sin(rad(a as number)) + 5} a="middle" s={17} w={700} c={c as string}>{n as string}</T></g>)}
        <path d={proj} stroke={RED} strokeWidth="1.4" strokeDasharray="3 4" opacity=".7" />
        <path d={ghost.map((p, i) => `${i ? "L" : "M"}${mapP(p)}`).join("")} fill="none" stroke={GREY} strokeWidth="3" strokeDasharray="5 5" />
        <path d={show.map((p, i) => `${i ? "L" : "M"}${mapP(p)}`).join("")} fill="none" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <circle cx={O[0]} cy={O[1]} r="6" fill={INK} /><T x="546" y="362" s={14} a="end" c={GREY}>frontal plane; patient's left is to the right</T>
        <Paper x={324} y={120} w={226} h={230} /><path d="M324 205H550" stroke="rgba(222,102,94,.7)" strokeDasharray="2 6" /><T x="334" y="146" s={24} w={700}>III</T>
        <path d={line(rest, -0.05, 0.5, 220, X, Y)} fill="none" stroke={GREY} strokeWidth="3" strokeDasharray="5 5" />
        <path d={line(cur, -0.05, 0.5, 220, X, Y)} fill="none" stroke={INK} strokeWidth="4.2" strokeLinejoin="round" />
        <T x="544" y="344" a="end" s={14} c={GREY}>grey dashed: at rest</T>
      </svg>
    </Shell>
  );
}
