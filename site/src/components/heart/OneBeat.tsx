// "One heartbeat, slowly": the cardiac cycle (Wiggers diagram) with a real ECG beat, schematic textbook pressures,
// LV volume, valve states and heart sounds, all on one moving time cursor. Pressures/volumes are typical teaching values.
import { useEffect, useMemo, useRef, useState } from "react";
import { realBeat, sample, type Beat } from "../lesson/figs/treadmill";
import { Shell, Seg, INK, RED, GREY } from "../lesson/figs/ui";

const T = 0.9, R_AT = 0.16;                                            // one cycle of 0.9 s (67/min); R wave at 0.16 s
const EV = { aStart: 0.06, mvClose: 0.18, avOpen: 0.23, avClose: 0.5, mvOpen: 0.58, fillEnd: 0.72 };
const sm = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bump = (c: number, w: number, x: number) => Math.exp(-((x - c) ** 2) / (2 * w * w));
// Typical values (mm Hg, mL): LV 8→120, aorta 80↔120, LA 4–12 with a, c and v waves; LV volume 120 → 50.
export function lvP(t: number) {
  if (t < EV.mvClose) return 6 + 4 * bump(0.11, 0.03, t);                                       // diastole + atrial kick
  if (t < EV.avOpen) return 8 + 72 * sm(EV.mvClose, EV.avOpen, t);                               // isovolumic contraction to 80
  if (t < EV.avClose) return 80 + 40 * Math.sin(Math.PI * 0.82 * ((t - EV.avOpen) / (EV.avClose - EV.avOpen))); // ejection: 120 peak, ~102 at closure
  if (t < EV.mvOpen) return 102 - 96 * sm(EV.avClose, EV.mvOpen, t);                            // isovolumic relaxation
  return 6 - 2 * bump(0.62, 0.03, t) + 2 * sm(EV.fillEnd, T, t);
}
export function aoP(t: number) {
  if (t >= EV.avOpen && t < EV.avClose) return lvP(t) - 2;                                        // valve open: aorta follows the ventricle
  const since = t >= EV.avClose ? t - EV.avClose : t + T - EV.avClose, span = T - (EV.avClose - EV.avOpen);
  return 80 + 20 * Math.pow(Math.max(0, 1 - since / span), 1.3) - 5 * bump(0.015, 0.008, since) + 2 * bump(0.04, 0.012, since); // notch, then run-off to 80
}
export function laP(t: number) { return 5 + 5 * bump(0.11, 0.025, t) + 3 * bump(0.21, 0.02, t) + 7 * bump(0.52, 0.06, t) - 3 * bump(0.62, 0.03, t); }
export function lvV(t: number) { if (t < EV.mvClose) return 105 + 15 * sm(0.07, 0.16, t); if (t < EV.avOpen) return 120; if (t < EV.avClose) return 120 - 70 * sm(EV.avOpen, EV.avClose, t); if (t < EV.mvOpen) return 50; return 50 + 50 * sm(EV.mvOpen, EV.fillEnd, t) + 5 * sm(EV.fillEnd, T, t); }
const PHASES: [number, number, string][] = [[EV.aStart, EV.mvClose, "Atrial contraction"], [EV.mvClose, EV.avOpen, "Isovolumic contraction"], [EV.avOpen, EV.avClose, "Ejection"],
  [EV.avClose, EV.mvOpen, "Isovolumic relaxation"], [EV.mvOpen, EV.fillEnd, "Rapid filling"], [EV.fillEnd, T, "Slow filling"], [0, EV.aStart, "Slow filling"]];
export const phaseAt = (t: number) => PHASES.find(([a, b]) => t >= a && t < b)?.[2] ?? "Slow filling";

const calm = () => document.documentElement.dataset.calm === "1" || matchMedia("(prefers-reduced-motion: reduce)").matches;
const W = 660, X0 = 92, PW = 548, X = (t: number) => X0 + (t / T) * PW;
function Valve({ x, y, open, label, vertical, side }: { x: number; y: number; open: boolean; label: string; vertical?: boolean; side: "left" | "right" }) {
  const gap = open ? 16 : 0;
  return <g>{vertical
    ? <><path d={`M${x} ${y - 26} L${x} ${y - gap}`} stroke={INK} strokeWidth="4" strokeLinecap="round" /><path d={`M${x} ${y + 26} L${x} ${y + gap}`} stroke={INK} strokeWidth="4" strokeLinecap="round" /></>
    : <><path d={`M${x - 30} ${y} L${x - gap} ${y + (open ? 14 : 0)}`} stroke={INK} strokeWidth="4" strokeLinecap="round" /><path d={`M${x + 30} ${y} L${x + gap} ${y + (open ? 14 : 0)}`} stroke={INK} strokeWidth="4" strokeLinecap="round" /></>}
    <text x={side === "left" ? x - 70 : x + 16} y={y + 5} fontSize="13" textAnchor={side === "left" ? "end" : "start"} fontFamily="Martian Mono, monospace" fill={open ? RED : GREY}>{label} {open ? "open" : "shut"}</text></g>;
}

export default function OneBeat() {
  const [t, setT] = useState(0.1), [speed, setSpeed] = useState<"0.15" | "0.4" | "1">("0.15"), [play, setPlay] = useState(!calm());
  const [beat, setBeat] = useState<Beat | null>(null); useEffect(() => { realBeat().then(setBeat); }, []);
  const raf = useRef(0);
  useEffect(() => { if (!play) return; let last = performance.now();
    const f = (now: number) => { setT((x) => (x + ((now - last) / 1000) * +speed) % T); last = now; raf.current = requestAnimationFrame(f); };
    raf.current = requestAnimationFrame(f); return () => cancelAnimationFrame(raf.current); }, [play, speed]);
  const path = (fn: (t: number) => number, y0: number, k: number) => Array.from({ length: 181 }, (_, i) => { const tt = (i / 180) * T; return `${i ? "L" : "M"}${X(tt).toFixed(1)} ${(y0 - fn(tt) * k).toFixed(1)}`; }).join(" ");
  const ecg = useMemo(() => beat ? Array.from({ length: 361 }, (_, i) => { const tt = (i / 360) * T; return `${i ? "L" : "M"}${X(tt).toFixed(1)} ${(70 - sample(beat, 60 / T, tt - R_AT, 0.03) * 34).toFixed(1)}`; }).join(" ") : "", [beat]);
  const mvOpen = t < EV.mvClose || t >= EV.mvOpen, avOpen = t >= EV.avOpen && t < EV.avClose, vol = lvV(t);
  const lvR = 30 + (vol - 50) * 0.25;                                    // drawn LV size follows the volume
  return (
    <Shell controls={<>
        <div className="fx-field"><span className="fx-l">Now<b>{phaseAt(t)}</b></span>
          <input type="range" min={0} max={T} step={0.002} value={t} onChange={(e) => { setPlay(false); setT(+e.target.value); }} aria-label="Moment in the heartbeat" /></div>
        <div className="fx-field"><div className="fx-seg"><button onClick={() => setPlay((p) => !p)}>{play ? "❚❚ Pause" : "▶ Play"}</button></div></div>
        <Seg label="Speed" value={speed} options={[["0.15", "Very slow"], ["0.4", "Slow"], ["1", "Real time"]]} onChange={setSpeed} />
      </>}
      readouts={<>
        <div className="fx-out"><b>Valves</b><p>Mitral: <em>{mvOpen ? "open" : "shut"}</em> · Aortic: <em>{avOpen ? "open" : "shut"}</em></p></div>
        <div className="fx-out"><b>Left ventricle</b><p>{Math.round(lvP(t))} mm Hg · {Math.round(vol)} mL</p></div>
        <p className="fx-note">First heart sound (S1): the mitral and tricuspid valves shut. Second (S2): the aortic and pulmonary valves shut. ECG: one real beat. Pressures and volumes: typical teaching values.</p>
      </>}>
      <svg className="ob-svg" viewBox={`0 0 ${W} 640`} role="img" aria-label={`One heartbeat at ${phaseAt(t)}`}>
        {PHASES.slice(0, 6).map(([a, b, n], i) => <rect key={n + i} x={X(a)} y="20" width={X(b) - X(a)} height="436" fill={phaseAt(t) === n && t >= a && t < b ? "#f7dcd7" : i % 2 ? "#faf1ef" : "#fffdfb"} />)}
        <text x={X(0) } y="14" fontSize="13" fontFamily="Martian Mono, monospace" fill={RED}>{phaseAt(t)}</text>
        <text x="8" y="74" fontSize="13" fontFamily="Martian Mono, monospace">ECG</text><path d={ecg} fill="none" stroke={INK} strokeWidth="2.2" />
        <text x="8" y="140" fontSize="13" fontFamily="Martian Mono, monospace">mm Hg</text>
        <path d={path(aoP, 250, 1.25)} fill="none" stroke={INK} strokeWidth="2.4" /><path d={path(lvP, 250, 1.25)} fill="none" stroke={RED} strokeWidth="2.8" /><path d={path(laP, 250, 1.25)} fill="none" stroke={GREY} strokeWidth="2" strokeDasharray="6 4" />
        <text x={X(0.34)} y="88" fontSize="13" fill={INK} fontFamily="Source Serif 4, serif">aorta</text><text x={X(0.27)} y="168" fontSize="13" fill={RED} fontFamily="Source Serif 4, serif">left ventricle</text><text x={X(0.6)} y="232" fontSize="13" fill={GREY} fontFamily="Source Serif 4, serif">left atrium</text>
        <text x="8" y="300" fontSize="13" fontFamily="Martian Mono, monospace">LV mL</text><path d={path(lvV, 390, 0.75)} fill="none" stroke={INK} strokeWidth="2.4" />
        {[[EV.mvClose, "S1"], [EV.avClose, "S2"]].map(([x, s]) => <g key={s as string}><path d={`M${X(x as number)} 404 v26`} stroke={RED} strokeWidth="4" /><text x={X(x as number)} y="448" fontSize="14" fontWeight="700" textAnchor="middle" fill={RED} fontFamily="Martian Mono, monospace">{s}</text></g>)}
        <path d={`M${X(t)} 20 V456`} stroke={RED} strokeWidth="2" />
        <g transform="translate(200 466)">
          <ellipse cx="100" cy="26" rx="58" ry="22" fill="#f6dcd6" stroke={INK} strokeWidth="2.4" /><text x="100" y="32" fontSize="15" textAnchor="middle" fontFamily="Brygada 1918, serif" fontWeight="700">LA</text>
          <ellipse cx="100" cy={62 + lvR} rx={lvR * 1.05} ry={lvR} fill="#f2c9c2" stroke={INK} strokeWidth="2.6" /><text x="100" y={68 + lvR} fontSize="17" textAnchor="middle" fontFamily="Brygada 1918, serif" fontWeight="700">LV</text>
          <path d="M170 82 C210 70 230 40 236 4" fill="none" stroke={INK} strokeWidth="14" strokeLinecap="round" opacity=".18" /><text x="246" y="16" fontSize="14" fontFamily="Brygada 1918, serif" fontWeight="700">Ao</text>
          <Valve x={100} y={54} open={mvOpen} label="mitral" side="left" /><Valve x={176} y={80} open={avOpen} label="aortic" vertical side="right" />
        </g>
      </svg>
    </Shell>
  );
}
