// Fig. 11: the reperfusion reflex (Bezold-Jarisch). Concept and timing from refs 9 and 67. No heart rate or pressure values: schematic traces only.
import { useRef, useState } from "react";
import { Shell, Seg, INK, RED, GREY } from "./ui";
import { T, Knob, useDrag, useClock, calm, clamp, sig } from "./exkit";

const X0 = 165, X1 = 612, OCC = 225, YH = 440, YB = 560;
const dipAt = (x: number, r: number, sup: boolean) => {
  const tau = x - r; if (tau < 0) return 0;
  return sig((tau - 14) / 6) * Math.exp(-Math.max(0, tau - 30) / (sup ? 45 : 130));
};
const hrAt = (x: number, r: number, sup: boolean) => (x < OCC ? 1 : 0.88) - (sup ? 0.14 : 0.55) * dipAt(x, r, sup);
const bpAt = (x: number, r: number, sup: boolean) => (x < OCC ? 1 : 0.9) - (sup ? 0.2 : 0.5) * dipAt(x, r, sup);
const STAGES = ["1  Afferent: receptors in the inferior wall fire", "2  Brainstem: the reflex centre answers", "3  Efferent: the sinus node slows, vessels dilate"];
export default function Fig11() {
  const [r, setR] = useState(340), [sup, setSup] = useState(false), clock = useClock(true), start = useRef<number | null>(null), last = useRef(0);
  const drag = useDrag((k, x) => { if (k === "rep") { setR(clamp(x, OCC + 60, X1 - 130)); if (start.current === null) start.current = last.current; } });
  last.current = clock;
  const age = start.current === null ? 99 : clock - start.current, still = calm();
  const stage = still ? -1 : age < 3.6 ? Math.floor(age / 1.2) : -2;       // -1: calm, show all; -2: finished
  const on = (i: number) => still || stage === i || (stage === -2 && false);
  const hr = Array.from({ length: 260 }, (_, i) => X0 + i * 2.1).reduce<number[]>((a) => { const x = a.length ? a[a.length - 1] : X0 + 44; return a.concat(x + 15 / hrAt(x, r, sup) * 1.1); }, [X0 + 44]).filter((x) => x < X1);
  const bp = Array.from({ length: 121 }, (_, i) => { const x = X0 + (i * (X1 - X0)) / 120; return `${i ? "L" : "M"}${x} ${YB - bpAt(x, r, sup) * 62}`; }).join(" ");
  const flow = (i: number, d: string, col = INK) => <path d={d} fill="none" stroke={on(i) ? RED : col} strokeWidth={on(i) ? 5 : 3} strokeDasharray={on(i) ? "10 8" : undefined} strokeDashoffset={on(i) ? -(clock * 90) % 18 : 0} />;
  return (
    <Shell schematic
      controls={<>
        <Seg label="Support" value={sup ? "s" : "n"} options={[["n", "None"], ["s", "Atropine or pacing"]]} onChange={(v) => setSup(v === "s")} />
        <p className="fx-note">Drag the red marker on the timeline to reperfuse the artery. The reflex loop runs, then the heart rate and the pressure fall.</p>
      </>}
      readouts={<>
        <p className="fx-note"><b>Reflex loop.</b> Reperfusion of the inferior wall stimulates vagal afferent receptors; the arc through the brainstem slows the sinus node (and the AV node) and dilates vessels. Heart rate and pressure fall abruptly within minutes <span className="cite">(9)</span>. In one series the reflex accompanied early reperfusion in 94% and TIMI 3 flow in 89% of the cases in which it occurred <span className="cite">(67)</span>. It is usually transient.</p>
        <p className="fx-note">{sup ? "With atropine or pacing the dip is shallow and short. The means to treat bradycardia should be ready before the artery is opened (9)." : "Without support the fall is deeper and longer."} Traces are schematic: no values.</p>
      </>}>
      <svg {...drag} viewBox="0 0 640 650" role="img" aria-label="Reflex arc from the inferior wall to the brainstem to the sinus node and vessels, and a timeline with a draggable reperfusion marker.">
        <path d="M70 200 C70 140 130 120 170 150 C230 150 250 220 220 270 C190 310 110 300 80 250 C72 236 70 218 70 200Z" fill="#fbe7e4" stroke={INK} strokeWidth="3" />
        <T x="120" y="212" s={26} w={700} f="Brygada 1918, serif">Heart</T>
        <circle cx="150" cy="298" r="15" fill={on(0) ? RED : "#fffdfb"} stroke={INK} strokeWidth="3" /><T x="150" y="305" s={20} a="middle" w={700} c={on(0) ? "#fff" : INK}>R</T>
        <rect x="290" y="30" width="86" height="62" rx="14" fill={on(1) ? "#fbe1df" : "#fffdfb"} stroke={on(1) ? RED : INK} strokeWidth="3" /><T x="333" y="72" s={30} a="middle" w={700} f="Brygada 1918, serif">B</T>
        {flow(0, "M140 300 C20 330 10 62 290 62")}
        {flow(2, "M376 52 C440 52 470 100 500 140")}{flow(2, "M376 66 C440 110 470 190 500 205")}{flow(2, "M376 80 C450 160 460 250 500 270")}
        {[["SAN", 144], ["AVN", 209], ["Vessels", 274]].map(([n, y]) => <g key={n as string}><circle cx="510" cy={y as number} r="11" fill={on(2) ? RED : "#fffdfb"} stroke={INK} strokeWidth="3" /><T x="530" y={(y as number) + 7} s={19} w={700}>{n as string}</T>{n === "Vessels" && <T x="530" y={(y as number) + 30} s={17} c={GREY}>dilate</T>}</g>)}
        <T x="12" y="344" s={17} c={GREY}>R inferior wall receptors · B brainstem</T>
        <T x="320" y="366" s={19} a="middle" w={700} c={RED}>{still ? "1 afferent  ·  2 brainstem  ·  3 efferent" : stage >= 0 ? STAGES[stage] : ""}</T>
        <path d={`M${X0 - 20} 382 V${YB + 14} H${X1}`} stroke={INK} strokeWidth="2" fill="none" /><T x={X1} y={YB + 38} s={17} a="end" c={GREY}>time →</T>
        <T x="8" y={YH + 6} s={18} w={700}>Heart rate</T><T x="8" y={YB - 28} s={18} w={700}>Pressure</T>
        {hr.map((x, i) => <path key={i} d={`M${x} ${YH - 22} V${YH + 22}`} stroke={INK} strokeWidth="3" />)}
        <path d={bp} fill="none" stroke={RED} strokeWidth="4" strokeLinejoin="round" />
        <path d={`M${OCC} 384 V${YB + 14}`} stroke={INK} strokeWidth="3" strokeDasharray="6 5" /><T x={OCC + 8} y={YB + 62} s={19} w={700}>occlusion</T>
        <path d={`M${r} 384 V${YB + 14}`} stroke={RED} strokeWidth="3" /><T x={r + 6} y="398" s={19} w={700} c={RED}>reperfusion</T>
        <Knob d="rep" x={r} y={YB + 14} r={14} hit={44} />
      </svg>
    </Shell>
  );
}
