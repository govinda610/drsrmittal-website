// Fig. 2: drag O along the RCA; the territory, ECG and haemodynamic expectation follow sections 2.1–2.4, 3.4 and 7.3.
// His grammar: solid = dominant route, dashed = hidden or collateral route.
import { useEffect, useMemo, useRef, useState } from "react";
import { Shell, Seg, INK, RED, GREY } from "./ui";

const RCA = "M300 92 C232 96 168 150 150 236 C136 306 170 384 250 414 C290 428 318 430 340 430";
const LCX = "M362 92 C430 100 500 150 520 240 C534 320 500 396 420 422 C392 430 366 432 340 430";
const LAD = "M342 104 C350 180 352 290 372 400";
const B = { ra: 0.07, rsda: 0.11, rv1: 0.3, rv2: 0.44, am: 0.58, crux: 0.97 };
type Dom = "right" | "left";

export default function Fig02() {
  const rca = useRef<SVGPathElement>(null), svg = useRef<SVGSVGElement>(null), drag = useRef(false);
  const [u, setU] = useState(0.04), [dom, setDom] = useState<Dom>("right"), [mb, setMb] = useState(false), [pts, setPts] = useState<[number, number][]>([]);
  useEffect(() => { const p = rca.current!, L = p.getTotalLength();
    setPts(Array.from({ length: 201 }, (_, i) => { const q = p.getPointAtLength((i / 200) * L); return [q.x, q.y]; })); }, []);
  const at = (f: number) => pts[Math.round(f * 200)] ?? [0, 0];
  const move = (cx: number, cy: number) => { const r = svg.current!.getBoundingClientRect(), x = ((cx - r.left) / r.width) * 680, y = ((cy - r.top) / r.height) * 520;
    let best = 0, d = 1e9; pts.forEach(([px, py], i) => { const dd = (px - x) ** 2 + (py - y) ** 2; if (dd < d) { d = dd; best = i; } }); setU(best / 200); };
  const out = useMemo(() => {
    const right = dom === "right", ra = u < B.ra, rv = u < B.am, inf = right && u < B.crux;
    const rvState = !rv ? "spared" : right ? (mb ? "infarcted; apex and anterior wall partly kept alive by the LAD through the moderator band" : "infarcted") : "partly injured: the circumflex also supplies the RV free wall";
    const ecg = right ? (rv ? "ST elevation in II, III, aVF with III greater than II; ST elevation in V4R and often V1. ST depression in I and aVL is common but not reliable alone."
        : u < B.crux ? "ST elevation in II, III, aVF. V4R shows no ST elevation." : "Beyond the crux: a small inferior territory; the right ventricle is not involved.")
      : rv ? "Non-dominant RCA: ST elevation in V1 to V3 and the right-sided leads without inferior changes. It mimics an anterior infarction." : "A small territory; the ECG may show little.";
    const hemo = !rv ? "RV infarction not expected." : !right ? "Isolated RV infarction is possible: usually a good outlook." : ra ? "Most at risk: the right atrium has lost its booster too. Hypotension, RV failure (class B) or shock (class C) more likely." : "From RV dysfunction without failure (class A) to RV failure (class B).";
    const avn = right && u < B.crux ? (u < B.rsda ? "AV block more likely: occlusion at the very origin" : "AV node artery threatened: AV block possible") : "AV node supply spared";
    return { ra, rv, inf, rvState, ecg, hemo, avn };
  }, [u, dom, mb]);
  const [ox, oy] = at(u), hatch = "url(#hatch)";
  const branch = (f: number, dx: number, dy: number, key: string, dashed = false, color = INK) => { const [x, y] = at(f);
    return <path key={key} d={`M${x} ${y} q${dx / 2} ${dy / 3} ${dx} ${dy}`} fill="none" stroke={u < f ? RED : color} strokeWidth="2.4" strokeDasharray={dashed ? "6 5" : undefined} />; };
  return (
    <Shell schematic
      controls={<>
        <Seg label="Dominance" value={dom} options={[["right", "Right (80–85%)"], ["left", "Left (15–20%)"]]} onChange={setDom} />
        <Seg label="Moderator band collateral from the LAD" value={mb ? "on" : "off"} options={[["off", "Absent"], ["on", "Present"]]} onChange={(v) => setMb(v === "on")} />
        <div className="fx-field"><span className="fx-l">Place the block</span><div className="fx-seg">
          <button onClick={() => setU(0.04)}>At the origin</button><button onClick={() => setU(0.2)}>After the RA branch</button>
          <button onClick={() => setU(0.7)}>After the RV branches</button></div></div>
      </>}
      readouts={<>
        <div className="fx-out"><b>Territory</b><p>Right atrium: {out.ra ? <em>injured</em> : "spared"}. RV free wall: {out.rv ? <em>{out.rvState}</em> : "spared"}. Inferior LV: {out.inf ? <em>infarcted</em> : "spared"}. {out.avn}.</p></div>
        <div className="fx-out"><b>Expected ECG</b><p>{out.ecg}</p></div>
        <div className="fx-out"><b>Expected haemodynamics</b><p>{out.hemo}</p></div>
      </>}>
      <svg ref={svg} viewBox="0 0 680 520" role="img" aria-label="Right coronary artery with its branches; drag O to place the block."
        onPointerDown={(e) => { drag.current = true; move(e.clientX, e.clientY); }} onPointerMove={(e) => drag.current && move(e.clientX, e.clientY)} onPointerUp={() => (drag.current = false)} onPointerLeave={() => (drag.current = false)}>
        <defs><pattern id="hatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="9" height="9" fill="#fbe1df" /><path d="M0 0V9" stroke={RED} strokeWidth="2.4" /></pattern></defs>
        <path d="M110 150 C70 120 80 60 150 66 C200 70 226 110 214 150 C200 186 140 186 110 150 Z" fill={out.ra ? hatch : "#fff"} stroke={INK} strokeWidth="2.4" />
        <text x="146" y="128" fontSize="20" fontWeight="700" fontFamily="Brygada 1918, serif">RA</text>
        <path d="M176 214 C150 300 170 370 250 398 C300 412 330 408 346 404 C340 320 330 240 300 170 C250 170 200 180 176 214 Z" fill={out.rv ? hatch : "#fff"} stroke={INK} strokeWidth="2.4" />
        <text x="232" y="300" fontSize="22" fontWeight="700" fontFamily="Brygada 1918, serif" fill={out.rv ? RED : INK}>RV</text>
        <path d="M356 404 C420 404 486 380 504 300 C516 240 490 180 440 160 C410 150 380 160 368 172 C376 260 374 340 356 404 Z" fill={out.inf ? hatch : "#fff"} stroke={INK} strokeWidth="2.4" />
        <text x="430" y="300" fontSize="22" fontWeight="700" fontFamily="Brygada 1918, serif">LV</text>
        <text x="442" y="328" textAnchor="middle" fontSize="15" fontWeight="600" fontFamily="Martian Mono, monospace" fill="#2f2d2b" stroke="#fffdfb" strokeWidth="5" paintOrder="stroke">inferior wall</text>
        <circle cx="340" cy="430" r="44" fill="#fffdfb" stroke={GREY} strokeDasharray="3 5" />
        <circle cx="330" cy="76" r="26" fill="#fffdfb" stroke={INK} strokeWidth="2.4" /><text x="330" y="82" fontSize="14" textAnchor="middle" fontFamily="Martian Mono, monospace">Ao</text>
        <path d={LCX} fill="none" stroke={INK} strokeWidth={dom === "left" ? 4 : 2.6} strokeDasharray={dom === "left" ? undefined : "8 7"} />
        <path d={LAD} fill="none" stroke={INK} strokeWidth="3.4" /><text x="376" y="150" fontSize="15" fontFamily="Martian Mono, monospace">LAD</text>
        {mb && <path d="M356 330 C320 320 290 318 262 326" fill="none" stroke={INK} strokeWidth="2.4" strokeDasharray="6 5" />}
        {mb && <text x="262" y="346" fontSize="13" fontFamily="Martian Mono, monospace">MB</text>}
        {dom === "left" && <path d="M470 400 C430 380 380 360 330 352" fill="none" stroke={INK} strokeWidth="2.6" />}
        <path ref={rca} d={RCA} fill="none" stroke={INK} strokeWidth={dom === "right" ? 4.4 : 2.6} strokeDasharray={dom === "right" ? undefined : "8 7"} />
        {pts.length > 0 && <path d={`M${pts[0][0]} ${pts[0][1]} ${pts.slice(1, Math.round(u * 200) + 1).map(([x, y]) => `L${x} ${y}`).join(" ")}`} fill="none" stroke={INK} strokeWidth="5" />}
        {pts.length > 0 && <path d={`M${ox} ${oy} ${pts.slice(Math.round(u * 200)).map(([x, y]) => `L${x} ${y}`).join(" ")}`} fill="none" stroke={RED} strokeWidth={dom === "right" ? 4.4 : 2.6} opacity=".85" />}
        {pts.length > 0 && <>{branch(B.ra, -34, -30, "ra")}{branch(B.rv1, 50, 22, "rv1")}{branch(B.rv2, 54, 8, "rv2")}{branch(B.am, 60, -14, "am")}{branch(0.9, 4, -40, "avn")}</>}
        <text x="120" y="230" fontSize="15" fontFamily="Martian Mono, monospace">RCA</text><text x="530" y="200" fontSize="15" fontFamily="Martian Mono, monospace">LCX</text>
        <text x="352" y="398" fontSize="15" fontWeight="600" fontFamily="Martian Mono, monospace" fill="#2f2d2b" stroke="#fffdfb" strokeWidth="5" paintOrder="stroke">AVN</text>
        <g style={{ cursor: "grab" }}><circle cx={ox} cy={oy} r="16" fill={INK} /><text x={ox} y={oy + 6} fontSize="17" fontWeight="700" textAnchor="middle" fill="#fff" fontFamily="Brygada 1918, serif">O</text></g>
      </svg>
    </Shell>
  );
}
