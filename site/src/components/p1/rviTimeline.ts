// What happens after the right coronary artery closes at O, and after it is opened again.
// Directions and order follow the RVI lesson (sections 2–7); times are illustrative, not patient data.
export type Phase = "healthy" | "blocked" | "reopened";
export type Sim = { t: number; infarct: number; motionLoss: number; dilate: number; bpm: number; bp: number; raP: number;
  stIII: number; stV4R: number; events: { at: number; text: string }[] };

const sm = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Scrubber position u (0..1) -> minutes, on a log-like scale so the first hour gets room. */
export const minutesAt = (u: number, total: number) => (total * (Math.exp(6 * u) - 1)) / (Math.exp(6) - 1);
export const fmt = (m: number) => m < 1 ? "Moments" : m < 60 ? `${Math.round(m)} min` : m < 48 * 60 ? `${(m / 60).toFixed(m < 600 ? 1 : 0)} h` : `${Math.round(m / 1440)} days`;

export const BLOCKED_EVENTS = [
  { at: 0, text: "The right coronary artery closes at the point marked O, before its right ventricular branches." },
  { at: 2, text: "Within minutes the right ventricular free wall stops contracting." },
  { at: 10, text: "ST rises in lead III more than in II, and in the right-sided lead V4R." },
  { at: 30, text: "The stiff right ventricle dilates inside the pericardium; the septum is pushed into the left ventricle." },
  { at: 60, text: "Less blood reaches the left ventricle: blood pressure falls, neck veins rise, the lungs stay clear." },
  { at: 90, text: "With a block this close to the origin, a slow pulse or AV block may appear." },
  { at: 360, text: "Without reperfusion the ischaemic muscle is now infarcting." },
  { at: 600, text: "By about 10 hours, ST elevation in V4R has gone in half of patients. Record it early." },
];
export const REOPENED_EVENTS = [
  { at: 0, text: "The artery is opened (reperfusion)." },
  { at: 3, text: "A reflex may briefly slow the pulse and drop the pressure as flow returns." },
  { at: 240, text: "Right ventricular branches open: the stunned wall starts to move again." },
  { at: 3 * 1440, text: "Over days the right ventricle shrinks back; pressure and output recover." },
  { at: 14 * 1440, text: "The right ventricle usually recovers almost fully. Scar, when present, is small." },
];

export function simulate(phase: Phase, t: number, blockedFor: number): Sim {
  if (phase === "healthy") return { t: 0, infarct: 0, motionLoss: 0, dilate: 0, bpm: 72, bp: 1, raP: 0.3, stIII: 0, stV4R: 0, events: [] };
  const b = phase === "blocked" ? t : blockedFor;                      // minutes the artery stayed closed
  let infarct = 0.7 * sm(0, 20, b) + 0.3 * sm(20, 360, b), motion = sm(0, 5, b), dilate = sm(20, 120, b);
  let bpm = 72 - 18 * sm(60, 120, b), bp = 1 - 0.45 * sm(30, 120, b), raP = 0.3 + 0.5 * sm(30, 120, b);
  let stIII = 2.2 * sm(5, 15, b) * (1 - 0.4 * sm(360, 1440, b)), stV4R = (2 * sm(5, 15, b)) / (1 + Math.exp((b - 600) / 90));
  if (phase === "reopened") {
    const rec = sm(240, 7 * 1440, t), saved = 1 - sm(30, 360, blockedFor) * 0.6;   // later opening saves less
    motion *= 1 - rec * saved; dilate *= 1 - sm(60, 5 * 1440, t) * saved; infarct *= 1 - sm(1440, 14 * 1440, t) * (0.6 + 0.3 * saved);
    // Pressures come back within ~2 days when opened early; after a late opening they still recover, more slowly (lesson: the RV usually recovers).
    const hemo = sm(60, 2 * 1440, t) * saved + sm(2 * 1440, 10 * 1440, t) * (1 - saved) * 0.9;
    bp = Math.min(1, bp + (1 - bp) * hemo); raP = raP - (raP - 0.3) * hemo;
    bpm = bpm + (72 - bpm) * sm(30, 720, t);
    const reflex = sm(1, 3, t) * (1 - sm(6, 15, t));                            // Bezold–Jarisch-type dip
    bpm -= 20 * reflex; bp -= 0.2 * reflex;
    stIII *= 1 - sm(10, 240, t) * 0.7; stV4R *= 1 - sm(10, 180, t);
  }
  const list = phase === "blocked" ? BLOCKED_EVENTS : REOPENED_EVENTS;
  return { t, infarct, motionLoss: motion, dilate, bpm, bp, raP, stIII, stV4R, events: list.filter((e) => e.at <= t) };
}
