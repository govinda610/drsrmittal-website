// Research library data, shaped at build time from public/data/publications.json (276 verified records).
import fs from "node:fs";
import path from "node:path";

type Raw = { t: string; y: number; j: string; d: string; c: number | null; k: string; oa: string; p: string; a: string; au: string };
export type Paper = { id: string; title: string; year: number; journal: string; doi: string; cites: number; theme: string; type: string;
  free: string; pmid: string; abstract: string; authors: string };

const T = (re: RegExp, s: string) => re.test(s);
/** Theme from the existing tag, refined by title words for the records tagged "other". */
function theme(r: Raw) {
  const t = r.t;
  if (r.k === "RV infarction") return "Right ventricular infarction";
  if (r.k === "exercise/treadmill ECG") return "Exercise ECG (TMT)";
  if (r.k === "esophageal ECG") return "Oesophageal ECG";
  if (r.k === "right heart / pulmonary") return "Right heart and lungs";
  if (r.k === "echocardiography") return "Echocardiography";
  if (["coronary / MI", "coronary microvascular"].includes(r.k)) return "Coronary disease";
  if (r.k === "hypertension") return "Blood pressure";
  if (/Springer|Insights into Electrocard/.test(r.j)) return "ECG and arrhythmia";
  if (r.k === "ECG / arrhythmia" || T(/block|ectopic|rhythm|junctional|torsades|QT|aVR|lead V1|repolari|aberran|tachycardia|sinus|Stokes|pacing|J point|U wave|Q wave|ST-Segment|voltage|alternans|preexcitation|accessory/i, t)) return "ECG and arrhythmia";
  if (T(/blood pressure|\bBP\b|normotensive|LV mass|pulse pressure|hypertens/i, t)) return "Blood pressure";
  if (T(/aspirin|drug|metoprolol|calcium channel|nitrate|digoxin|inotropic|garlic|platelet|Ayurvedic|nimodipine|atenolol|ivabradin|diuretic/i, t)) return "Drugs and therapeutics";
  if (T(/echocardiog|colour flow|septal defect|valve|mitral|aortic|aneurysm|cyst|ductus|Fallot|stenosis|vena cava|murmur|atrial enlargement|LV remodel|diastolic|pericard|cardiomyopath|rheumatic/i, t) || ["pericardial disease", "cardiomyopathy", "rheumatic heart disease"].includes(r.k)) return "Structural heart disease";
  if (T(/jugular venous/i, t)) return "Clinical examination";
  return "General medicine (early work)";
}
function type(r: Raw) {
  if (/Springer eBooks/.test(r.j)) return "Book chapter";
  if (/^Insights into Electrocardiograms/.test(r.t)) return "Book";
  if (/^(Response|Letter)|need for further|other side of the coin|when to treat\?/i.test(r.t)) return "Letter or comment";
  if (r.k === "case report" || /What Could Be the Cause|^(Aneurysm|Left ventricular pseudo|Inferior sinus|Tetralogy|Type A|Congenital|Patent ductus|Idiopathic|Isolated infund|Communication)/i.test(r.t)) return "Case report";
  return "Article";
}

let cache: Paper[] | null = null;
export function papers(): Paper[] {
  if (cache && !import.meta.env?.DEV) return cache; // in dev, re-read so data edits show up
  const raw = JSON.parse(fs.readFileSync(path.resolve("public/data/publications.json"), "utf8")) as Raw[];
  cache = raw.map((r, i) => ({ id: `p${i}`, title: r.t, year: r.y, journal: /Springer eBooks/.test(r.j) ? "Insights into Electrocardiograms with MCQs (Springer)" : r.j || "—", doi: r.d, cites: r.c ?? 0, theme: theme(r), type: type(r),
    free: r.oa, pmid: r.p, abstract: r.a, authors: r.au?.trim() || "" }))
    .sort((a, b) => b.year - a.year || a.title.localeCompare(b.title));
  return cache;
}
export const count = <T,>(xs: T[], f: (x: T) => string) => { const m = new Map<string, number>(); xs.forEach((x) => m.set(f(x), (m.get(f(x)) ?? 0) + 1)); return [...m].sort((a, b) => b[1] - a[1]); };
