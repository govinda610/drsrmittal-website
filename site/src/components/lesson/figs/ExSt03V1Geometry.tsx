// ST lesson, fig. 3: V1 is fixed on the sternal border; the heart moves under it. Side view (sternum left, spine right). Geometry is a drawing aid, not measured.
import { useState } from "react";
import { Shell, Seg, Read, INK, RED, GREY } from "./ui";
import { T, Knob, useDrag, clamp } from "./exkit";

const V1 = [76, 150], V8 = [492, 250];
const D0 = 235, D1 = 360, K = 1.25; // diaphragm height: ascites (up) to emphysema (down)
export default function ExSt03V1Geometry() {
  const [dy, setDy] = useState(280), [post, setPost] = useState(false);
  const d = useDrag((_, __, y) => setDy(clamp(y, D0, D1)));
  const t = (dy - D0) / (D1 - D0), C = [290, 152 + 75 * t], rot = 90 * (1 - t), cr = Math.cos((rot * Math.PI) / 180), sr = Math.sin((rot * Math.PI) / 180);
  const tr = (x: number, y: number) => [C[0] + K * (x * cr - y * sr), C[1] + K * (x * sr + y * cr)];
  const ang = (p: number[]) => (Math.atan2(p[1] - V1[1], p[0] - V1[0]) * 180) / Math.PI; // how far each structure lies off V1's line of sight
  const wo = Math.exp(-((ang(tr(-30, -62)) / 10) ** 2)), ws = Math.exp(-((ang(tr(-2, -35)) / 10) ** 2));
  const tot = wo + ws || 1, pO = Math.round((100 * wo) / tot), pS = 100 - pO;
  const lab = (x: number, y: number) => tr(x, y);
  return (
    <Shell schematic
      controls={<>
        <p className="fx-note">Drag the red handle on the diaphragm up or down.</p>
        <Seg label="Posterior wall" value={post ? "p" : "n"} options={[["n", "Normal"], ["p", "ST elevation (posterior)"]]} onChange={(v) => setPost(v === "p")} />
      </>}
      readouts={<>
        <Read label="Heart" value={t < 0.25 ? "horizontal (ascites)" : t > 0.75 ? "vertical (emphysema)" : "in between"} />
        <Read label="V1 looks mostly at" value={pO > pS ? "outflow tract" : "septal base"} />
        <p className="fx-note">The share of V1's view is a drawing aid and has not been measured. The dependence of V1 on posterior leads is expert opinion (ref 1, 1.3 and 1.11).</p>
      </>}>
      <svg viewBox="0 0 560 500" role="img" aria-label="Side view of the chest: fixed V1 electrode, heart tilting with the diaphragm" {...d}>
        <path d="M76 40V390" stroke={INK} strokeWidth="8" strokeLinecap="round" /><T x="76" y="30" a="middle" s={16}>S</T><T x="90" y="64" s={14} c={GREY}>sternum</T>
        <path d="M500 40V390" stroke={GREY} strokeWidth="5" strokeDasharray="2 9" strokeLinecap="round" /><T x="490" y="62" a="end" s={14} c={GREY}>back</T>
        <path d={`M76 ${dy + 14}Q290 ${dy - 36} 500 ${dy + 14}`} fill="none" stroke={INK} strokeWidth="4" /><T x="92" y={dy + 40} s={14} c={GREY}>diaphragm</T>
        <g opacity=".5">{[-30, -15, 0, 15, 30].map((a) => <path key={a} d={`M${V1[0] + 8} ${V1[1]}L${V1[0] + 300 * Math.cos((a * Math.PI) / 180)} ${V1[1] + 300 * Math.sin((a * Math.PI) / 180)}`} stroke={RED} strokeWidth="1.6" strokeDasharray="3 6" />)}</g>
        <g transform={`translate(${C[0]} ${C[1]}) rotate(${rot}) scale(${K})`}>
          <ellipse cx="28" cy="12" rx="44" ry="78" fill="rgba(21,22,26,.06)" stroke={post ? RED : INK} strokeWidth="3.6" />
          <ellipse cx="-30" cy="6" rx="30" ry="62" fill="none" stroke={INK} strokeWidth="3.6" />
          <ellipse cx="-30" cy="-62" rx="24" ry="22" fill="rgba(209,18,43,.12)" stroke={INK} strokeWidth="3" />
          <path d="M-2 -66V70" stroke={INK} strokeWidth="6" strokeLinecap="round" /><path d="M-2 -66V-4" stroke={RED} strokeWidth="6" strokeLinecap="round" />
        </g>
        <T x={lab(-30, -62)[0] - 4} y={lab(-30, -62)[1] - 42} a="middle" s={16} w={700}>RVOT</T><T x={lab(-2, -35)[0] + 6} y={lab(-2, -35)[1] + 32} s={14} c={RED} halo="#fffdfb">septal base</T>
        <T x={lab(-30, 40)[0] - 6} y={lab(-30, 40)[1] + 4} a="end" s={14}>RV</T><T x={lab(36, 30)[0]} y={lab(36, 30)[1]} a="middle" s={16}>LV</T>
        <circle cx={V1[0]} cy={V1[1]} r="11" fill={RED} stroke="#fff" strokeWidth="3" /><T x="62" y="134" a="end" s={18} w={700}>V1</T>
        <path d={post ? `M${V1[0] + 70} ${V1[1] - 26}H${V1[0] + 40}M${V1[0] + 48} ${V1[1] - 33}l-10 7l10 7` : `M${V1[0] + 110} ${V1[1] - 26}H${V1[0] + 30}M${V1[0] + 40} ${V1[1] - 35}l-12 9l12 9`} stroke={RED} strokeWidth={post ? 3 : 5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        {post && <><circle cx={V8[0]} cy={V8[1]} r="11" fill={INK} stroke="#fff" strokeWidth="3" /><T x="476" y="282" a="end" s={18} w={700}>V8</T>
          <path d="M400 250H474M462 241l12 9l-12 9" stroke={RED} strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" /><T x="76" y="424" s={15} c={RED}>posterior ST elevation points to V8,</T><T x="76" y="444" s={15} c={RED}>away from V1</T></>}
        <Knob d="dia" x={290} y={dy - 18} />
        <g transform="translate(76 476)"><rect x="0" y="0" width="420" height="22" fill="none" stroke={INK} strokeWidth="2.6" /><rect x="0" y="0" width={(420 * pO) / 100} height="22" fill={INK} /><rect x={(420 * pO) / 100} y="0" width={(420 * pS) / 100} height="22" fill={RED} />
          <T x="0" y="-8" s={16}>outflow tract {pO}%</T><T x="420" y="-8" a="end" s={16} c={RED}>septal base {pS}%</T></g>
      </svg>
    </Shell>
  );
}
