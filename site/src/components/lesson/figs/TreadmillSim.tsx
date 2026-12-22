// Bruce-protocol simulator shared by the exercise lessons: treadmill, live ECG from a real beat, HR/BP, T–P gap.
import { useEffect, useMemo, useRef, useState } from "react";
import { Shell, Slider, Seg, Read, Bar, INK, RED, GREY } from "./ui";
import { HR_STAGES, U_STAGES, hrAt, sbpAt, dbpAt, realBeat, sample, tpGap, type Beat } from "./treadmill";

const calm = () => document.documentElement.dataset.calm === "1" || matchMedia("(prefers-reduced-motion: reduce)").matches;

function Treadmill({ mph, grade, supine, step }: { mph: number; grade: number; supine: boolean; step: number }) {
  const ang = -Math.atan((grade / 100) * 2) * (180 / Math.PI);          // drawn at twice the real slope, to be visible
  const sw = Math.sin(step) * (mph ? 26 : 0), arm = Math.sin(step + Math.PI) * (mph ? 22 : 0);
  return (
    <svg viewBox="0 0 640 200" className="tm-svg" aria-hidden="true">
      <g transform={`rotate(${ang} 330 170)`}>
        <path d="M120 170 H560" stroke={INK} strokeWidth="5" strokeLinecap="round" />
        <path d="M120 182 H560" stroke={INK} strokeWidth="2" strokeDasharray={mph ? "10 8" : undefined} strokeDashoffset={-step * 12} />
        <circle cx="124" cy="176" r="9" fill="none" stroke={INK} strokeWidth="2.4" /><circle cx="556" cy="176" r="9" fill="none" stroke={INK} strokeWidth="2.4" />
        <path d="M540 170 L520 60 L470 60" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
        {supine ? <g><path d="M220 150 H440" stroke={GREY} strokeWidth="10" strokeLinecap="round" /><circle cx="236" cy="132" r="13" fill="none" stroke={INK} strokeWidth="3" />
          <path d="M250 136 H400 M330 136 L310 120 M400 136 L430 140" stroke={INK} strokeWidth="3" strokeLinecap="round" fill="none" /></g>
        : <g transform="translate(330 0)">
          <circle cx="0" cy="58" r="14" fill="none" stroke={INK} strokeWidth="3" />
          <path d={`M0 72 V118 M0 82 L${-12 + arm * 0.5} ${108} M0 82 L${12 - arm * 0.5} 108 M0 118 L${sw * 0.7} 168 M0 118 L${-sw * 0.7} 168`} stroke={INK} strokeWidth="3.2" strokeLinecap="round" fill="none" />
          <path d="M-8 92 l-10 6" stroke={RED} strokeWidth="3" /><circle cx="-6" cy="94" r="3.5" fill={RED} />
        </g>}
      </g>
      <text x="16" y="30" fontSize="15" fontFamily="Martian Mono, monospace">{mph ? `${mph} mph · ${grade}% grade` : supine ? "lying down" : "standing"}</text>
    </svg>
  );
}

export default function TreadmillSim({ mode }: { mode: "hr" | "u" }) {
  const stages = mode === "hr" ? HR_STAGES : U_STAGES;
  const [i, setI] = useState(0), [age, setAge] = useState(45), [walk, setWalk] = useState(false), [overlay, setOverlay] = useState(true), [avg, setAvg] = useState(false);
  const [beat, setBeat] = useState<Beat | null>(null), [step, setStep] = useState(0);
  const st = stages[i], hr = hrAt(st, age), mphr = 220 - age, sbp = sbpAt(st), dbp = dbpAt(st);
  const cv = useRef<HTMLCanvasElement>(null), hrNow = useRef(hr), tp = beat ? tpGap(beat, hr) : 0.3;
  const uShown = st.uAmp > 0.025 && tp > 0.05;
  useEffect(() => { realBeat().then(setBeat); }, []);
  useEffect(() => { if (!walk) return; const id = setInterval(() => setI((k) => { if (k >= stages.length - 1) { setWalk(false); return k; } return k + 1; }), 3800); return () => clearInterval(id); }, [walk, stages.length]);
  // live strip: 25 mm/s, scrolling; the heart rate eases between stages
  useEffect(() => {
    const c = cv.current; if (!c || !beat) return;
    const g = c.getContext("2d")!, dpr = Math.min(2, devicePixelRatio || 1); let raf = 0, t0 = performance.now();
    const draw = (now: number) => {
      const W = c.clientWidth, H = c.clientHeight; if (c.width !== W * dpr) { c.width = W * dpr; c.height = H * dpr; }
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      const mm = W / 75; // 3 s across: P, QRS and T stay readable
      g.strokeStyle = "rgba(222,102,94,.18)"; g.lineWidth = 1; g.beginPath();
      for (let x = 0; x < W; x += mm) { g.moveTo(x, 0); g.lineTo(x, H); } for (let y = 0; y < H; y += mm) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke();
      g.strokeStyle = "rgba(222,102,94,.42)"; g.beginPath();
      for (let x = 0; x < W; x += mm * 5) { g.moveTo(x, 0); g.lineTo(x, H); } for (let y = 0; y < H; y += mm * 5) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke();
      hrNow.current += (hr - hrNow.current) * 0.04;
      const t = calm() ? 0 : (now - t0) / 1000, base = H * 0.62, gain = mm * 10 * 1.4;
      g.strokeStyle = INK; g.lineWidth = 2.4; g.lineJoin = "round"; g.beginPath();
      for (let x = 0; x <= W; x += 1.5) { const y = base - sample(beat, hrNow.current, t + x / (mm * 25), st.uAmp * (avg && !uShown ? 0 : 1)) * gain; x ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
      if (!calm()) { setStep((s) => s + 0.25 * (st.mph / 2)); raf = requestAnimationFrame(draw); }
    };
    raf = requestAnimationFrame(draw); return () => cancelAnimationFrame(raf);
  }, [beat, hr, st, avg, uShown]);
  // mini chart: HR by stage (HR lesson)
  const cw = 600, ch = 150, xs = (k: number) => 40 + (k / (stages.length - 1)) * (cw - 60), ys = (v: number) => ch - 22 - ((v - 50) / 160) * (ch - 40);
  const curve = useMemo(() => stages.map((s, k) => `${k ? "L" : "M"}${xs(k).toFixed(1)} ${ys(hrAt(s, age)).toFixed(1)}`).join(" "), [age, stages]);
  const meas = stages.map((s, k) => (s.measured && s.hr ? [xs(k), ys(s.hr)] : null)).filter(Boolean) as number[][];
  return (
    <Shell schematic
      controls={<>
        <Slider label="Where in the test" value={i} min={0} max={stages.length - 1} onChange={(v) => { setWalk(false); setI(v); }} show={st.label} />
        <div className="fx-field"><div className="fx-seg">
          <button onClick={() => { if (i >= stages.length - 1) setI(0); setWalk((w) => !w); }}>{walk ? "❚❚ Pause" : "▶ Walk the test"}</button>
          <button onClick={() => { setWalk(false); setI(0); }}>Back to the start</button></div></div>
        {mode === "hr" && <Slider label="Age" value={age} min={20} max={70} onChange={setAge} show={`${age} years`} />}
        {mode === "hr" && <Seg label="Mean of ten normal persons" value={overlay ? "on" : "off"} options={[["on", "Show"], ["off", "Hide"]]} onChange={(v) => setOverlay(v === "on")} />}
        {mode === "u" && <Seg label="Averaged beats (as the machine prints them)" value={avg ? "on" : "off"} options={[["off", "Raw strip"], ["on", "Averaged"]]} onChange={(v) => setAvg(v === "on")} />}
      </>}
      readouts={<>
        <Read label="Heart rate" value={<>{Math.round(hr)}/min <small>({Math.round((100 * hr) / mphr)}% of {mphr})</small></>} tone={hr / mphr >= 0.85 ? "red" : "ink"} />
        <Read label="Effort" value={`${st.mets.toFixed(1)} METs`} />
        <Bar label={`Systolic pressure ≈ ${sbp} mm Hg`} v={sbp / 240} tone={sbp > 200 ? "red" : undefined} />
        <Bar label={`Diastolic pressure ≈ ${dbp} mm Hg`} v={dbp / 240} />
        {mode === "u" && <Read label="U wave" value={uShown ? "visible" : avg ? "faint, only in the average" : "hidden: T and P have fused"} tone={uShown ? "ink" : "red"} />}
        <p className="fx-note">{st.measured ? "Heart rate: measured mean of ten normal persons." : "Heart rate beyond stage 3 and in recovery: schematic."} The strip replays one real beat at this rate.</p>
      </>}>
      <div className="tm">
        <Treadmill mph={st.mph} grade={st.grade} supine={st.key === "S"} step={step} />
        <div className="tm-strip"><canvas ref={cv} /><span className="tm-lead mono">II · 25 mm/s</span>{!beat && <span className="tm-load">Loading a real heartbeat…</span>}</div>
        <div className="tm-tp"><span>T–P space</span><i><em style={{ width: `${Math.max(0, Math.min(100, tp * 220))}%`, background: tp > 0.05 ? INK : RED }} /></i>
          <b>{tp > 0.05 ? `${Math.round(tp * 1000)} ms` : "fused"}</b></div>
        {mode === "hr" && <svg viewBox={`0 0 ${cw} ${ch}`} className="tm-chart" role="img" aria-label="Heart rate at each point of the test">
          <path d={`M40 ${ys(mphr)} H${cw - 20}`} stroke={RED} strokeDasharray="5 5" /><text x={cw - 20} y={ys(mphr) - 5} fontSize="12" textAnchor="end" fill={RED} fontFamily="Martian Mono, monospace">220 − age = {mphr}</text>
          <path d={`M40 ${ys(0.85 * mphr)} H${cw - 20}`} stroke={GREY} strokeDasharray="3 6" /><text x={cw - 20} y={ys(0.85 * mphr) - 5} fontSize="12" textAnchor="end" fill={GREY} fontFamily="Martian Mono, monospace">85%</text>
          <path d={curve} fill="none" stroke={INK} strokeWidth="2.4" />
          {overlay && meas.map(([x, y], k) => <circle key={k} cx={x} cy={y} r="5.5" fill="#fff" stroke={INK} strokeWidth="2" />)}
          <circle cx={xs(i)} cy={ys(hr)} r="8" fill={RED} />
          {stages.map((s, k) => <text key={s.key} x={xs(k)} y={ch - 4} fontSize="11" textAnchor="middle" fontFamily="Martian Mono, monospace" fill={k === i ? RED : GREY}>{s.key}</text>)}
        </svg>}
      </div>
    </Shell>
  );
}
