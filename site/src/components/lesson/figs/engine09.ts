// Interdependence engine (fig. 9): relative directions only, from refs (3, 14, 63, 64, 65).
export function engine(p: { rv: number; peri: boolean; ra: boolean; hr: number; av: boolean; lv: number }) {
  const fail = 1 - p.rv;                                   // 0 healthy .. 0.8 badly stunned free wall
  const kick = p.ra && p.av ? 1 : p.ra ? 0.88 : 0.8;          // atrial booster: lost with RA ischaemia or AV dissociation
  const fillTime = Math.max(0.55, 1 - Math.max(0, p.hr - 70) / 120) * (p.hr < 55 ? 0.9 : 1); // too fast or too slow both hurt
  const dil = fail * 0.9;                                  // RV dilatation
  const constraint = p.peri ? 1 : 0.35;                    // shared pressure inside a tight sac
  const shift = Math.min(0.6, dil * 0.55 * constraint);    // septum pushed into the LV
  const rvOut = Math.max(0.08, (1 - fail * 0.85) * kick * fillTime);
  const lvFill = Math.max(0.06, rvOut * (1 - shift));       // series + septal interaction
  const sv = lvFill * (0.55 + 0.45 * p.lv);
  const co = sv * Math.min(1.3, p.hr / 70) * (p.hr > 120 ? 0.9 : 1);
  const bp = Math.min(1, 0.25 + 0.75 * co);
  const raP = Math.min(1, 0.2 + 0.6 * fail * (0.6 + 0.4 * constraint) + (kick < 1 ? 0.08 : 0));
  const lvP = Math.min(1, 0.32 * lvFill + 0.35 * shift * constraint + 0.12); // measured LV diastolic: sac pressure inflates it
  return { dil, shift, rvOut, lvFill, sv, co, bp, raP, lvP, raAboveLv: raP > lvP };
}

