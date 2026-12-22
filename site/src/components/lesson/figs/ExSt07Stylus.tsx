// ST lesson, fig. 7: a second-order stylus (teaching model, not a real printer) driven by a drawn rS beat in V2.
import { useMemo, useState } from "react";
import { Shell, Seg, Slider, Read, INK, RED, GREY } from "./ui";
import { T, Paper, gs, sig, line } from "./exkit";

const FN = 30, W0 = 2 * Math.PI * FN, RR = 0.8, T0 = 0.18; // stylus natural frequency (Hz, rad/s), beat spacing, first R time
const beat = (t: number) => gs(t, -0.16, 0.022, 0.8) + gs(t, -0.012, 0.008, 1.5) + gs(t, 0.004, 0.008, 2) + gs(t, 0.026, 0.009, -18) + 5 * gs(t, 0.27, 0.06, 1) * sig((t - 0.05) / 0.01); // small r, deep S, flat true ST, upright T (mm)
const truth = (t: number) => { let y = 0; for (let k = -2; k < 4; k++) y += beat(t - T0 - k * RR); return y; };
function simulate(zeta: number) { // y'' + 2 z w y' + w^2 y = w^2 u(t); returns the trace sampled every 1 ms from t = 0
  const dt = 0.0005, out: number[] = []; let y = 0, v = 0;
  for (let i = -1200; i <= 4400; i++) { const t = i * dt; v += dt * (W0 * W0 * (truth(t) - y) - 2 * zeta * W0 * v); y += dt * v; if (i >= 0 && i % 2 === 0) out.push(y); }
  return out;
}
export default function ExSt07Stylus() {
  const [z, setZ] = useState(0.3), [avg, setAvg] = useState<"raw" | "avg">("raw");
  const tr = useMemo(() => simulate(z), [z]);
  const raw = (t: number) => tr[Math.max(0, Math.min(tr.length - 1, Math.round(t * 1000)))];
  const X = (t: number) => 20 + t * 340, Y = (v: number) => 120 - v * 10;
  const tJ = T0 + RR + 0.06, stRaw = raw(tJ + 0.02) - truth(tJ + 0.02), st = avg === "raw" ? stRaw : 0;
  const kind = z < 0.6 ? "under-damped: rings after the QRS" : z <= 1.3 ? "near critical damping: trace matches the beat" : "over-damped: lags behind the beat";
  return (
    <Shell schematic
      controls={<>
        <Slider label="Damping ratio (zeta)" value={z} min={0.2} max={2.5} step={0.05} onChange={setZ} show={z.toFixed(2)} />
        <Seg label="Display" value={avg} options={[["raw", "Raw trace"], ["avg", "Averaged beat"]]} onChange={setAvg} />
      </>}
      readouts={<>
        <Read label="Stylus" value={avg === "avg" ? "averaged: clean" : kind.split(":")[0]} />
        <Read label="Fake ST at J + 20 ms" value={`${st >= 0 ? "+" : "−"}${Math.abs(st).toFixed(1)} mm`} tone={Math.abs(st) >= 1 ? "red" : "ink"} />
        <p className="fx-note" style={{ color: INK, fontSize: 17 }}>{avg === "avg" ? "The averaged beat is free of the error at every setting." : kind[0].toUpperCase() + kind.slice(1) + "."}</p>
        <p className="fx-note">Teaching model, not the transfer function of any printer. Cases (refs 3, 4): 6 consecutive asymptomatic persons with ST elevation in V1 to V3, and 4 cases with a deviation also present at rest.</p>
      </>}>
      <svg className="ex" viewBox="0 0 560 320" role="img" aria-label={`Stylus damping ${z}: ${kind}`}>
        <Paper x={20} y={10} w={520} h={260} />
        <path d="M20 120H540" stroke="rgba(222,102,94,.6)" strokeDasharray="2 6" />
        <path d={line(truth, 0, 1.5, 450, X, Y)} fill="none" stroke={GREY} strokeWidth="2.6" strokeDasharray="5 5" />
        <path d={line(avg === "raw" ? raw : truth, 0, 1.5, 750, X, Y)} fill="none" stroke={avg === "raw" && Math.abs(st) >= 1 ? RED : INK} strokeWidth="4" strokeLinejoin="round" />
        <T x="28" y="36" s={24} w={700}>V2</T><T x="124" y="300" s={14} c={GREY}>grey: the true beat</T>
        <path d={`M${X(tJ + 0.02)} 40V${Y(0) + 4}`} stroke={RED} strokeWidth="2" strokeDasharray="3 4" /><T x={X(tJ + 0.02) + 6} y="58" s={14} c={RED}>J + 20 ms</T>
        <T x="540" y="302" a="end" s={14} c={GREY}>25 mm/s, 10 mm/mV</T>
      </svg>
    </Shell>
  );
}
