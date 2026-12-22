// Fig. 6: inferior STEMI with right-sided leads. II, III, aVF and V1 are a REAL PTB-XL record (inferior STEMI);
// V4R was not recorded in it, so V4R is drawn as a schematic complex. Criteria: III > II (45); V4R >= 1 mm (40, 41, 42); V1 (46).
import { useMemo, useState } from "react";
import { Shell, Seg, Slider, Read, INK, RED, GREY } from "./ui";
import { T, Paper, gs, sig, calm, useClock } from "./exkit";
import { useRealEcg } from "./rvikit";

const MM = 7.2, X0 = 84, SEC = 3, PXS = 25 * MM;                // 25 mm/s; 10 mm per mV
const ROWS = [["II", 80], ["III", 188], ["AVF", 286], ["V1", 386], ["V4R", 560]] as const;
const NAME: Record<string, string> = { AVF: "aVF" };
const v4r = (tb: number, stMm: number) => {                       // schematic right-sided complex, mV
  const w = sig((tb - 0.06) / 0.012) * (1 - sig((tb - 0.34) / 0.03));
  return gs(tb, -0.18, 0.03, 0.07) + gs(tb, -0.012, 0.008, 0.14) + gs(tb, 0.02, 0.012, -0.7) + (stMm / 10) * w + gs(tb, 0.25, 0.07, 0.12 + stMm * 0.02);
};
const stOf = (culprit: string, h: number) => culprit === "prox" ? 2.2 / (1 + Math.exp((h - 10) / 1.5)) : 0;
const AXIS: Record<string, [number, number, string]> = { II: [0.5, 0.87, "+60°"], III: [-0.5, 0.87, "+120°"], AVF: [0, 1, "+90°"], V1: [-0.42, -0.2, "chest"], V4R: [-1, 0.25, "chest"] };
function Torso({ lead }: { lead: string }) {
  const [dx, dy, ang] = AXIS[lead], hx = 112, hy = 124, len = lead === "V1" ? 38 : lead === "V4R" ? 74 : 78;
  const ex = hx + dx * len, ey = hy + dy * len;
  return (
    <svg viewBox="0 0 224 266" role="img" aria-label={`Torso with the axis of lead ${NAME[lead] ?? lead}`} style={{ width: "100%", maxWidth: 190 }}>
      <path d="M56 24 C62 6 162 6 168 24 L204 52 L196 232 H28 L20 52 Z" fill="none" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M112 18 V226" stroke={GREY} strokeDasharray="3 7" />
      <path d="M92 104 C92 90 130 88 140 102 C150 120 136 150 114 158 C96 152 86 124 92 104Z" fill="#fbe7e4" stroke={INK} strokeWidth="2.4" />
      <text x="34" y="112" fontSize="20" fontWeight="700" fontFamily="Brygada 1918, serif" fill={INK}>RV</text>
      <text x="148" y="126" fontSize="20" fontWeight="700" fontFamily="Brygada 1918, serif" fill={INK}>LV</text>
      <defs><marker id="tx" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill={RED} /></marker></defs>
      <path d={`M${hx} ${hy} L${ex} ${ey}`} stroke={RED} strokeWidth="4" markerEnd="url(#tx)" />
      <text x="112" y="258" fontSize="18" textAnchor="middle" fontWeight="700" fontFamily="Martian Mono, monospace" fill={RED}>{NAME[lead] ?? lead} {ang === "chest" ? "(chest)" : ang}</text>
    </svg>
  );
}
export default function Fig06() {
  const ecg = useRealEcg();
  const [culprit, setCulprit] = useState<"prox" | "dist">("prox"), [v4on, setV4] = useState(true), [h, setH] = useState(0), [sel, setSel] = useState("III"), [run, setRun] = useState(!calm());
  const t = useClock(run), stV4 = v4on ? stOf(culprit, h) : 0;
  const grid = useMemo(() => <Paper x={X0} y={8} w={SEC * PXS} h={634} mm={MM} />, []);
  const fs = ecg?.fs ?? 250, L = ecg ? ecg.leads.II.length : 1, i0 = Math.floor((((t * fs) % L) + L) % L);
  const v4val = (idx: number) => {
    const R = ecg!.R; let a = R.length - 1;
    for (let i = 0; i < R.length; i++) { if (R[i] <= idx) a = i; }
    const prev = R[a] <= idx ? R[a] : R[a] - L, next = R.find((r) => r > idx) ?? R[0] + L;
    return v4r((idx - prev) / fs, stV4) + v4r((idx - next) / fs, stV4);
  };
  const path = (k: string, y: number) => {
    let d = "";
    for (let j = 0; j <= SEC * fs; j += 2) { const idx = (i0 + j) % L, v = k === "V4R" ? v4val(idx) : ecg!.leads[k][idx]; d += `${j ? "L" : "M"}${(X0 + (j / fs) * PXS).toFixed(1)} ${(y - v * 10 * MM).toFixed(1)}`; }
    return d;
  };
  // red arrows on the beat nearest the middle of the window, at the ST segment 100 ms after the R peak
  const beat = ecg?.R.map((r) => ({ r, x: X0 + ((((r - i0) % L) + L) % L / fs) * PXS })).find((b) => b.x > X0 + 150 && b.x < X0 + 420);
  const arrow = (k: string, y: number) => {
    if (!beat || !ecg) return null;
    const idx = beat.r + Math.round(0.1 * fs), v = k === "V4R" ? v4val(idx) : ecg.leads[k][idx], ax = beat.x + 0.1 * PXS, ay = y - v * 10 * MM;
    return <path d={`M${ax} ${ay - 46} V${ay - 8}`} stroke={RED} strokeWidth="4" markerEnd="url(#a6)" />;
  };
  const st = ecg?.st, s3 = st?.III ?? 0, s2 = st?.II ?? 0;
  return (
    <Shell schematic
      controls={<>
        <Seg label="Culprit level of the RCA" value={culprit} options={[["prox", "Proximal"], ["dist", "Distal"]]} onChange={setCulprit} />
        <Seg label="Right-sided lead V4R" value={v4on ? "on" : "off"} options={[["on", "Recorded"], ["off", "Not recorded"]]} onChange={(v) => setV4(v === "on")} />
        <Slider label="Time since onset (V4R)" value={h} min={0} max={24} step={0.5} onChange={setH} show={`${h} h`} />
        <Seg label="Show the axis of lead" value={sel} options={[["II", "II"], ["III", "III"], ["AVF", "aVF"], ["V1", "V1"], ["V4R", "V4R"]]} onChange={setSel} />
        <Seg label="Trace" value={run ? "run" : "stop"} options={[["run", "Moving"], ["stop", "Paused"]]} onChange={(v) => setRun(v === "run")} />
      </>}
      readouts={<>
        <Read label="ST in II (measured)" value={`${s2.toFixed(1)} mm`} />
        <Read label="ST in III (measured)" value={`${s3.toFixed(1)} mm`} tone="red" />
        <Read label="III greater than II" value={s3 > s2 ? "yes" : "no"} tone={s3 > s2 ? "red" : "ink"} />
        <Read label="ST in V1 (measured)" value={`${(st?.V1 ?? 0).toFixed(1)} mm`} />
        <Read label="ST in V4R (schematic)" value={v4on ? `${stV4.toFixed(1)} mm${stV4 >= 1 ? ", above the 1 mm cut-off" : ", below the 1 mm cut-off"}` : "not recorded"} tone={stV4 >= 1 ? "red" : "ink"} />
        <Torso lead={sel} />
        <p className="fx-note">II, III, aVF and V1: a real inferior STEMI (PTB-XL record 08075). V4R was not recorded in it, so V4R is a schematic complex. Criteria: III more than II <span className="cite">(45)</span>; V4R 1 mm or more <span className="cite">(40, 41, 42)</span>; V1 specificity 84%, sensitivity 35% <span className="cite">(46)</span>. The fade of V4R follows the half-gone-by-10-hours anchor <span className="cite">(41)</span>.</p>
      </>}>
      <svg className="ex" viewBox="0 0 640 650" role="img" aria-label={`Leads II, III, aVF, V1 and V4R. ST in III ${s3.toFixed(1)} mm, in II ${s2.toFixed(1)} mm.`}>
        <defs><marker id="a6" viewBox="0 0 10 10" refX="5" refY="9" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 0L5 10z" fill={RED} /></marker></defs>
        {grid}
        {ROWS.map(([k, y]) => {
          const off = k === "V4R" && !v4on, on = sel === k;
          return (
            <g key={k} onClick={() => setSel(k)} onPointerEnter={() => setSel(k)} style={{ cursor: "pointer" }}>
              <rect x="0" y={y - 56} width="640" height="108" fill={on ? "rgba(209,18,43,.06)" : "transparent"} />
              <T x="8" y={y + 8} s={28} w={700} f="Brygada 1918, serif" c={on ? RED : INK}>{NAME[k] ?? k}</T>
              {ecg && !off && <path d={path(k, y)} fill="none" stroke={k === "V4R" ? RED : INK} strokeWidth="3.2" strokeLinejoin="round" clipPath="url(#c6)" />}
              {off && <T x={X0 + 20} y={y + 6} s={18} c={GREY}>V4R not recorded</T>}
              {ecg && !off && (k === "II" || k === "III" || (k === "V4R" && stV4 >= 1)) && arrow(k, y)}
            </g>
          );
        })}
        <clipPath id="c6"><rect x={X0} y="0" width={SEC * PXS} height="650" /></clipPath>
        <T x="8" y="640" s={18} c={GREY}>25 mm/s · 10 mm = 1 mV</T>
        <T x={X0 + SEC * PXS - 4} y="640" s={18} a="end" c={RED}>V4R: schematic</T>
        {!ecg && <T x="320" y="320" s={20} a="middle">Loading the recording…</T>}
      </svg>
    </Shell>
  );
}
