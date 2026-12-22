// Fig. 1: (a) thin RV crescent around a thick LV, with Laplace wall stress; (b) LV perfusion stops in systole, RV's does not.
import { useEffect, useRef, useState } from "react";
import { Shell, Slider, Seg, Read, INK, RED, GREY } from "./ui";

const calm = () => document.documentElement.dataset.calm === "1" || matchMedia("(prefers-reduced-motion: reduce)").matches;
const P_RV = 25, P_LV = 120; // typical peak systolic pressures, mm Hg
export default function Fig01() {
  const [hRv, setHRv] = useState(4), [hLv, setHLv] = useState(11), [phase, setPhase] = useState<"auto" | "sys" | "dia">(calm() ? "dia" : "auto");
  const [t, setT] = useState(0), raf = useRef(0);
  useEffect(() => { if (phase !== "auto") return; let t0 = performance.now();
    const f = (now: number) => { setT(((now - t0) / 1000) % 1); raf.current = requestAnimationFrame(f); }; raf.current = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf.current); }, [phase]);
  const systole = phase === "sys" || (phase === "auto" && t < 0.38);
  // Laplace: stress ~ P r / 2h (radii in mm, schematic)
  const sRv = (P_RV * 35) / (2 * hRv), sLv = (P_LV * 25) / (2 * hLv);
  // panel (a) geometry: 1 mm wall = 3 px
  const cx = 200, cy = 210, rLv = 92, k = 3;
  const lvIn = rLv - hLv * k, rvOut = rLv + 18 + hRv * k;
  return (
    <Shell controls={<>
        <Slider label="(a) RV wall thickness" value={hRv} min={2} max={12} onChange={setHRv} show={`${hRv} mm`} />
        <Slider label="(a) LV wall thickness" value={hLv} min={6} max={16} onChange={setHLv} show={`${hLv} mm`} />
        <Seg label="(b) Phase of the cardiac cycle" value={phase} options={[["auto", "Beating"], ["sys", "Systole"], ["dia", "Diastole"]]} onChange={setPhase} />
      </>}
      readouts={<>
        <Read label="RV wall / LV wall" value={`${(hRv / hLv).toFixed(2)} (normal ≈ ⅓)`} />
        <Read label="Wall stress, RV ÷ LV" value={`${Math.round((100 * sRv) / sLv)}%`} />
        <Read label="Stroke work, RV ÷ LV" value={`≈ ${Math.round((100 * P_RV) / P_LV)}% (≈ ¼)`} />
        <p className="fx-note">Same stroke volume, pressures {P_RV} and {P_LV} mm Hg (typical). Wall stress from Laplace's law; geometry schematic. {systole ? "Systole: the contracting LV wall squeezes its own arteries shut; the RV keeps its flow." : "Diastole: both ventricles fill their arteries."}</p>
      </>}>
      <svg viewBox="0 0 680 420" role="img" aria-label="Short-axis section: thin RV crescent wrapped around a thick LV; coronary flow to the RV continues in systole.">
        <text x="20" y="34" fontSize="20" fontWeight="700" fontFamily="Brygada 1918, serif">(a)</text>
        <path d={`M${cx - 10} ${cy - rvOut + 18} A${rvOut} ${rvOut} 0 0 0 ${cx - 10} ${cy + rvOut - 18}`} fill="none" stroke={INK} strokeWidth={Math.max(2, hRv * k * 0.3)} />
        <path d={`M${cx - 10} ${cy - rvOut + 18} A${rvOut} ${rvOut} 0 0 0 ${cx - 10} ${cy + rvOut - 18} A${rLv + 8} ${rLv + 8} 0 0 1 ${cx - 10} ${cy - rvOut + 18}`} fill="#fbe7e4" stroke={INK} strokeWidth="2.2" />
        <circle cx={cx} cy={cy} r={(rLv + lvIn) / 2} fill="none" stroke="#f0cfc9" strokeWidth={rLv - lvIn} />
        <circle cx={cx} cy={cy} r={rLv} fill="none" stroke={INK} strokeWidth="2.6" /><circle cx={cx} cy={cy} r={lvIn} fill="#fffdfb" stroke={INK} strokeWidth="2.6" />
        <text x={cx} y={cy + 8} fontSize="26" fontWeight="700" textAnchor="middle" fontFamily="Brygada 1918, serif">LV</text>
        <text x={cx - 10 - (rvOut + rLv + 8) / 2} y={cy + 8} fontSize="20" fontWeight="700" textAnchor="middle" fontFamily="Brygada 1918, serif">RV</text>
        <text x={cx - (rLv + lvIn) / 2} y={cy + 8} fontSize="18" fontWeight="700" textAnchor="middle" fontFamily="Brygada 1918, serif">S</text>
        <text x="390" y="34" fontSize="20" fontWeight="700" fontFamily="Brygada 1918, serif">(b)</text>
        <text x="660" y="34" fontSize="15" textAnchor="end" fontFamily="Martian Mono, monospace" fill={systole ? RED : INK}>{systole ? "SYSTOLE" : "DIASTOLE"}</text>
        {/* aorta with two coronary streams: dashed to the LV, solid to the RV */}
        <path d="M530 70 V120" stroke={INK} strokeWidth="10" strokeLinecap="round" />
        <path id="toLv" d="M534 120 C590 160 600 240 580 330" fill="none" stroke={INK} strokeWidth="3" strokeDasharray="8 6" opacity={systole ? 0.25 : 1} />
        <path id="toRv" d="M526 120 C470 160 452 240 470 330" fill="none" stroke={RED} strokeWidth="3" />
        <text x="600" y="360" fontSize="16" textAnchor="middle" fontFamily="Source Serif 4, serif">to LV</text>
        <text x="460" y="360" fontSize="16" textAnchor="middle" fontFamily="Source Serif 4, serif" fill={RED}>to RV</text>
        {systole && <path d="M575 205 l18 18 m0 -18 l-18 18" stroke={RED} strokeWidth="3.4" strokeLinecap="round" />}
        {[0, 0.25, 0.5, 0.75].map((o) => {
          const u = (t * 2 + o) % 1, lv = !systole;
          const P = (a: number[]) => { const [x0, y0, x1, y1, x2, y2, x3, y3] = a, s = 1 - u;
            return [s ** 3 * x0 + 3 * s * s * u * x1 + 3 * s * u * u * x2 + u ** 3 * x3, s ** 3 * y0 + 3 * s * s * u * y1 + 3 * s * u * u * y2 + u ** 3 * y3]; };
          const r = P([526, 120, 470, 160, 452, 240, 470, 330]), l = P([534, 120, 590, 160, 600, 240, 580, 330]);
          return <g key={o}><circle cx={r[0]} cy={r[1]} r="6" fill={RED} />{lv && <circle cx={l[0]} cy={l[1]} r="6" fill={INK} />}</g>;
        })}
        <text x="530" y="400" fontSize="14" textAnchor="middle" fill={GREY} fontFamily="Martian Mono, monospace">aorta · coronary flow</text>
      </svg>
    </Shell>
  );
}
