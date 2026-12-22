// U-wave lesson, fig. 7: where is zero? P-Q against T-P in lead V4 (drawn). The 0.05 mV threshold and the P-Q reference are from ref 9; the levels are teaching values.
import { useState } from "react";
import { Shell, Seg, Slider, Read, INK, RED, GREY } from "./ui";
import { T, Knob, Paper, useDrag, clamp, gs, sig, line } from "./exkit";

const TP = 0.04, TROUGH = -0.03, K = 400, Y = (v: number) => 262 - v * K;       // mV above P-Q; px per mV
export default function ExU07Baseline() {
  const [f, setF] = useState(0.6), [fast, setFast] = useState(false);
  const d = useDrag((_, __, y) => setF(clamp((262 - y) / K / TP, 0, 1)));
  const RR = fast ? 0.46 : 1.0, QT = 0.4 * Math.sqrt(RR), tpPx = fast ? 0 : TP, PX = fast ? 380 : 250, span = 2.05 * 250 / PX;
  const fe = fast ? 0 : f, m = TP * fe, depth = m - TROUGH, hit = depth >= 0.05;
  const pq = (t: number) => sig((t + 0.09) / 0.006) - sig((t + 0.02) / 0.006);
  const sigf = (t: number) => { let y = tpPx; for (let k = -1; k < 6; k++) { const u = t - 0.3 - k * RR; y += -tpPx * pq(u) + gs(u, -0.17, 0.022, 0.08) + gs(u, 0, 0.011, 0.35) + gs(u, 0.028, 0.009, -0.06) + gs(u, 0.55 * QT, 0.15 * QT, 0.2) + gs(u, QT + 0.07, 0.035, TROUGH - tpPx); } return y; };
  const X = (t: number) => 30 + t * PX;
  return (
    <Shell schematic
      controls={<>
        <Seg label="Heart rate" value={fast ? "f" : "s"} options={[["s", "Slow: T-P is long"], ["f", "Fast: T-P is gone"]]} onChange={(v) => setFast(v === "f")} />
        {fast ? <p className="fx-note">At this rate the T-P segment has vanished; only the P-Q segment is left to measure from.</p>
          : <Slider label="Baseline marker" value={Math.round(f * 100)} min={0} max={100} onChange={(v) => setF(v / 100)} show={f < 0.05 ? "on P-Q" : f > 0.95 ? "on T-P" : "between"} />}
      </>}
      readouts={<>
        <Read label="U wave depth" value={`${depth.toFixed(3)} mV`} tone={hit ? "red" : "ink"} />
        <Read label="Against 0.05 mV" value={hit ? "inverted by that rule" : "not deep enough"} tone={hit ? "red" : "ink"} />
        <p className="fx-note">Measured: the 0.05 mV threshold and the P-Q segment as the isoelectric line are from ref 9. The waveform and the level shift of the T-P segment are drawn after the description of lead V4 in ref 1; the depths are not patient measurements.</p>
      </>}>
      <svg viewBox="0 0 560 380" role="img" aria-label={`U wave depth ${depth.toFixed(3)} mV from the chosen baseline`} {...d}>
        <Paper x={30} y={20} w={510} h={300} />
        <rect x="30" y={Y(m)} width="510" height={0.05 * K} fill={hit ? "rgba(209,18,43,.2)" : "rgba(138,133,128,.22)"} />
        <path d={`M30 ${Y(m)}H540`} stroke={hit ? RED : INK} strokeWidth="3" strokeDasharray="8 5" />
        <path d={line(sigf, 0, span, 520, X, Y)} fill="none" stroke={INK} strokeWidth="3.8" strokeLinejoin="round" />
        <T x="38" y="46" s={22} w={700}>V4</T>
        <T x="536" y={Y(m) + 0.05 * K + 20} a="end" s={15} c={hit ? RED : GREY}>0.05 mV band</T>
        {!fast && <T x={X(0.3 + QT + 0.27)} y={Y(TP) - 12} a="middle" s={15} c={GREY}>T-P</T>}
        <T x={X(0.3 - 0.05)} y={Y(0) + 24} a="middle" s={15} c={GREY}>P-Q</T>
        <Knob d="m" x={516} y={Y(m)} c={hit ? RED : INK} r={12} />
        <T x="30" y="352" s={14} c={GREY}>V4 in early recovery; baseline marker and 0.05 mV band</T>
      </svg>
    </Shell>
  );
}
