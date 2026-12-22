// Fig. 13: evidence ladder. Every number and level is taken from sections 5.1 to 5.7 of the lesson; reference numbers are shown.
// Filled marker = evidence in RV infarction (patients or its models). Hollow dashed marker = extrapolated from LV shock or other settings.
import { useState } from "react";
import { Shell, Seg, INK, RED, GREY } from "./ui";
import { Note, RefLinks } from "./rvikit";

const LV = ["RCT", "MA", "Obs", "Exp", "EO"], LONG: Record<string, string> = { RCT: "Randomized", MA: "Meta-analysis", Obs: "Observational", Exp: "Experimental", EO: "Expert opinion" };
export type Rung = { n: string; sec: string; m: [string, boolean][]; note: string; refs: string };
export const RUNGS: Rung[] = [
  { n: "Reperfusion", sec: "5.1", m: [["Obs", true]], refs: "76, 77, 11, 78",
    note: "53 patients: complete reperfusion of the RCA and its RV branches in 41 (77%); free-wall motion score 3.0 to 1.4 at 3 days. In the 12 (23%) with failed reperfusion the score stayed 3.2 to 3.0. Persistent hypotension or low output 83% against 12%; mortality 58% against 2% (76). China registry, 1,988 patients: in-hospital mortality 3.1% with primary intervention against 12.6% with none (77)." },
  { n: "Fluid", sec: "5.2", m: [["Obs", true], ["Exp", true], ["EO", false]], refs: "72, 73, 83, 1, 75, 82",
    note: "Six dogs: volume restored output to baseline, needing RV end-diastolic pressure of 9 to 16 mm Hg (72). 13 patients: volume did not raise the cardiac index in the 10 with wedge pressure below 18 mm Hg (73). 1,561 patients: the middle and highest tertiles of day-1 fluid had lower mortality (hazard ratios 0.64 and 0.66); confounding likely (83). Published ceilings disagree (expert opinion)." },
  { n: "Nitrates", sec: "5.3", m: [["MA", true], ["Obs", true]], refs: "85, 74, 84, 37, 38",
    note: "Meta-analysis of 5 studies (1,113 patients), very low certainty: relative risk of adverse events 1.31 (95% CI 0.81 to 2.12) for sublingual nitroglycerin; no study evaluated benefit (85). The rule began with a retrospective cohort of 40 patients (74). Guidelines advise avoidance, with no graded recommendation (37, 38)." },
  { n: "Atropine and pacing", sec: "5.4", m: [["Obs", true], ["EO", false]], refs: "1, 92, 90, 14",
    note: "Atropine first for vagal bradycardia and Mobitz I block: expert opinion (1). AV-sequential pacing is preferred, to keep the atrial kick: expert opinion (1); case report of a bridge (90). Transvenous pacing in acute RV infarction is hazardous: VT and VF very frequent, threshold high (92, observational)." },
  { n: "Noradrenaline", sec: "5.5", m: [["Exp", false], ["EO", false]], refs: "1",
    note: "First vasopressor once preload is optimized. Raised output without raising RV afterload in animals; expert opinion (1). No trial in RV infarction." },
  { n: "Dobutamine", sec: "5.5", m: [["RCT", true]], refs: "73, 75",
    note: "Randomized crossover of 9 patients, after volume loading: dobutamine against nitroprusside raised the cardiac index (2.0 to 2.7 against 2.1 to 2.3 l/min/m2), the stroke volume index (29 to 36 against 29 to 30 ml/m2) and the RV ejection fraction (30% to 42% against 34% to 37%) (73). A haemodynamic crossover, not an outcome trial. Caution when systolic pressure is below 90 mm Hg (75)." },
  { n: "Dopamine", sec: "5.5", m: [["RCT", false], ["EO", false]], refs: "9, 1",
    note: "Listed as an initial option in the 2024 seminar (9). Higher mortality than noradrenaline in the cardiogenic shock subgroup of a randomized trial (SOAP II), not in RV infarction (1). Sources disagree." },
  { n: "Adrenaline", sec: "5.5", m: [["RCT", false], ["Obs", false]], refs: "1",
    note: "Discouraged. Observational data and a small randomized trial in shock, not in RV infarction (1)." },
  { n: "Milrinone", sec: "5.5", m: [["RCT", false], ["Obs", false]], refs: "75, 93",
    note: "DOREMI, mainly LV shock: no better than dobutamine (75). Propensity-matched analysis of infarction shock: 30-day mortality 50.6% against 41.5% before and 46.5% against 41.9% after matching (p = 0.362) (93)." },
  { n: "Inhaled nitric oxide", sec: "5.6", m: [["Obs", true]], refs: "87",
    note: "13 patients with RV infarction and cardiogenic shock, brief inhalation: mean right atrial pressure down 12%, pulmonary vascular resistance down 36%, cardiac index up 24%; systemic pressure and wedge pressure unchanged. Acute haemodynamic study, no outcome data (87)." },
  { n: "Ventilation (PEEP)", sec: "5.6", m: [["EO", false]], refs: "1",
    note: "High positive end-expiratory pressure raises the RV afterload and should be avoided; hypoxia should be corrected. Expert opinion (1). Not tested in RV infarction." },
  { n: "Mechanical support", sec: "5.7", m: [["Obs", true], ["RCT", false]], refs: "88, 89, 96",
    note: "RECOVER RIGHT: 30 patients with RV failure, 30-day survival 73.3%; the infarction subgroup is too small to read (88). 5 patients with inferior STEMI and failed RCA intervention: systolic pressure 91 to 136 mm Hg, lactate 4.5 to 1.6 (89). DanGer Shock (RCT, LV pump) excluded overt RV failure (96)." },
];
const R = RUNGS;
const best = (r: Rung) => Math.min(...r.m.map(([l]) => LV.indexOf(l)));
const Dot = ({ rv, dim }: { rv: boolean; dim: boolean }) => (
  <svg width="100%" style={{ maxWidth: 30, opacity: dim ? 0.12 : 1 }} viewBox="0 0 30 30" aria-hidden>
    <circle cx="15" cy="15" r="10" fill={rv ? INK : "none"} stroke={INK} strokeWidth="3" strokeDasharray={rv ? undefined : "4 3.5"} />
  </svg>
);
export default function Fig13() {
  const [filter, setFilter] = useState<"all" | "rv" | "lv">("all"), [order, setOrder] = useState<"sec" | "lvl">("sec"), [open, setOpen] = useState<string | null>(null);
  const shown = (r: Rung) => filter === "all" || r.m.some(([, rv]) => (filter === "rv") === rv);
  const rows = R.filter(shown).sort((a, b) => (order === "lvl" ? best(a) - best(b) : 0));
  const grid = { display: "grid", gridTemplateColumns: "minmax(0,1fr) repeat(5, clamp(26px, 7vw, 46px))", alignItems: "center", gap: 2 } as const;
  return (
    <Shell
      controls={<>
        <Seg label="Show evidence" value={filter} options={[["all", "All"], ["rv", "In RV infarction"], ["lv", "Extrapolated"]]} onChange={setFilter} />
        <Seg label="Order" value={order} options={[["sec", "Section 5"], ["lvl", "Best level first"]]} onChange={setOrder} />
        <div className="rvf-banner">None of these rests on a randomized outcome trial in RV infarction.</div>
      </>}
      readouts={<>
        <div className="fx-r"><span><svg width="22" height="22" viewBox="0 0 30 30" style={{ verticalAlign: "-4px" }}><circle cx="15" cy="15" r="10" fill={INK} stroke={INK} strokeWidth="3" /></svg> studied in RV infarction</span></div>
        <div className="fx-r"><span><svg width="22" height="22" viewBox="0 0 30 30" style={{ verticalAlign: "-4px" }}><circle cx="15" cy="15" r="10" fill="none" stroke={INK} strokeWidth="3" strokeDasharray="4 3.5" /></svg> extrapolated from LV shock or other settings</span></div>
        <p className="fx-note">RCT randomized trial · MA meta-analysis · Obs observational · Exp experimental · EO expert opinion. The dobutamine rung is a randomized crossover of 9 patients measuring haemodynamics, not outcomes (73). Sources are in sections 5.1 to 5.7.</p>
      </>}>
      <div style={{ padding: "4px 2px" }} role="list" aria-label="Treatments and the level of evidence behind each">
        <div style={{ ...grid, font: "700 13px var(--mono)", paddingBottom: 6, borderBottom: `2px solid ${INK}` }}>
          <span>Rung</span>{LV.map((l) => <span key={l} style={{ textAlign: "center" }} title={LONG[l]}>{l}</span>)}
        </div>
        {rows.map((r) => (
          <div key={r.n} role="listitem">
            <button className="rvf-row" style={{ ...grid, border: 0, borderBottom: "1px dashed rgba(17,18,22,.25)", borderRadius: 0, padding: "4px 2px", minHeight: 50, background: open === r.n ? "#fbe7e4" : "transparent", color: INK }} aria-expanded={open === r.n} onClick={() => setOpen(open === r.n ? null : r.n)}>
              <span lang="en" style={{ font: "600 clamp(16px, 4.3vw, 18px)/1.2 var(--serif)", textAlign: "left", hyphens: "auto", overflowWrap: "break-word" }}>{r.n} <small style={{ font: "500 12px var(--mono)", color: GREY }}>{r.sec}</small></span>
              {LV.map((l) => { const m = r.m.find(([x]) => x === l); return <span key={l} style={{ display: "grid", placeItems: "center" }}>{m ? <Dot rv={m[1]} dim={filter !== "all" && (filter === "rv") !== m[1]} /> : null}</span>; })}
            </button>
            {open === r.n && <Note onClose={() => setOpen(null)}><p>{r.note}</p><p style={{ font: "600 15px var(--mono)", color: RED }}>Sources: <RefLinks refs={r.refs} /></p></Note>}
          </div>
        ))}
      </div>
    </Shell>
  );
}
