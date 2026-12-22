// U-wave lesson, fig. 3: the averaged beat only holds what the window includes. Drawn strip; baseline wander is seeded noise.
import { useMemo, useState } from "react";
import { Shell, Slider, Read, Seg, INK, RED, GREY } from "./ui";
import { T, Knob, Paper, useDrag, clamp, gs, line } from "./exkit";

const RR = 0.8, N = 6, T_U = 0.47;
const beat = (t: number) => gs(t, -0.17, 0.022, 0.1) + gs(t, -0.02, 0.008, -0.08) + gs(t, 0, 0.011, 1) + gs(t, 0.025, 0.009, -0.2) + gs(t, 0.27, 0.06, 0.35) + gs(t, T_U, 0.04, 0.12);
function rng(seed: number) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export default function ExU03Averaging() {
  const [L, setL] = useState(-0.2), [Rr, setRr] = useState(0.4), [noise, setNoise] = useState(0.5), [seed, setSeed] = useState(7);
  const d = useDrag((k, x) => { const t = (x - 30) / 100 - 0.25 - 2 * RR; if (k === "L") setL(Math.round(clamp(t, -0.25, -0.05) * 100) / 100); else setRr(Math.round(clamp(t, 0.25, 0.7) * 100) / 100); });
  const w = useMemo(() => { const r = rng(seed); return Array.from({ length: N }, () => [r() - 0.5, r() - 0.5, r() * 6.28]); }, [seed]);
  const wob = (k: number, t: number) => noise * 0.28 * (w[k][0] * 2 + w[k][1] * 2 * (t / RR) + 0.6 * Math.sin(w[k][2] + t * 5.5));
  const raw = (k: number) => (t: number) => beat(t) + wob(k, t);
  const avg = (t: number) => { let s = 0; for (let k = 0; k < N; k++) s += raw(k)(t); return s / N; };
  const XR = (k: number, t: number) => 30 + (0.25 + k * RR + t) * 100, YR = (v: number) => 112 - v * 62;
  const XA = (t: number) => 40 + (t + 0.25) * 455, YA = (v: number) => 360 - v * 150;
  const uIn = Rr >= T_U + 0.08 ? "included" : Rr >= T_U ? "partly included" : "cropped";
  return (
    <Shell schematic
      controls={<>
        <Slider label="Window starts" value={L} min={-0.25} max={-0.05} step={0.01} onChange={setL} show={`${Math.round(L * 1000)} ms`} />
        <Slider label="Window ends" value={Rr} min={0.25} max={0.7} step={0.01} onChange={setRr} show={`${Math.round(Rr * 1000)} ms`} />
        <Slider label="Baseline wander" value={noise} min={0} max={1} step={0.05} onChange={setNoise} show={`${Math.round(noise * 100)}%`} />
        <Seg label="Noise" value="" options={[["", "New random wander"]]} onChange={() => setSeed((s) => s + 1)} />
      </>}
      readouts={<>
        <Read label="U wave in the average" value={uIn} tone={uIn === "cropped" ? "red" : "ink"} />
        <p className="fx-note" style={{ color: INK, fontSize: 17 }}>{uIn === "cropped" ? "The window stops at the end of the T wave, so the U wave lies outside it." : "The right edge is past the U wave, so the average contains it."} Averaging six beats makes the baseline smoother than any single beat.</p>
        <p className="fx-note">The strip is drawn. That a treadmill report's averaged beat covers P to the end of T is from ref 1; the benefit of multi-beat averaging for U waves after exercise is from ref 10.</p>
      </>}>
      <svg viewBox="0 0 560 440" role="img" aria-label={`Six beats and their average, window ${L} to ${Rr} s`} {...d}>
        <Paper x={30} y={20} w={520} h={140} />
        {Array.from({ length: N }, (_, k) => <g key={k}>
          <rect x={XR(k, L)} y="20" width={(Rr - L) * 100} height="140" fill="rgba(21,22,26,.08)" /><path d={`M${XR(k, L)} 20V160M${XR(k, Rr)} 20V160`} stroke={INK} strokeWidth="2" />
          <path d={line(raw(k), -0.3, 0.5, 80, (t) => XR(k, t), YR)} fill="none" stroke={INK} strokeWidth="2.6" /></g>)}
        <Knob d="L" x={XR(2, L)} y={176} r={9} hit={26} /><Knob d="R" x={XR(2, Rr)} y={176} r={9} hit={26} />
        <T x="536" y="148" a="end" s={15} w={700} halo="#fff8f4">raw beats, window shaded</T>
        <Paper x={40} y={200} w={500} h={190} />
        <rect x={40} y="200" width={Math.max(0, XA(L) - 40)} height="190" fill="rgba(21,22,26,.14)" /><rect x={XA(Rr)} y="200" width={Math.max(0, 540 - XA(Rr))} height="190" fill="rgba(21,22,26,.14)" />
        <path d={line(avg, L, Rr, 220, XA, YA)} fill="none" stroke={RED} strokeWidth="4.4" strokeLinejoin="round" />
        <T x="532" y="224" a="end" s={16} w={700}>average inside the window</T>
        <T x={XA(T_U)} y={YA(0.12) - 54} a="middle" s={16} c={uIn === "cropped" ? GREY : RED} w={700}>{uIn === "cropped" ? "U: cropped" : "U wave"}</T>
        <T x="540" y="428" a="end" s={14} c={GREY}>grey: outside the window</T>
      </svg>
    </Shell>
  );
}
