// Fig. 9: interdependence engine. A tiny steady-state model that reproduces the DIRECTIONS of refs (3, 14, 63, 64, 65):
// a failing RV free wall dilates the RV, the pericardium shares the pressure, the septum shifts left, the LV underfills,
// output and pressure fall, and RA pressure exceeds LV filling pressure. Values are relative (0..1), never patient data.
import { useMemo, useState } from "react";
import { Shell, Slider, Seg, Bar, INK, RED, GREY } from "./ui";
import { engine } from "./engine09";

export default function Fig09() {
  const [rv, setRv] = useState(1), [peri, setPeri] = useState(true), [ra, setRa] = useState(true), [hr, setHr] = useState(72), [av, setAv] = useState(true), [lv, setLv] = useState(1);
  const e = useMemo(() => engine({ rv, peri, ra, hr, av, lv }), [rv, peri, ra, hr, av, lv]);
  const preset = (k: "a" | "b" | "c") => { setRv(k === "a" ? 1 : 0.3); setPeri(k !== "c"); setRa(true); setAv(true); setHr(72); setLv(1); };
  // short-axis geometry: RV drawn as an ellipse behind the LV, so the LV covers its inner part (a crescent)
  const lx = 330, cy = 250, R = 92, flat = e.shift, rvRx = R * (0.95 + e.dil * 0.7), rvRy = R * (1.12 + e.dil * 0.35), rvCx = lx - R * 0.62 - e.dil * 26;
  const lvPath = Array.from({ length: 97 }, (_, i) => { const a = (i / 96) * Math.PI * 2, push = flat * Math.max(0, -Math.cos(a)) ** 3;
    const r = R * (1 - push * 0.5); return `${i ? "L" : "M"}${(lx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`; }).join(" ") + "Z";
  const sacR = Math.max(lx + R - (rvCx - rvRx), rvRy * 2) / 2 + 22, sacX = (lx + R + rvCx - rvRx) / 2;
  const loop = (x: number, y: number, w: number, h: number, col: string) =>
    <path d={`M${x} ${y} L${x} ${y - h * 0.15} C${x + w * 0.1} ${y - h} ${x + w * 0.85} ${y - h} ${x + w} ${y - h * 0.9} L${x + w} ${y} Z`} fill="none" stroke={col} strokeWidth="3.4" strokeLinejoin="round" />;
  return (
    <Shell schematic
      controls={<>
        <div className="fx-field"><span className="fx-l">Start from</span><div className="fx-seg">
          <button onClick={() => preset("a")}>(a) Normal</button><button onClick={() => preset("b")}>(b) RV infarction</button><button onClick={() => preset("c")}>(c) Pericardium open</button></div></div>
        <Slider label="RV free-wall contraction" value={rv} min={0.2} max={1} step={0.01} onChange={setRv} show={rv > 0.85 ? "normal" : rv > 0.5 ? "reduced" : "stunned"} />
        <Seg label="Pericardium" value={peri ? "i" : "o"} options={[["i", "Intact"], ["o", "Open"]]} onChange={(v) => setPeri(v === "i")} />
        <Seg label="Right atrial contraction" value={ra ? "y" : "n"} options={[["y", "Normal"], ["n", "Lost (RA ischaemia)"]]} onChange={(v) => setRa(v === "y")} />
        <Seg label="AV synchrony" value={av ? "y" : "n"} options={[["y", "Sinus"], ["n", "AV block / dissociation"]]} onChange={(v) => setAv(v === "y")} />
        <Slider label="Heart rate" value={hr} min={40} max={140} onChange={setHr} show={`${hr}/min`} />
        <Slider label="LV contraction" value={lv} min={0.4} max={1} step={0.01} onChange={setLv} show={lv > 0.85 ? "normal" : "reduced"} />
      </>}
      readouts={<>
        <Bar label="LV filling" v={e.lvFill} /><Bar label="Blood pressure" v={e.bp} tone={e.bp < 0.55 ? "red" : undefined} />
        <Bar label="Right atrial pressure" v={e.raP} tone={e.raAboveLv ? "red" : undefined} /><Bar label="LV filling pressure (measured)" v={e.lvP} />
        <p className="fx-note">{e.raAboveLv ? "Right atrial pressure is above the LV filling pressure: the signature of RV infarction." : "Right atrial pressure stays below the LV filling pressure, as normal."} {e.shift > 0.25 && peri ? "The septum is pushed into the LV (D-shape)." : ""}</p>
      </>}>
      <svg viewBox="0 0 600 700" role="img" aria-label="Short-axis section with pericardium, RV and LV; pressure-volume loops of both ventricles.">
        <circle cx={sacX} cy={cy} r={peri ? sacR : sacR + 30} fill="none" stroke={peri ? INK : GREY} strokeWidth={peri ? 3.4 : 1.6} strokeDasharray={peri ? undefined : "4 9"} />
        <text x={sacX} y={cy - sacR - 12} fontSize="22" fontWeight="700" textAnchor="middle" fontFamily="Brygada 1918, serif">P {peri ? "" : "(open)"}</text>
        <ellipse cx={rvCx} cy={cy} rx={rvRx} ry={rvRy} fill={rv < 0.6 ? "#fbe1df" : "#fffdfb"} stroke={rv < 0.6 ? RED : INK} strokeWidth="3.4" strokeDasharray={rv < 0.6 ? "10 7" : undefined} />
        <path d={lvPath} fill="#f2d6d0" stroke={INK} strokeWidth="3.4" />
        <circle cx={lx + flat * 10} cy={cy} r={R * (0.6 - flat * 0.22)} fill="#fffdfb" stroke={INK} strokeWidth="2.6" />
        <text x={lx + flat * 10} y={cy + 9} fontSize="28" fontWeight="700" textAnchor="middle" fontFamily="Brygada 1918, serif">LV</text>
        <text x={rvCx - rvRx * 0.45} y={cy + 9} fontSize="28" fontWeight="700" textAnchor="middle" fontFamily="Brygada 1918, serif" fill={rv < 0.6 ? RED : INK}>RV</text>
        <text x={lx - R + 4 + flat * 30} y={cy - 30} fontSize="20" fontWeight="700" fontFamily="Brygada 1918, serif">S</text>
        <text x="40" y="500" fontSize="15" fontFamily="Martian Mono, monospace">Pressure–volume loops (relative)</text>
        <path d="M40 680 V520 M40 680 H570" stroke={INK} strokeWidth="1.8" />
        {loop(70 + (1 - e.lvFill) * 120, 674, 60 + 220 * e.sv, 140 * (0.4 + 0.6 * e.bp), INK)}
        {loop(70 + e.dil * 110, 674, 60 + 200 * e.rvOut, 46 * (0.6 + 0.4 * (1 - e.dil * 0.6)), RED)}
        <text x="566" y="672" fontSize="13" textAnchor="end" fontFamily="Martian Mono, monospace" fill={GREY}>volume →</text>
        <text x="46" y="536" fontSize="13" fontFamily="Martian Mono, monospace" fill={GREY}>pressure ↑</text>
        <text x="566" y="540" fontSize="16" textAnchor="end" fontFamily="Source Serif 4, serif"><tspan fill={INK} fontWeight="700">LV</tspan>  <tspan fill={RED} fontWeight="700">RV</tspan></text>
      </svg>
    </Shell>
  );
}
