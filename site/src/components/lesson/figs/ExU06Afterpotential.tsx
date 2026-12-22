// U-wave lesson, fig. 6: schematic after-potential model (ref 4). The place where the sign flips and all voltages are arbitrary teaching values.
import { useState } from "react";
import { Shell, Seg, Slider, Read, INK, RED, GREY } from "./ui";
import { T, Paper, gs, sig, line } from "./exkit";

const FLIP = 10, TEND = 0.28; // ms: arbitrary flip point; end of the main action potential (s)
const X = (t: number) => 40 + t * 770;
export default function ExU06Afterpotential() {
  const [tau, setTau] = useState(-60), [amp, setAmp] = useState(0.7), [mode, setMode] = useState<"ap" | "delay">("ap");
  const delay = mode === "delay", shiftT = delay ? (tau + 100) / 1000 : 0, tEnd = TEND + shiftT;
  const ua = delay ? 0.03 : 0.3 * amp * Math.tanh((FLIP - tau) / 35), tAp = TEND + tau / 1000 + 0.05;
  const ap = (t: number) => -85 + 100 * sig((t - 0.012) / 0.003) * (1 - 0.12 * t / tEnd) * (1 - sig((t - tEnd) / 0.016)) + (delay ? 0 : 24 * amp * gs(t, tAp, 0.035, 1));
  const ecg = (t: number) => gs(t, 0, 0.011, 0.9) + gs(t, 0.026, 0.009, -0.18) + gs(t, tEnd - 0.01, 0.06, 0.4) + gs(t, 0.47, 0.04, ua);
  const pos = (100 * (FLIP + 100)) / 200;
  return (
    <Shell schematic
      controls={<>
        <Seg label="What is moved" value={mode} options={[["ap", "After-potential"], ["delay", "Delay repolarization"]]} onChange={setMode} />
        <div><Slider label={delay ? "Delay of repolarization" : "After-potential timing"} value={tau} min={-100} max={100} step={5} onChange={setTau} show={`${tau > 0 ? "+" : ""}${tau} ms`} />
          {!delay && <div style={{ position: "relative", height: 24, marginTop: 2 }}><span style={{ position: "absolute", left: `calc(${pos}% + ${(0.5 - pos / 100) * 24}px)`, transform: "translateX(-50%)", font: "600 13px var(--mono)", color: RED, whiteSpace: "nowrap" }}>▲ sign flips</span></div>}</div>
        {!delay && <Slider label="After-potential amplitude" value={amp} min={0} max={1} step={0.05} onChange={setAmp} show={`${Math.round(amp * 100)}%`} />}
      </>}
      readouts={<>
        <Read label="U wave" value={delay ? "no clear change" : Math.abs(ua) < 0.015 ? "flat (at the flip)" : ua > 0 ? "upright" : "inverted"} tone={ua < -0.015 ? "red" : "ink"} />
        <Read label="T wave" value={delay ? `shifted ${tau + 100} ms later` : "unchanged"} />
        <p className="fx-note">Experimental (ref 4): the range of 100 ms before to 100 ms after the end of the action potential; delayed repolarization could not explain the U wave, the after-potential could. The flip point and all voltages are arbitrary teaching values, not from the model.</p>
      </>}>
      <svg className="ex" viewBox="0 0 560 430" role="img" aria-label={`After-potential timing ${tau} ms: U wave ${ua > 0 ? "upright" : "inverted"}`}>
        <T x="40" y="22" s={16} w={700}>cell: action potential</T>
        <path d={line(ap, 0, 0.65, 400, X, (v) => 160 - (v + 90) * 1.15)} fill="none" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        <path d={`M${X(tEnd)} 40V170`} stroke={GREY} strokeWidth="2.4" strokeDasharray="5 5" /><T x={X(tEnd) + 6} y="52" s={14} c={GREY}>end of main AP</T>
        {!delay && <><path d={`M${X(tAp)} 140l-9 16h18z`} fill={RED} /><T x={X(tAp)} y="186" a="middle" s={15} c={RED}>AP</T></>}
        <Paper x={40} y={210} w={500} h={170} />
        <path d="M40 330H540" stroke="rgba(222,102,94,.7)" strokeDasharray="2 6" />
        <path d={line(ecg, -0.04, 0.65, 400, X, (v) => 330 - v * 110)} fill="none" stroke={ua < -0.015 ? RED : INK} strokeWidth="4" strokeLinejoin="round" />
        <T x="48" y="234" s={16} w={700}>ECG: T and U</T><T x={X(0.27 + shiftT)} y="262" a="middle" s={18} w={700}>T</T><T x={X(0.47)} y={ua >= 0 ? 330 - ua * 110 - 14 : 330 - ua * 110 + 24} a="middle" s={18} w={700} c={ua < -0.015 ? RED : INK}>U</T>
        <T x="540" y="404" a="end" s={14} c={GREY}>schematic: voltages are arbitrary</T>
      </svg>
    </Shell>
  );
}
