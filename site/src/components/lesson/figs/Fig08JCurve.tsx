// Fig. 8: the pericardial pressure-volume relation is J-shaped. Qualitative only (no axis numbers), per the source.
import { useState } from "react";
import { Shell, Slider, Bar, INK, RED, GREY } from "./ui";

const W = 600, H = 420, X0 = 70, Y0 = 360, PW = 490, PH = 300;
const pressure = (v: number, open: number) => { const b = 7 - 5.2 * open, k = 0.05 * (1 - open) + 0.012 * open;
  return 0.06 * v + k * (Math.exp(b * Math.max(0, v - 0.35)) - 1); };
const PMAX = pressure(1, 0);
const px = (v: number) => X0 + v * PW, py = (p: number) => Y0 - (p / PMAX) * PH;

export default function Fig08() {
  const [rv, setRv] = useState(0.25), [open, setOpen] = useState(0);
  const v = 0.42 + 0.5 * rv, p = pressure(v, open);
  const curve = Array.from({ length: 101 }, (_, i) => { const x = i / 100; return `${i ? "L" : "M"}${px(x).toFixed(1)} ${py(pressure(x, open)).toFixed(1)}`; }).join(" ");
  const ppc = Math.max(0, (p - pressure(0.55, open)) / PMAX);   // pressure the sac adds beyond the resting point
  const lvTrue = Math.max(0.05, 0.62 - 0.45 * rv * (1 - 0.85 * open)); // septum shifted, LV underfilled
  const lvMeasured = Math.min(1, lvTrue + ppc * 1.6);
  const steep = ppc > 0.08;
  return (
    <Shell schematic
      controls={<>
        <Slider label="Right ventricular volume" value={rv} min={0} max={1} step={0.01} onChange={setRv} show={rv < 0.33 ? "normal" : rv < 0.66 ? "dilating" : "acutely dilated"} />
        <Slider label="Pericardium" value={open} min={0} max={1} step={0.01} onChange={setOpen} show={open < 0.1 ? "intact" : open > 0.9 ? "opened" : "opening"} />
      </>}
      readouts={<>
        <Bar label="Measured LV diastolic pressure" v={lvMeasured} />
        <Bar label="True LV filling (transmural) pressure" v={lvTrue} tone="red" />
        <p className="fx-note">{steep ? "On the steep part: every extra millilitre of RV raises the pressure around both ventricles. The measured LV pressure looks high, but the LV is underfilled." : "On the flat part: the sac adds little pressure. Measured and true LV filling agree."}</p>
      </>}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Pericardial pressure against volume: flat at first, then steep.">
        <path d={`M${X0} ${Y0 - PH - 10} V${Y0} H${X0 + PW + 10}`} fill="none" stroke={INK} strokeWidth="2.4" />
        <text x={X0 - 14} y={Y0 - PH - 16} fontSize="20" fontWeight="700" fontFamily="Brygada 1918, serif">P</text>
        <text x={X0 + PW + 14} y={Y0 + 6} fontSize="20" fontWeight="700" fontFamily="Brygada 1918, serif">V</text>
        <text x={X0 + PW / 2} y={Y0 + 36} fontSize="15" textAnchor="middle" fill={GREY} fontFamily="Source Serif 4, serif">Volume of both ventricles inside the pericardium</text>
        <path d={curve} fill="none" stroke={INK} strokeWidth="3.4" strokeLinecap="round" />
        <text x={px(0.2)} y={py(pressure(0.2, open)) - 16} fontSize="15" textAnchor="middle" fontFamily="Source Serif 4, serif">flat part: heart at rest</text>
        {open < 0.5 && <text x={px(0.86)} y={py(pressure(0.86, open)) + 4} fontSize="15" fontFamily="Source Serif 4, serif" dx="12">steep part</text>}
        <path d={`M${px(v)} ${Y0} V${py(p)} H${X0}`} fill="none" stroke={RED} strokeWidth="1.6" strokeDasharray="5 5" />
        <circle cx={px(v)} cy={py(p)} r="11" fill={RED} /><text x={px(v)} y={py(p) + 5} fontSize="13" fontWeight="700" textAnchor="middle" fill="#fff">O</text>
      </svg>
    </Shell>
  );
}
