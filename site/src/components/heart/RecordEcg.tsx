// "Record an ECG": tap an electrode (V1–V6 on the chest) or a limb lead and see that lead from a REAL recording
// (PTB-XL, PhysioNet, CC BY 4.0): a normal heart, or an inferior infarction.
import { useEffect, useRef, useState } from "react";
import { loadEcg, type EcgRecord } from "../../lib/ecg";
import { Shell, Seg, INK, RED, GREY } from "../lesson/figs/ui";

type Lead = "I" | "II" | "III" | "AVR" | "AVL" | "AVF" | "V1" | "V2" | "V3" | "V4" | "V5" | "V6";
const LOOKS: Record<Lead, string> = {
  I: "the lateral wall, from the left arm", AVL: "the high lateral wall, from the left shoulder", AVR: "into the cavity, from the right shoulder",
  II: "the inferior wall, from the left leg", III: "the inferior wall, a little to the right", AVF: "the inferior wall, straight from below",
  V1: "the septum and the right ventricle", V2: "the septum", V3: "the anterior wall", V4: "the anterior wall near the apex", V5: "the lateral wall", V6: "the lateral wall",
};
const CHEST: [Lead, number, number][] = [["V1", 272, 226], ["V2", 322, 226], ["V3", 352, 256], ["V4", 386, 284], ["V5", 428, 288], ["V6", 470, 290]];
const LIMB: [Lead, number, number][] = [["AVR", 170, 120], ["AVL", 430, 120], ["I", 522, 300], ["II", 380, 430], ["III", 220, 430], ["AVF", 300, 452]];
const nice = (l: Lead) => l.replace("AV", "aV");

export default function RecordEcg() {
  const [lead, setLead] = useState<Lead>("II"), [rec, setRec] = useState<"norm" | "imi">("norm"), [data, setData] = useState<EcgRecord | null>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => { loadEcg(rec).then(setData); }, [rec]);
  useEffect(() => {
    const c = cv.current; if (!c || !data) return; const g = c.getContext("2d")!, dpr = Math.min(2, devicePixelRatio || 1);
    const Wd = c.clientWidth, H = c.clientHeight; c.width = Wd * dpr; c.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const secs = 4, mm = Wd / (secs * 25);
    g.fillStyle = "#fffdfb"; g.fillRect(0, 0, Wd, H);
    for (const [step, col] of [[mm, "rgba(222,102,94,.2)"], [mm * 5, "rgba(222,102,94,.45)"]] as const) { g.strokeStyle = col; g.beginPath();
      for (let x = 0; x < Wd; x += step) { g.moveTo(x, 0); g.lineTo(x, H); } for (let y = 0; y < H; y += step) { g.moveTo(0, y); g.lineTo(Wd, y); } g.stroke(); }
    const s = data.leads[lead], n = Math.min(s.length, Math.round(secs * data.fs)), base = [...s.slice(0, n)].sort((a, b) => a - b)[n >> 1];
    g.strokeStyle = INK; g.lineWidth = 2.4; g.lineJoin = "round"; g.beginPath();
    for (let i = 0; i < n; i++) { const x = (i / data.fs) * 25 * mm, y = H * 0.55 - (s[i] - base) * 10 * mm; i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke(); g.fillStyle = INK; g.font = "700 16px Martian Mono, monospace"; g.fillText(nice(lead), 10, 22);
  }, [data, lead]);
  const btn = (l: Lead, x: number, y: number) => <g key={l} role="button" tabIndex={0} aria-label={`Lead ${nice(l)}`} aria-pressed={lead === l} style={{ cursor: "pointer" }}
    onClick={() => setLead(l)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setLead(l)}>
    <circle cx={x} cy={y} r="18" fill={lead === l ? RED : "#fff"} stroke={INK} strokeWidth="2" /><text x={x} y={y + 5} fontSize="13" fontWeight="700" textAnchor="middle" fill={lead === l ? "#fff" : INK} fontFamily="Martian Mono, monospace">{nice(l)}</text></g>;
  return (
    <Shell controls={<>
        <Seg label="Whose heart" value={rec} options={[["norm", "Normal"], ["imi", "Inferior infarction"]]} onChange={setRec} />
        <p className="fx-note">Tap an electrode on the chest (V1–V6) or a limb lead. The strip is that lead from a real recording, at 25 mm/s and 10 mm/mV.</p>
      </>}
      readouts={<div className="fx-out"><b>Lead {nice(lead)} looks at</b><p>{LOOKS[lead]}.{rec === "imi" && ["II", "III", "AVF"].includes(lead) ? " Here the ST segment is raised: this lead faces the infarct." : ""}{rec === "imi" && ["I", "AVL"].includes(lead) ? " Here the ST segment is pushed down: the mirror image of the inferior injury." : ""}</p></div>}>
      <div className="re">
        <svg viewBox="0 0 600 480" role="group" aria-label="Choose a lead">
          <path d="M210 40 C222 90 186 108 112 124 C68 136 52 186 56 246 L78 470 M390 40 C378 90 414 108 488 124 C532 136 548 186 544 246 L522 470" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
          <path d="M300 150 V380" stroke={GREY} strokeWidth="2" /><path d="M264 250 C250 300 270 360 320 370 C380 380 410 340 404 296 C398 262 360 250 330 256 C310 260 290 250 264 250 Z" fill="#fbe7e4" stroke={GREY} strokeWidth="2" />
          {CHEST.map(([l, x, y]) => btn(l, x, y))}{LIMB.map(([l, x, y]) => btn(l, x, y))}
        </svg>
        <div className="re-strip"><canvas ref={cv} /></div>
        <p className="mono re-src">ECG: PTB-XL, PhysioNet, CC BY 4.0 · {rec === "norm" ? "normal sinus rhythm" : "inferior myocardial infarction"}</p>
      </div>
    </Shell>
  );
}
