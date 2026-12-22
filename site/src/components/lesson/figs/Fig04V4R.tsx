// Fig. 4: V4R is V4 mirrored across the sternum. Drag the electrode along the fifth intercostal space.
import { useRef, useState } from "react";
import { Shell, Seg, Read, INK, RED, GREY } from "./ui";
import { complexPath } from "./complex";

const W = 600, H = 600, Y5 = 300;                        // viewer's left = patient's right
const POS: [string, number][] = [["V6R", 108], ["V5R", 148], ["V4R", 192], ["V3R", 240], ["V3", 360], ["V4", 408], ["V5", 452], ["V6", 492]];
const HEART = { x: 318, y: 335 }, RVW = { x: 262, y: 362 }; // heart centre and RV free wall
const INJURY = { x: -0.82, y: 0.57 };                     // RV injury vector: to the right and down
const RIGHT = "Right-sided leads face the right ventricle.", LEFT = "Left-sided leads face the left ventricle, not the right.";
const NOTE: Record<string, string> = {
  V6R: `Right mid-axillary line, level with V4R. ${RIGHT}`, V5R: `Right anterior axillary line, level with V4R. ${RIGHT}`,
  V3R: `Right of the sternum, halfway between V1 and V4R. ${RIGHT}`,
  V3: `Halfway between V2 and V4, on the left. ${LEFT}`, V4: `Fifth intercostal space, mid-clavicular line, on the left. ${LEFT}`,
  V5: `Left anterior axillary line, level with V4. ${LEFT}`, V6: `Left mid-axillary line, level with V4. ${LEFT}`,
  "between leads": "Drag the electrode along the line, or jump to a lead.",
};

export default function Fig04() {
  const [x, setX] = useState(408), [rvi, setRvi] = useState(true), svg = useRef<SVGSVGElement>(null), drag = useRef(false);
  const toSvgX = (cx: number) => { const r = svg.current!.getBoundingClientRect(); return ((cx - r.left) / r.width) * W; };
  const move = (cx: number) => setX(Math.min(500, Math.max(100, toSvgX(cx))));
  const near = POS.reduce((a, b) => (Math.abs(b[1] - x) < Math.abs(a[1] - x) ? b : a));
  const name = Math.abs(near[1] - x) < 14 ? near[0] : "between leads";
  const dx = x - HEART.x, dy = Y5 - HEART.y, len = Math.hypot(dx, dy);
  const cos = (dx * INJURY.x + dy * INJURY.y) / len;
  const st = rvi ? Math.max(0, 2.4 * cos) : 0; // left leads: no change claimed (none sourced)
  return (
    <Shell schematic
      controls={<>
        <Seg label="Proximal RCA occlusion (RV injury)" value={rvi ? "on" : "off"} options={[["off", "No"], ["on", "Yes"]]} onChange={(v) => setRvi(v === "on")} />
        <div className="fx-field"><span className="fx-l">Jump to a lead</span>
          <div className="fx-seg">{POS.map(([n, px]) => <button key={n} aria-pressed={name === n} onClick={() => setX(px)}>{n}</button>)}</div></div>
      </>}
      readouts={<>
        <Read label="Electrode" value={name} />
        <Read label="ST segment" value={st > 0.4 ? `elevated ${st.toFixed(1)} mm` : "no ST elevation"} tone={st > 0.4 ? "red" : "ink"} />
        <p className="fx-note">{name === "V4R" ? <>Fifth intercostal space, mid-clavicular line, on the <b>right</b>: the mirror image of V4. Only from here does the lead look straight at the right ventricular free wall.</> : NOTE[name]}</p>
      </>}>
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Chest with the electrode at ${name}; ST ${st > 0.4 ? "elevated" : "not elevated"}.`}
        onPointerDown={(e) => { drag.current = true; (e.target as Element).setPointerCapture?.(e.pointerId); move(e.clientX); }}
        onPointerMove={(e) => drag.current && move(e.clientX)} onPointerUp={() => (drag.current = false)}>
        <path d="M220 40 C232 92 196 110 120 128 C76 140 58 190 62 250 L84 470 M380 40 C368 92 404 110 480 128 C524 140 542 190 538 250 L516 470" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
        <path d="M150 140 C200 150 250 146 290 136 M450 140 C400 150 350 146 310 136" fill="none" stroke={INK} strokeWidth="2" />
        <path d={`M300 150 V380`} stroke={INK} strokeWidth="2.2" /><text x="300" y="400" fontSize="15" textAnchor="middle" fontFamily="Brygada 1918, serif" fontWeight="700">S</text>
        <path d={`M70 ${Y5} H530`} stroke={GREY} strokeDasharray="4 7" /><text x="530" y={Y5 - 26} fontSize="14" textAnchor="end" fill={GREY} fontFamily="Martian Mono, monospace">5th ICS</text>
        {[190, 410].map((mx) => <path key={mx} d={`M${mx} 150 V440`} stroke={GREY} strokeDasharray="2 8" />)}
        <path d="M262 300 C232 330 240 392 300 410 C352 424 392 396 396 352 C400 312 372 290 340 296 C318 300 300 292 284 292 C272 292 266 296 262 300 Z" fill="#fbe7e4" stroke={INK} strokeWidth="2.4" />
        <text x="292" y="372" fontSize="18" fontWeight="700" fontFamily="Brygada 1918, serif" fill={rvi ? RED : INK}>RV</text>
        <text x="352" y="350" fontSize="18" fontWeight="700" fontFamily="Brygada 1918, serif">LV</text>
        {POS.map(([n, px]) => <g key={n}><circle cx={px} cy={Y5} r="5" fill="none" stroke={GREY} strokeWidth="1.5" /><text x={px} y={Y5 + 24} fontSize="12" textAnchor="middle" fill={GREY} fontFamily="Martian Mono, monospace">{n}</text></g>)}
        <path d={`M${RVW.x} ${RVW.y} L${x} ${Y5}`} stroke={RED} strokeWidth="2" strokeDasharray="6 5" markerEnd="url(#ah)" />
        <defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill={RED} /></marker></defs>
        <g style={{ cursor: "grab" }}><circle cx={x} cy={Y5} r="17" fill={RED} /><circle cx={x} cy={Y5} r="7" fill="#fff" /></g>
        <rect x="150" y="458" width="300" height="128" rx="10" fill="#fff" stroke={INK} strokeWidth="1.5" />
        <text x="164" y="482" fontSize="14" fontFamily="Martian Mono, monospace">{name}</text>
        <path d={complexPath(170, 532, 5.6, st)} fill="none" stroke={st > 0.4 ? RED : INK} strokeWidth="2.6" strokeLinejoin="round" />
      </svg>
    </Shell>
  );
}
