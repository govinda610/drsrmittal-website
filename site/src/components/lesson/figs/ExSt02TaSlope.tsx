// ST lesson, fig. 2: atrial repolarization (Ta) pushes onto the ST segment in aVR and II as the rate climbs. Drawn waveforms, not recordings.
import { useState } from "react";
import { Shell, Seg, Slider, Read, INK, RED, GREY } from "./ui";
import { T, gs, sig, line } from "./exkit";

const MM = 11, PX = 275; // px per mm of voltage, px per second (25 mm/s)
const PRs = (h: number) => 0.18 - 0.00045 * (h - 60), QTs = (h: number) => 0.4 * Math.sqrt(60 / h);
const taAmp = (h: number) => 0.04 + 0.16 * Math.pow((h - 60) / 110, 1.2); // mV, qualitative
const tf = (t: number) => Math.exp(-(((t - 0.03) / 0.05) ** 2) / 2);
function beat(t: number, h: number, s: number, isch: boolean) {
  const qt = QTs(h), pr = PRs(h);
  const w = sig((t - 0.03) / 0.005) * (1 - sig((t - 0.7 * qt) / 0.025));
  return s * (gs(t, -pr + 0.05, 0.022, 0.15) + gs(t, 0, 0.011, 1.0) + gs(t, -0.024, 0.007, -0.1) + gs(t, 0.026, 0.01, -0.22) + gs(t, 0.55 * qt, 0.15 * qt, 0.3))
    - s * taAmp(h) * tf(t) - (isch ? s * 0.15 * w : 0);
}
export default function ExSt02TaSlope() {
  const [hr, setHr] = useState(120), [isch, setIsch] = useState(false);
  const RR = 60 / hr, t0 = 0.3;
  const tr = (s: number) => (t: number) => { let y = 0; for (let k = -1; k < 8; k++) y += beat(t - t0 - k * RR, hr, s, isch); return y; };
  const tM = t0 + RR + 0.04 + 0.08, xM = 20 + tM * PX; // 80 ms after the J point of the second beat
  const above = isch ? 1.5 : 0, ta = taAmp(hr) * 10;
  const strip = (name: string, s: number, y0: number) => {
    const Y = (v: number) => y0 - v * 10 * MM, X = (t: number) => 20 + t * PX;
    const curve = (t: number) => -s * taAmp(hr) * tf(t - t0 - RR);
    const a = t0 + RR - PRs(hr) + 0.09, b = t0 + RR + 0.5 * QTs(hr);
    return <g key={name}>
      <rect x="20" y={y0 - 95} width="520" height="190" fill="#fff8f4" stroke="rgba(222,102,94,.5)" />
      <path d={`M20 ${y0}H540`} stroke="rgba(222,102,94,.45)" strokeDasharray="2 6" />
      <path d={line(tr(s), 0, 1.89, 520, X, Y)} fill="none" stroke={INK} strokeWidth="3.2" strokeLinejoin="round" />
      <path d={line(curve, a, b, 60, X, Y)} fill="none" stroke={RED} strokeWidth="4" strokeDasharray="1 7" strokeLinecap="round" />
      <T x="28" y={y0 - 70} s={22} w={700}>{name}</T>
      <path d={`M${xM} ${Y(curve(tM))}V${Y(curve(tM) + (isch ? -s * 0.15 : 0))}`} stroke={isch ? RED : GREY} strokeWidth="6" />
      {isch && <T x={xM + 10} y={Y(curve(tM)) + (s > 0 ? 34 : -22)} s={16} c={RED} w={700} halo="#fff8f4">1.5 mm</T>}
    </g>;
  };
  return (
    <Shell schematic
      controls={<>
        <Slider label="Heart rate" value={hr} min={60} max={170} step={5} onChange={setHr} show={`${hr}/min`} />
        <Seg label="ST segment" value={isch ? "i" : "n"} options={[["n", "Normal"], ["i", "Ischemic"]]} onChange={(v) => setIsch(v === "i")} />
      </>}
      readouts={<>
        <Read label="PR interval" value={`${Math.round(PRs(hr) * 1000)} ms`} />
        <Read label="Ta depth in II" value={`≈ ${ta.toFixed(1)} mm`} />
        <Read label="ST above the dotted curve" value={`${above.toFixed(1)} mm`} tone={isch ? "red" : "ink"} />
        <p className="fx-note" style={{ color: INK, fontSize: 17 }}>{isch ? "Horizontal elevation 1 mm or more above the smooth curve: flag as ischemic." : "The elevation touches the baseline within 80 ms of the J point and follows the dotted curve: atrial repolarization."}</p>
        <p className="fx-note">Criteria (refs 1, 2, 13): Ta may end up to 140 ms after the QRS; 1 mm above the smooth curve is ischemic. Waveforms are drawn, and the rise of Ta with rate is qualitative.</p>
      </>}>
      <svg className="ex" viewBox="0 0 560 470" role="img" aria-label={`aVR and II at ${hr} per minute, ${isch ? "ischemic" : "normal"}`}>
        {strip("aVR", -1, 115)}{strip("II", 1, 335)}
        <T x={xM} y="228" a="middle" s={14} c={GREY}>J + 80 ms</T>
        <T x="30" y="460" s={15} c={RED}>red dots: the smooth curve from PR to ST</T>
      </svg>
    </Shell>
  );
}
