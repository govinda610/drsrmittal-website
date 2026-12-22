// Fig. 14: treatment sandbox. A 2D control panel driving the fig. 9 engine (via sandbox14.ts). Teaches physiology, not dosing.
import { useMemo, useState } from "react";
import { Shell, INK, RED, GREY } from "./ui";
import { run, START, type Levers } from "./sandbox14";
import { Badge, Note, RefLinks, LEVELS } from "./rvikit";
import { RUNGS } from "./Fig13Ladder";
import { T } from "./exkit";

type Def = { k: keyof Levers; name: string; moves: string; rung: string; lvl: string; opts?: [number, string][] };
const DEFS: Def[] = [
  { k: "rep", name: "Reperfusion", moves: "RV free wall", rung: "Reperfusion", lvl: "Obs", opts: [[0, "Closed"], [1, "RCA open, RV branch closed"], [2, "RCA and RV branch open"]] },
  { k: "vol", name: "Volume", moves: "RV preload, RA", rung: "Fluid", lvl: "Obs", opts: [[0, "None"], [1, "Some"], [2, "Past the ceiling"]] },
  { k: "nit", name: "Nitrate", moves: "preload, blood pressure", rung: "Nitrates", lvl: "MA" },
  { k: "atro", name: "Atropine", moves: "heart rate", rung: "Atropine and pacing", lvl: "EO" },
  { k: "pace", name: "AV-sequential pacing", moves: "rate and atrial kick", rung: "Atropine and pacing", lvl: "EO" },
  { k: "nor", name: "Noradrenaline", moves: "blood pressure", rung: "Noradrenaline", lvl: "Exp" },
  { k: "dob", name: "Dobutamine", moves: "RV contraction", rung: "Dobutamine", lvl: "RCT" },
  { k: "ino", name: "Inhaled nitric oxide", moves: "RV afterload", rung: "Inhaled nitric oxide", lvl: "Obs" },
  { k: "peep", name: "High PEEP", moves: "RV afterload (adverse)", rung: "Ventilation (PEEP)", lvl: "EO" },
  { k: "mcs", name: "Mechanical support (RV pump)", moves: "RV output", rung: "Mechanical support", lvl: "Obs" },
];
const OUTS: [string, keyof ReturnType<typeof run>][] = [["Septum pushed into LV", "shift"], ["RV size", "dil"], ["LV filling", "lvFill"], ["Blood pressure", "bp"], ["Right atrial pressure", "raP"], ["Wedge pressure (PCWP)", "pcwp"], ["PAPi", "papi"], ["Cardiac power output", "cpo"]];
const loop = (x: number, y: number, w: number, h: number, col: string, dash?: string) =>
  <path d={`M${x} ${y} L${x} ${y - h * 0.15} C${x + w * 0.1} ${y - h} ${x + w * 0.85} ${y - h} ${x + w} ${y - h * 0.9} L${x + w} ${y} Z`} fill="none" stroke={col} strokeWidth="3.4" strokeLinejoin="round" strokeDasharray={dash} />;
export default function Fig14() {
  const [l, setL] = useState<Levers>(START), [open, setOpen] = useState<string | null>(null);
  const o = useMemo(() => run(l), [l]), b = useMemo(() => run(START), []), moved = JSON.stringify(l) !== JSON.stringify(START);
  const set = (k: keyof Levers, v: number | boolean) => setL((p) => ({ ...p, [k]: v }));
  const lx = 330, cy = 186, R = 74, rvRx = R * (0.95 + o.dil * 0.7), rvRy = R * (1.12 + o.dil * 0.35), rvCx = lx - R * 0.62 - o.dil * 24;
  const lvPath = Array.from({ length: 97 }, (_, i) => { const a = (i / 96) * Math.PI * 2, push = o.shift * Math.max(0, -Math.cos(a)) ** 3, r = R * (1 - push * 0.5); return `${i ? "L" : "M"}${(lx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`; }).join(" ") + "Z";
  const sacR = Math.max(lx + R - (rvCx - rvRx), rvRy * 2) / 2 + 18, sacX = (lx + R + rvCx - rvRx) / 2;
  const dir = (v: number, v0: number) => (Math.abs(v - v0) < 0.02 ? "same" : v > v0 ? "higher" : "lower");
  const loops = (x: ReturnType<typeof run>, col: string, lcol: string, dash?: string) => <>
    {loop(40 + (1 - x.lvFill) * 100, 488, 50 + 190 * x.sv, 92 * (0.35 + 0.65 * x.bp), lcol, dash)}{loop(40 + x.dil * 90, 488, 50 + 170 * x.rvOut, 52 * (0.6 + 0.4 * (1 - x.dil * 0.6)), col, dash)}</>;
  return (
    <Shell schematic
      controls={<div className="rvf-list">
        {DEFS.map((d) => { const on = d.opts ? (l[d.k] as number) > 0 : (l[d.k] as boolean), rung = RUNGS.find((r) => r.n === d.rung)!;
          return (
            <div key={d.k}>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                <span style={{ font: "700 17px/1.2 var(--serif)", flex: "1 1 150px" }}>{d.name}<small style={{ display: "block", font: "500 12px var(--mono)", color: GREY }}>moves: {d.moves}</small></span>
                <Badge k={d.lvl} />
                <button className="rvf-x" aria-expanded={open === d.k} onClick={() => setOpen(open === d.k ? null : d.k)}>Source</button>
              </div>
              <div className="fx-seg" role="group" aria-label={d.name} style={{ marginTop: 6 }}>
                {d.opts ? d.opts.map(([v, t]) => <button key={v} aria-pressed={l[d.k] === v} onClick={() => set(d.k, v)}>{t}</button>)
                  : [[false, "Off"], [true, "On"]].map(([v, t]) => <button key={String(v)} aria-pressed={on === v} onClick={() => set(d.k, v as boolean)}>{t as string}</button>)}
              </div>
              {open === d.k && <Note onClose={() => setOpen(null)}><p><b>{LEVELS[d.lvl].name}.</b> {rung.note}</p><p>Sources: <RefLinks refs={rung.refs} /></p></Note>}
            </div>);
        })}
      </div>}
      readouts={<p className="fx-note">Each lever pushes the same small model as figure 9, in the direction the lesson reports. Bars are relative; the ghost tick marks the untreated starting state: proximal occlusion, stunned RV, slow rate, no atrial kick.</p>}>
      <div className="rvf-stick"><div className="rvf-banner" style={{ marginBottom: 8, marginTop: 30 }}>Teaches physiology, not dosing. Values on screen are illustrative.</div>
      <svg className="ex" viewBox="0 0 600 514" role="img" aria-label="Short-axis section with RV, septum and LV, a right atrial pressure gauge and pressure-volume loops.">
        <circle cx={sacX} cy={cy} r={sacR} fill="none" stroke={INK} strokeWidth="3.4" />
        <ellipse cx={rvCx} cy={cy} rx={rvRx} ry={rvRy} fill={o.rv < 0.6 ? "#fbe1df" : "#fffdfb"} stroke={o.rv < 0.6 ? RED : INK} strokeWidth="3.4" strokeDasharray={o.rv < 0.6 ? "10 7" : undefined} />
        <path d={lvPath} fill="#f2d6d0" stroke={INK} strokeWidth="3.4" />
        <circle cx={lx + o.shift * 10} cy={cy} r={R * (0.6 - o.shift * 0.22)} fill="#fffdfb" stroke={INK} strokeWidth="2.6" />
        <T x={lx + o.shift * 10} y={cy + 9} s={26} a="middle" w={700} f="Brygada 1918, serif">LV</T>
        <T x={rvCx - rvRx * 0.45} y={cy + 9} s={26} a="middle" w={700} f="Brygada 1918, serif" c={o.rv < 0.6 ? RED : INK}>RV</T>
        <T x={lx - R + 6 + o.shift * 30} y={cy - 26} s={20} w={700} f="Brygada 1918, serif">S</T>
        <rect x="22" y="70" width="30" height="190" rx="6" fill="#fffdfb" stroke={INK} strokeWidth="3" /><rect x="25" y={260 - 3 - o.raP * 184} width="24" height={o.raP * 184} fill={RED} />
        <path d={`M16 ${260 - 3 - b.raP * 184} h42`} stroke={GREY} strokeWidth="3" strokeDasharray="4 4" />
        <T x="37" y="290" s={22} a="middle" w={700} f="Brygada 1918, serif">RA</T>
        <T x="40" y="378" s={17} c={GREY}>Pressure–volume loops (relative)</T>
        <path d="M40 488 V392 M40 488 H570" stroke={INK} strokeWidth="1.8" fill="none" />
        {moved && loops(b, GREY, GREY, "6 6")}{loops(o, RED, INK)}
        {moved && <T x="566" y="508" s={16} a="end" c={GREY}>grey dashed: untreated start</T>}
        <text x="566" y="378" fontSize="20" textAnchor="end" fontFamily="Source Serif 4, serif"><tspan fill={INK} fontWeight="700">LV</tspan>  <tspan fill={RED} fontWeight="700">RV</tspan></text>
      </svg>
      <div style={{ marginTop: 10, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: "8px 22px" }}>
        {OUTS.map(([n, k]) => { const v = o[k] as number, v0 = b[k] as number, d = dir(v, v0);
          return (
            <div key={k} className="fx-bar"><span style={{ display: "flex", justifyContent: "space-between", fontWeight: 600 }}>{n}<small style={{ font: "600 13px var(--mono)", color: d === "same" ? GREY : RED }}>{d === "same" ? "= same" : d === "higher" ? "▲ higher" : "▼ lower"}</small></span>
              <i style={{ position: "relative" }}><em style={{ width: `${Math.max(2, v * 100)}%`, background: INK }} /><b style={{ position: "absolute", left: `${v0 * 100}%`, top: -3, width: 3, height: 18, background: RED }} /></i></div>);
        })}
      </div></div>
    </Shell>
  );
}
