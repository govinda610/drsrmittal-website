// ST lesson, fig. 4: which leads rose -> which coronary segments the author names as likely. Rules are expert opinion (ref 1, 1.2 to 1.13).
import { useState } from "react";
import { Shell, Seg, INK, RED, GREY } from "./ui";
import { T, MONO } from "./exkit";

type S = 0 | 1 | 2; // 0 none, 1 ST up, 2 ST down
const LEADS = ["aVR", "I", "aVL", "V1", "V2-4", "V5-6", "II", "aVF", "III"] as const;
type L = (typeof LEADS)[number];
const LABEL: Record<L, string> = { aVR: "aVR", I: "I", aVL: "aVL", V1: "V1", "V2-4": "V2–V4", "V5-6": "V5–V6", II: "II", aVF: "aVF", III: "III" };
const SEG: Record<string, string> = {
  LM: "M150 50V95", LADp: "M150 95C146 120 144 135 140 150", LADd: "M140 150C132 190 122 250 112 330", S1: "M140 150L106 174",
  D1: "M128 205C160 215 195 240 214 305", LCx: "M150 95C190 98 240 120 250 170C256 200 256 220 254 245", OM: "M251 172C240 205 232 235 224 270",
  RCA: "M150 50C110 52 66 80 58 140C52 200 62 250 84 300",
};
const NAME: Record<string, [number, number, string]> = { LM: [158, 78, "LM"], LADp: [88, 118, "LAD"], S1: [74, 186, "S1"], D1: [196, 226, "D1"], LCx: [262, 130, "LCx"], OM: [236, 296, "OM"], RCA: [26, 190, "RCA"] };
function rule(st: Record<L, S>, bigAvr: boolean, bigIII: boolean): [string[], string] | null {
  const up = (l: L) => st[l] === 1, dn = (l: L) => st[l] === 2, inf = up("II") || up("III") || up("aVF");
  if (up("aVR") && up("aVL") && up("V1")) return [["LM", "LADp"], "aVR, aVL and V1 together: left main or ostial LAD, or multivessel disease including the proximal LAD (1, 1.12 and 1.13)."];
  if (up("aVR") && up("V1")) return bigAvr ? [["LM", "LADp"], "aVR larger than V1: favours the left main. The LAD and circumflex vectors cancel in V1 but not in aVR (1, 1.3 and 1.9)."] : [["LADp", "S1"], "V1 larger than aVR: points to the LAD proximal to the first septal perforator (1, 1.9)."];
  if (up("aVL") && (dn("II") || dn("aVF") || dn("V2-4") || dn("V5-6"))) return [["LADp", "D1"], "aVL up with depression in inferior or precordial leads: the LAD proximal to the first diagonal (1, 1.8 and 1.10)."];
  if (up("aVL") && !up("V1") && !up("aVR")) return [["D1"], "Isolated aVL elevation: critical stenosis or spasm of the first diagonal (1, 1.8)."];
  if (up("aVR")) return [["LM", "LADp"], "aVR up: diffuse subendocardial ischemia; left main, proximal LAD or severe multivessel disease (1, 1.2)."];
  if (up("V1")) return [["LADp", "S1"], "V1 up: critical stenosis or spasm of the LAD before the first septal perforator, or of the perforator itself (1, 1.11)."];
  if (up("V2-4")) return [["LM", "LADp", "LADd"], "V2 to V4 up without old Q waves: a lesion in the left main or the LAD (1, 1.4 and 1.7)."];
  if (inf && dn("V2-4")) return [["RCA", "LCx"], "Inferior up with V2 to V4 down: may be the mirror of posterior elevation in V7 to V9, from a branch of the RCA or the circumflex (1, 1.4)."];
  if (inf && up("V5-6")) return [["LCx"], "Inferior plus V5 to V6 up: critical circumflex stenosis (1, 1.4)."];
  if (inf && dn("V5-6")) return [["RCA", "OM"], "Inferior up with V5 to V6 down: an additional lesion in a ramus or obtuse marginal branch (1, 1.4)."];
  if (inf && dn("I")) return [["RCA"], "Inferior up with depression in lead I: the RCA (1, 1.5)."];
  if (up("III") && up("II")) return bigIII ? [["RCA"], "III larger than II: the right coronary artery (1, 1.4)."] : [["LCx"], "II larger than III: the circumflex (1, 1.4)."];
  if (up("III") || up("aVF")) return [["RCA"], "Inferior elevation, III the larger: most often the right coronary artery (1, 1.4)."];
  if (up("II")) return [["LCx"], "II larger than III: the circumflex (1, 1.4)."];
  if (up("I")) return [["LCx"], "Lead I faces the high lateral wall, supplied by the circumflex (1, 1.12 and 1.13)."];
  if (dn("V1")) return [["RCA"], "ST depression in V1: right coronary disease in 76% of one series (ref 8)."];
  return null;
}
export default function ExSt04Localizer() {
  const [st, setSt] = useState<Record<L, S>>(Object.fromEntries(LEADS.map((l) => [l, 0])) as Record<L, S>);
  const [bigAvr, setBigAvr] = useState(true), [bigIII, setBigIII] = useState(true);
  const none = LEADS.every((l) => !st[l]), r = rule(st, bigAvr, bigIII), lit = new Set(r?.[0] ?? []);
  const cyc = (l: L) => setSt((s) => ({ ...s, [l]: ((s[l] + 1) % 3) as S }));
  return (
    <Shell schematic
      controls={<>
        <p className="fx-note">Tap a lead on the torso: once for ST up, twice for ST down, three times to clear.</p>
        {st.aVR === 1 && st.V1 === 1 && <Seg label="Which is larger?" value={bigAvr ? "a" : "v"} options={[["a", "aVR"], ["v", "V1"]]} onChange={(v) => setBigAvr(v === "a")} />}
        {st.III === 1 && st.II === 1 && <Seg label="Which is larger?" value={bigIII ? "3" : "2"} options={[["3", "III"], ["2", "II"]]} onChange={(v) => setBigIII(v === "3")} />}
        <div className="fx-seg"><button onClick={() => setSt(Object.fromEntries(LEADS.map((l) => [l, 0])) as Record<L, S>)}>Clear all leads</button></div>
      </>}
      readouts={<>
        <div className="fx-warn" style={{ fontSize: 17 }}>{none ? "Mark the leads that rose or fell." : r ? r[1] : "No rule in the sources."}</div>
        <p className="fx-note">Measured, quoted beside the figure: 1 mm in aVR has 75% sensitivity and 81% specificity (ref 6). Elevation in V1: 84% had LAD disease; depression in V1: 76% had right coronary disease (ref 8). The rules are Dr. Mittal's opinion; no probabilities are drawn.</p>
      </>}>
      <svg className="ex" viewBox="0 0 560 372" role="img" aria-label="Coronary tree and torso with lead buttons">
        {Object.entries(SEG).map(([k, d]) => <path key={k} d={d} fill="none" stroke={lit.has(k) ? RED : INK} strokeWidth={lit.has(k) ? 11 : 6} strokeLinecap="round" opacity={lit.size && !lit.has(k) ? 0.35 : 1} />)}
        <circle cx="150" cy="40" r="16" fill="none" stroke={GREY} strokeWidth="3" /><T x="150" y="45" a="middle" s={13} c={GREY}>Ao</T>
        {Object.entries(NAME).map(([k, [x, y, n]]) => <T key={k} x={x} y={y} s={16} w={700} c={lit.has(k) ? RED : INK} halo="#fffdfb">{n}</T>)}
        <path d="M395 36C350 36 304 56 304 96V280C304 310 320 336 332 346H532C544 336 556 310 556 280V96C556 56 512 36 468 36Z" fill="none" stroke={GREY} strokeWidth="2.6" strokeDasharray="4 6" />
        {LEADS.map((l, i) => { const x = 314 + (i % 3) * 80, y = 54 + Math.floor(i / 3) * 96 + (i >= 3 && i < 6 ? 10 : 0), v = st[l];
          return <g key={l} role="button" aria-label={`${LABEL[l]}: ${["no change", "ST up", "ST down"][v]}`} style={{ cursor: "pointer" }} onClick={() => cyc(l)}>
            <rect x={x} y={y} width="76" height="76" rx="12" fill={v === 1 ? RED : v === 2 ? INK : "#fffdfb"} stroke={v === 1 ? RED : INK} strokeWidth="2.6" />
            <T x={x + 37} y={y + 34} a="middle" s={LABEL[l].length > 3 ? 15 : 19} w={700} c={v ? "#fff" : INK}>{LABEL[l]}</T>
            <T x={x + 37} y={y + 62} a="middle" s={17} c={v ? "#fff" : GREY} w={700}>{["·", "ST ↑", "ST ↓"][v]}</T></g>; })}
      </svg>
    </Shell>
  );
}
