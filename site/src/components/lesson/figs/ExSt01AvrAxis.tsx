// ST lesson, fig. 1: why diffuse subendocardial ischemia points the ST vector to aVR. Pure model: equal wall weights, standard hexaxial angles.
import { useState } from "react";
import { Shell, Seg, Read, INK, RED, GREY } from "./ui";
import { T, Knob, useDrag, MONO } from "./exkit";

const rad = (d: number) => (d * Math.PI) / 180;
// outward normal of each wall in the frontal plane (degrees, 0 = patient's left, +90 = down). Opposing walls are exact opposites in the model.
const WALLS: Record<string, { n: number; name: string }> = {
  apex: { n: 60, name: "Apex" }, anterior: { n: -90, name: "Anterior" }, lateral: { n: 0, name: "Lateral" }, inferior: { n: 90, name: "Inferior" }, septal: { n: 180, name: "Septal" },
};
const LEADS: [string, number][] = [["aVL", -30], ["I", 0], ["II", 60], ["aVF", 90], ["III", 120], ["aVR", -150]];
const C = [150, 195], A = 128, B = 82, PHI = 60;
const rEll = (th: number, a = A, b = B) => { const u = Math.cos(rad(th - PHI)), v = Math.sin(rad(th - PHI)); return 1 / Math.sqrt((u / a) ** 2 + (v / b) ** 2); };
const pt = (th: number, k = 1, off = 0) => [C[0] + (rEll(th) * k + off) * Math.cos(rad(th)), C[1] + (rEll(th) * k + off) * Math.sin(rad(th))];
const ring = (th0: number, th1: number) => { const o: string[] = [], i: string[] = []; for (let t = th0; t <= th1; t += 4) { o.push(pt(t).join(" ")); i.push(pt(t, 0.58).join(" ")); } return `M${o.join("L")}L${i.reverse().join("L")}Z`; };
const arrow = (x0: number, y0: number, x1: number, y1: number, c: string, w: number) => { const a = Math.atan2(y1 - y0, x1 - x0), h = 9 + w * 2.2, p = (k: number) => `M${x1} ${y1}l${-h * Math.cos(a + k)} ${-h * Math.sin(a + k)}`; return <path d={`M${x0} ${y0}L${x1} ${y1}${p(0.5)}${p(-0.5)}`} stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" fill="none" />; };

export default function ExSt01AvrAxis() {
  const [mode, setMode] = useState<"out" | "in">("in"), [wall, setWall] = useState("all"), [last, setLast] = useState(60);
  const d = useDrag((_, x, y) => {
    const th = (Math.atan2(y - C[1], x - C[0]) * 180) / Math.PI, dist = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);
    const best = Object.entries(WALLS).sort((p, q) => dist(th, p[1].n) - dist(th, q[1].n))[0]; setWall(best[0]); setLast(best[1].n);
  });
  const ids = wall === "all" ? Object.keys(WALLS) : [wall], sgn = mode === "out" ? 1 : -1;
  const net = ids.reduce((s, k) => [s[0] + sgn * Math.cos(rad(WALLS[k].n)), s[1] + sgn * Math.sin(rad(WALLS[k].n))], [0, 0]);
  const proj = LEADS.map(([n, a]) => [n, a, net[0] * Math.cos(rad(a)) + net[1] * Math.sin(rad(a))] as [string, number, number]);
  const top = [...proj].sort((p, q) => Math.abs(q[2]) - Math.abs(p[2]))[0], mag = Math.hypot(net[0], net[1]);
  const clean = (v: number) => (Math.abs(v) < 0.01 ? 0 : v);
  return (
    <Shell schematic
      controls={<>
        <Seg label="Where the injury is" value={mode} options={[["out", "Transmural"], ["in", "Subendocardial"]]} onChange={setMode} />
        <Seg label="Which wall" value={wall} options={[...Object.entries(WALLS).map(([k, w]) => [k, w.name] as [string, string]), ["all", "Diffuse"]]} onChange={(v) => { setWall(v); if (v !== "all") setLast(WALLS[v].n); }} />
        <p className="fx-note">Or drag the red handle around the ventricle.</p>
      </>}
      readouts={<>
        <Read label="Net ST vector" value={mag < 0.05 ? "zero" : `${Math.round(((Math.atan2(net[1], net[0]) * 180) / Math.PI))}°`} />
        <Read label="Largest lead" value={mag < 0.05 ? "none" : `${top[0]} ${top[2] > 0 ? "up" : "down"}`} tone={top[0] === "aVR" && top[2] > 0 ? "red" : "ink"} />
        <p className="fx-note">{wall === "all" && mode === "in" ? "Diffuse subendocardial: opposing walls cancel; the apex vector is left and points to the right shoulder, so aVR rises and II falls." : wall === "all" ? "Diffuse transmural: opposing walls cancel; only the apex vector is left, pointing out of the apex." : `${WALLS[wall].name} wall alone: ${mode === "out" ? "the vector points out to the epicardium" : "the vector points into the cavity"}.`}</p>
        <p className="fx-note">No numbers are drawn. Wall weights are equal, so the cancellation is exact in the model, not in a patient (ref 1, 1.10 and 1.12).</p>
      </>}>
      <svg viewBox="0 0 560 495" role="img" aria-label="Frontal section of the left ventricle with ST vectors and the six limb leads" {...d}>
        <path d={ring(-180, 180)} fill={wall === "all" ? "rgba(209,18,43,.14)" : "none"} stroke="none" />
        {wall !== "all" && <path d={ring(WALLS[wall].n - 40, WALLS[wall].n + 40)} fill="rgba(209,18,43,.22)" />}
        <path d={Array.from({ length: 91 }, (_, i) => `${i ? "L" : "M"}${pt(i * 4).join(" ")}`).join("") + "Z"} fill="none" stroke={INK} strokeWidth="4" />
        <path d={Array.from({ length: 91 }, (_, i) => `${i ? "L" : "M"}${pt(i * 4, 0.58).join(" ")}`).join("") + "Z"} fill="none" stroke={GREY} strokeWidth="2" strokeDasharray="4 5" />
        <T x="30" y="34" s={15} c={GREY}>left ventricle, frontal section</T><T x={pt(60, 1, 18)[0]} y={pt(60, 1, 18)[1] + 14} a="middle" s={15} c={GREY}>apex</T>
        {ids.map((k) => { const p = pt(WALLS[k].n), q = pt(WALLS[k].n, 1, sgn * 52); return <g key={k}>{arrow(p[0], p[1], q[0], q[1], RED, 3)}</g>; })}
        {mag > 0.05 && arrow(C[0], C[1] + 24, C[0] + net[0] * 46, C[1] + 24 + net[1] * 46, INK, 6)}
        {wall !== "all" && <Knob d="w" x={pt(last, 1, 30)[0]} y={pt(last, 1, 30)[1]} />}
        <g transform="translate(410 140)">
          {LEADS.map(([n, a]) => <g key={n}><path d={`M${-92 * Math.cos(rad(a))} ${-92 * Math.sin(rad(a))}L${92 * Math.cos(rad(a))} ${92 * Math.sin(rad(a))}`} stroke={n === "aVR" ? RED : "rgba(21,22,26,.35)"} strokeWidth={n === "aVR" ? 3 : 1.6} />
            <T x={112 * Math.cos(rad(a))} y={112 * Math.sin(rad(a)) + 6} a="middle" s={16} c={n === "aVR" ? RED : INK}>{n}</T></g>)}
          {mag > 0.05 && arrow(0, 0, net[0] * 60, net[1] * 60, INK, 5)}
        </g>
        <T x="410" y="274" a="middle" s={13} c={GREY}>limb leads at their angles</T>
        <g transform="translate(0 418)"><path d="M40 0H540" stroke={INK} strokeWidth="2" />
          {proj.map(([n, , v], i) => { const x = 70 + i * 84, h = clean(v) * 42; return <g key={n}><rect x={x} y={h > 0 ? -h : 0} width="46" height={Math.max(2, Math.abs(h))} fill={h > 0 ? RED : "none"} stroke={h > 0 ? RED : INK} strokeWidth="2.6" /><T x={x + 23} y={h > 0 ? 24 : -h + 22} a="middle" s={16} f={MONO}>{n}</T></g>; })}
          <T x="540" y="-62" a="end" s={14} c={GREY}>ST up ↑ / down ↓ in each lead</T></g>
      </svg>
    </Shell>
  );
}
