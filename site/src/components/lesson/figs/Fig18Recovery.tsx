// Fig. 18: the RV recovers. Measured points only: FWMS 3.0 to 1.4 at 3 days with complete reperfusion of the RCA and its RV branches, 3.2 to 3.0 without (ref 76);
// RV late enhancement 31% at 1 week, 10% at 4 months (ref 18). Lines between measured points are schematic. The LV comparison carries no numbers.
import { useState } from "react";
import { Shell, Slider, Seg, Read, INK, RED, GREY } from "./ui";
import { T, useClock, clamp } from "./exkit";

const X0 = 74, X1 = 610, TICKS: [number, string][] = [[0, "0 h"], [0.25, "3 days"], [0.5, "1 week"], [1, "4 months"]];
const px = (p: number) => X0 + p * (X1 - X0);
const label = (p: number) => p <= 0.25 ? `${Math.round((p / 0.25) * 72)} h` : p <= 0.5 ? `${(3 + ((p - 0.25) / 0.25) * 4).toFixed(0)} days` : `${(1 + ((p - 0.5) / 0.5) * 16).toFixed(0)} weeks`;
const fwms = (p: number, rec: boolean) => rec ? (p >= 0.25 ? 1.4 : 3.0 - 1.6 * (p / 0.25)) : (p >= 0.25 ? 3.0 : 3.2 - 0.2 * (p / 0.25));
const FY = (v: number) => 200 - ((v - 1) / 2.4) * 140;
function curve(rec: boolean) { // measured to 3 days, then held (dotted) because no later score is reported
  const a = [0, 0.25].map((p) => `${px(p).toFixed(1)} ${FY(fwms(p, rec)).toFixed(1)}`);
  return { solid: `M${a[0]}L${a[1]}`, held: `M${a[1]}H${X1}` };
}
const ring = (cx: number, cy: number, rOut: number, rIn: (a: number) => number) => {
  let d = `M${cx + rOut} ${cy}A${rOut} ${rOut} 0 1 1 ${cx - rOut} ${cy}A${rOut} ${rOut} 0 1 1 ${cx + rOut} ${cy}Z`;
  for (let i = 0; i <= 72; i++) { const a = (i / 72) * Math.PI * 2, r = rIn(a); d += `${i ? "L" : "M"}${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`; }
  return d + "Z";
};
export default function Fig18() {
  const [rep, setRep] = useState(true), [br, setBr] = useState(true), [p, setP] = useState(0.25), t = useClock(true);
  const rec = rep && br, v = fwms(p, rec), amp = clamp((3.2 - v) / 2.2, 0, 1), ph = 0.5 - 0.5 * Math.cos(t * 5.5);
  const c = curve(rec), c2 = curve(!rec), lgeH = (pct: number) => (pct / 31) * 50;
  const free = (-120 + amp * ph * 40);
  const scarA = (a: number) => { let d = a - 0.9; d = Math.atan2(Math.sin(d), Math.cos(d)); return Math.abs(d) < 0.5; };
  return (
    <Shell schematic
      controls={<>
        <Seg label="RCA reperfusion" value={rep ? "y" : "n"} options={[["n", "None"], ["y", "Reperfused"]]} onChange={(x) => setRep(x === "y")} />
        <Seg label="RV branches" value={rep && br ? "o" : "c"} options={[["o", "Open"], ["c", "Closed"]]} onChange={(x) => { setBr(x === "o"); if (x === "o") setRep(true); }} />
        <Slider label="Time since the occlusion" value={p} min={0} max={1} step={0.01} onChange={setP} show={p < 0.01 ? "hour 0" : p > 0.99 ? "4 months" : label(p)} />
      </>}
      readouts={<>
        <Read label="RV free-wall motion score" value={`${v.toFixed(1)}`} tone={v > 2.5 ? "red" : "ink"} />
        <Read label="RV wall motion" value={amp < 0.15 ? "akinetic" : amp < 0.6 ? "partly back" : "near normal"} />
        <p className="fx-note">Measured: score 3.0 to 1.4 at 3 days when the RCA and its RV branches were completely reperfused (41 of 53 patients); 3.2 to 3.0 when reperfusion was unsuccessful (12 patients) <span className="cite">(76)</span>. The score before 3 days is interpolated; no later score is reported, so the line is dotted.</p>
        <p className="fx-note">RV late enhancement: 31% of patients at 1 week, 10% at 4 months <span className="cite">(18)</span>. The lesson reports RCA reperfusion and RV branches together, so "RCA open, branches closed" is drawn as unsuccessful reperfusion.</p>
        <div className="fx-warn">Some reviews state that the RV can recover without recanalization <span className="cite">(9)</span>. This is flagged for review and is not drawn.</div>
      </>}>
      <svg className="ex" viewBox="0 0 640 720" role="img" aria-label={`RV free-wall motion score ${v.toFixed(1)} at ${label(p)}; RV wall motion ${amp < 0.15 ? "akinetic" : "recovering"}.`}>
        <T x="12" y="28" s={22} w={700} f="Brygada 1918, serif">RV free-wall motion score</T>
        <path d={`M${X0} 50 V204 H${X1}`} stroke={INK} strokeWidth="2" fill="none" />
        {[1, 2, 3].map((s) => <g key={s}><path d={`M${X0 - 6} ${FY(s)} H${X0}`} stroke={INK} strokeWidth="2" /><T x={X0 - 10} y={FY(s) + 6} s={18} a="end" w={700}>{s}</T></g>)}
        {TICKS.map(([q, n]) => <g key={n}><path d={`M${px(q)} 204 v6`} stroke={INK} strokeWidth="2" /><T x={px(q) - (q === 1 ? 28 : 0)} y="232" s={18} a="middle" w={700}>{n}</T></g>)}
        <path d={c2.solid} stroke={GREY} strokeWidth="2.6" strokeDasharray="4 6" fill="none" /><path d={c2.held} stroke={GREY} strokeWidth="2" strokeDasharray="2 7" fill="none" />
        <path d={c.solid} stroke={rec ? INK : RED} strokeWidth="4" fill="none" /><path d={c.held} stroke={rec ? INK : RED} strokeWidth="3" strokeDasharray="2 7" fill="none" />
        <T x={px(0.25) + 8} y={FY(1.4) - 10} s={18} w={700}>1.4</T><T x={px(0.25) + 8} y={FY(3.0) - 10} s={18} w={700} c={RED}>3.0</T>
        <path d={`M${px(p)} 50 V204`} stroke={RED} strokeWidth="2" strokeDasharray="5 5" /><circle cx={px(p)} cy={FY(v)} r="9" fill={RED} stroke="#fff" strokeWidth="3" />
        <T x="12" y="272" s={22} w={700} f="Brygada 1918, serif">RV late enhancement, patients</T>
        {[[0.5, 31, "31%"], [1, 10, "10%"]].map(([q, pc, n]) => <g key={n as string}><rect x={px(q as number) - (q === 1 ? 56 : 28)} y={350 - lgeH(pc as number)} width="56" height={lgeH(pc as number)} fill={INK} stroke={INK} /><T x={px(q as number) - (q === 1 ? 28 : 0)} y={342 - lgeH(pc as number)} s={20} a="middle" w={700}>{n as string}</T></g>)}
        <path d={`M${X0} 350 H${X1}`} stroke={INK} strokeWidth="2" /><T x={px(0.5)} y="374" s={18} a="middle" w={700}>1 week</T><T x={px(1) - 28} y="374" s={18} a="middle" w={700}>4 months</T>
        <T x="12" y="412" s={22} w={700} f="Brygada 1918, serif">RV wall motion (schematic)</T><T x="348" y="412" s={22} w={700} f="Brygada 1918, serif">LV with scar (schematic)</T>
        <g transform="translate(150 560)">
          <circle cx="86" cy="0" r="78" fill="none" stroke={GREY} strokeWidth="2.4" strokeDasharray="5 6" />
          <path d={`M0 -80 Q-14 0 0 80 Q${free} 0 0 -80Z`} fill="#fbe7e4" stroke={rec ? INK : RED} strokeWidth="3.6" strokeLinejoin="round" />
          <T x="-36" y="8" s={24} a="middle" w={700} f="Brygada 1918, serif" c={rec ? INK : RED}>RV</T><T x="96" y="8" s={24} a="middle" w={700} f="Brygada 1918, serif" c={GREY}>LV</T>
        </g>
        <g transform="translate(470 560)">
          <path d={ring(0, 0, 86, (a) => 48 - (scarA(a) ? 0 : 14 * ph))} fill="#f2d6d0" fillRule="evenodd" stroke={INK} strokeWidth="3" />
          <path d={ring(0, 0, 86, () => 48)} clipPath="url(#scar18)" fill={INK} fillRule="evenodd" />
          <clipPath id="scar18"><path d="M0 0 L86 36 L86 100 L-20 100 Z" transform="rotate(30)" /></clipPath>
          <T x="0" y="8" s={24} a="middle" w={700} f="Brygada 1918, serif">LV</T><T x="0" y="124" s={18} a="middle" w={700}>scar does not recover</T>
        </g>
      </svg>
    </Shell>
  );
}
