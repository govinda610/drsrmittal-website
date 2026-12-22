// Fig. 14: treatment sandbox. Each lever nudges the inputs of the fig. 9 engine in the DIRECTION the lesson reports (sections 4 and 5).
// Nothing here is a dose or a patient value: all outputs are relative (0 to 1) and illustrative.
import { engine } from "./engine09";

export type Levers = { rep: 0 | 1 | 2; vol: 0 | 1 | 2; nit: boolean; atro: boolean; pace: boolean; nor: boolean; dob: boolean; ino: boolean; peep: boolean; mcs: boolean };
export const START: Levers = { rep: 0, vol: 0, nit: false, atro: false, pace: false, nor: false, dob: false, ino: false, peep: false, mcs: false };
const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

export function run(l: Levers) {
  // starting picture: proximal occlusion, stunned RV free wall, slow rate, no AV synchrony (atrial kick lost)
  let rv = [0.3, 0.3, 0.8][l.rep];
  rv += [0, 0.1, -0.12][l.vol];            // some volume: up the Starling curve (72, 73); a lot: past the ceiling, RV dilates against the pericardium
  rv -= l.nit ? (rv < 0.6 ? 0.1 : 0.02) : 0; // preload lowered: the RV has little margin (74, 85)
  rv += l.nor ? 0.05 : 0;                  // pressure without more RV afterload; better coronary perfusion (1)
  rv += l.dob ? 0.2 : 0;                   // RV ejection fraction rose in the crossover (73)
  rv += l.ino ? 0.12 : 0;                  // lower pulmonary vascular resistance, RV afterload down (87)
  rv -= l.peep ? 0.12 : 0;                 // afterload up (1)
  if (l.mcs) rv = Math.max(rv, 0.9);       // an RV pump takes over the RV output (88, 89)
  rv = cl(rv, 0.2, 1);
  const hr = l.pace ? 75 : l.atro ? 72 : 55, av = l.pace;
  const e = engine({ rv, peri: true, ra: true, hr, av, lv: l.dob ? 1 : 1 });
  const e0 = engine({ rv: cl(rv - (l.ino ? 0.12 : 0)), peri: true, ra: true, hr, av, lv: 1 }); // the same state without iNO
  const bp = l.ino ? e0.bp : cl(e.bp + (l.nor ? 0.14 : 0) - (l.nit ? 0.1 : 0));              // iNO: systemic pressure unchanged (87)
  const pcwp = l.ino ? e0.lvP : e.lvP;                                                          // iNO: wedge pressure unchanged (87)
  const raP = cl(e.raP + [0, 0.08, 0.22][l.vol] - (l.nit ? 0.08 : 0) - (l.ino ? 0.07 : 0) + (l.peep ? 0.06 : 0) - (l.mcs ? 0.12 : 0));
  const co = e.co * (l.nor ? 1.02 : 1);
  return { rv, shift: e.shift, dil: e.dil, lvFill: e.lvFill, bp, raP, pcwp, papi: cl((e.rvOut / (raP + 0.25)) * 0.62), cpo: cl(bp * co * 0.9), rvOut: e.rvOut, sv: e.sv };
}
export type Out = ReturnType<typeof run>;
