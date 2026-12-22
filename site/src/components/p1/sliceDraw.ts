// Short-axis cut face, drawn in Dr. Mittal's pen style. Used twice: as the texture on the 3D cut (no labels)
// and as the large labelled panel beside the heart. Canvas top = posterior (back), left = patient's right.
export type Cut = { seg: number[]; S: number; cx: number; cz: number; w: number; d: number };
const INK = "#15161a", PAPER = "#fffdfb", RED = "#d1122b", MUSCLE = "#f0d3cc", FAT = "#f4e2b0";
const TAU = Math.PI * 2;

/** Triangle soup (x,y,z per corner) cut by the plane y = h -> 2D segments x0,z0,x1,z1 ... */
export function contourAt(tris: Float32Array, h: number) {
  const seg: number[] = [], t = tris;
  for (let i = 0; i < t.length; i += 9) {
    const pts: number[] = [];
    for (const [a, b] of [[0, 3], [3, 6], [6, 0]]) {
      const ya = t[i + a + 1] - h, yb = t[i + b + 1] - h;
      if ((ya < 0) !== (yb < 0)) { const f = ya / (ya - yb); pts.push(t[i + a] + f * (t[i + b] - t[i + a]), t[i + a + 2] + f * (t[i + b + 2] - t[i + a + 2])); }
    }
    if (pts.length === 4) seg.push(...pts);
  }
  return seg;
}

export function cutAt(tris: Float32Array, h: number): Cut | null {
  const seg = contourAt(tris, h); if (seg.length < 24) return null;
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < seg.length; i += 2) { x0 = Math.min(x0, seg[i]); x1 = Math.max(x1, seg[i]); z0 = Math.min(z0, seg[i + 1]); z1 = Math.max(z1, seg[i + 1]); }
  return { seg, S: Math.max(x1 - x0, z1 - z0) * 1.15, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 };
}

/** Small deterministic random, so the hand-drawn wobble does not flicker between redraws. */
const rnd = (i: number) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); };

export function drawSlice(c: HTMLCanvasElement, cut: Cut, occluded: boolean, apexward: number, labels = false) {
  const g = c.getContext("2d")!, W = c.width, span = cut.S * (labels ? 1.75 : 1), k = W / span;
  const ox = cut.cx - span / 2, oz = cut.cz - span / 2, X = (x: number) => (x - ox) * k, Y = (z: number) => (z - oz) * k;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, W); g.lineCap = "round"; g.lineJoin = "round";
  if (labels) { g.fillStyle = PAPER; g.fillRect(0, 0, W, W); }
  const px = W / 1024; // line widths are tuned at 1024 px of cut; scale for the zoomed-out panel
  const u = labels ? px / 1.75 : px;
  // LV: patient's left, slightly posterior; shrinks towards the apex
  const m = Math.min(cut.w, cut.d); let r = 0.3 * m * (1 - 0.3 * apexward) * k;
  const lx = X(cut.cx + 0.12 * cut.w), ly = Y(cut.cz - 0.04 * cut.d);
  // outermost distance from the LV centre to the cut outline along a canvas angle (outline is star-shaped from there)
  const reach = (a: number) => {
    const dx = Math.cos(a), dy = Math.sin(a); let best = 0; const q = cut.seg;
    for (let i = 0; i < q.length; i += 4) {
      const ax = X(q[i]) - lx, ay = Y(q[i + 1]) - ly, bx = X(q[i + 2]) - lx, by = Y(q[i + 3]) - ly, ex = bx - ax, ey = by - ay;
      const den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue;
      const t = (ax * ey - ay * ex) / den, s = (ax * dy - ay * dx) / den;
      if (t > 0 && s >= 0 && s <= 1) best = Math.max(best, t);
    }
    return best || r * 1.2;
  };
  const NA = 240, R = Array.from({ length: NA }, (_, i) => reach((i / NA) * TAU));
  { let sum = 0, n = 0; for (let i = 0; i < NA; i++) { const a = (i / NA) * TAU; if (a > 1.55 * Math.PI || a < 0.3 * Math.PI) { sum += R[i]; n++; } }
    r = Math.min(sum / n * 0.96, r * 1.6); }
  const Rat = (a: number) => { const f = (((a % TAU) + TAU) % TAU) / TAU * NA, i = Math.floor(f) % NA; return R[i] + (R[(i + 1) % NA] - R[i]) * (f - Math.floor(f)); };
  const at = (a: number, d: number) => [lx + Math.cos(a) * d, ly + Math.sin(a) * d] as const;
  const outline = () => { g.beginPath(); for (let i = 0; i <= NA; i++) { const a = (i / NA) * TAU; g.lineTo(...at(a, Rat(a))); } g.closePath(); };
  const hatch = (color: string, alpha: number, step: number, ang = 1) => {
    g.save(); g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = 1.4 * u; g.beginPath();
    for (let x = -W; x < 2 * W; x += step) { g.moveTo(x, 0); g.lineTo(x + W * ang, W); } g.stroke(); g.restore();
  };
  // 1. myocardium: wash + fine pen hatching, clipped to the real outline
  g.save(); outline(); g.fillStyle = MUSCLE; g.fill(); g.clip(); hatch(INK, 0.13, 9 * u);
  // 2. geometry of the cavities
  const a0 = 0.35 * Math.PI, a1 = 1.3 * Math.PI, N = 72;
  const rvGrow = Math.max(0, 0.78 - 0.75 * apexward) + (occluded ? 0.5 : 0), rvWall = r * 0.16;
  const cavR = r * (0.64 - 0.16 * apexward);
  const rvOut = (a: number, i: number) => { const taper = Math.sin(Math.PI * i / N) ** 0.6;
    return r + Math.max(0, Math.min(r * rvGrow * taper, Rat(a) - rvWall - r)); };
  const crescent = (outer: (a: number, i: number) => number) => {
    g.beginPath(); for (let i = 0; i <= N; i++) { const a = a0 + (a1 - a0) * (i / N); g.lineTo(...at(a, outer(a, i))); }
    g.arc(lx, ly, r, a1, a0, true); g.closePath();
  };
  // 3. infarct: RV free wall + inferior (posterior) LV wall and inferior septum, transmural
  const infA = 1.12 * Math.PI, infB = 1.78 * Math.PI;
  if (occluded) {
    g.save(); crescent((a) => Rat(a) + 2); g.moveTo(...at(infA, cavR)); for (let i = 0; i <= 40; i++) { const a = infA + (infB - infA) * i / 40; g.lineTo(...at(a, Rat(a) + 2)); } g.arc(lx, ly, cavR, infB, infA, true); g.closePath();
    g.fillStyle = "rgba(209,18,43,0.30)"; g.fill(); g.clip(); hatch(RED, 0.55, 7 * u, -1); g.restore();
  }
  // 4. RV cavity, with coarse trabeculations on the free-wall side
  const hasRV = rvGrow > 0.06;
  if (hasRV) {
    crescent(rvOut); g.fillStyle = PAPER; g.fill();
    g.strokeStyle = INK; g.lineWidth = 2.2 * u; g.beginPath();
    for (let i = 3; i < N - 2; i += 3) { const a = a0 + (a1 - a0) * (i / N), o = rvOut(a, i), len = (0.06 + 0.07 * rnd(i)) * r;
      if (o - r < len * 1.6) continue; g.moveTo(...at(a, o)); g.lineTo(...at(a + 0.02 * (rnd(i + 7) - 0.5), o - len)); }
    g.stroke();
    crescent(rvOut); g.lineWidth = 3.2 * u; g.strokeStyle = occluded ? RED : INK; g.stroke();
  }
  // 5. moderator band: muscle bar from the septum across the RV cavity (mid to apical levels)
  const modA = 0.72 * Math.PI, hasMod = hasRV && apexward > 0.3 && apexward < 0.85;
  if (hasMod) { const o = rvOut(modA, Math.round(N * (modA - a0) / (a1 - a0)));
    g.beginPath(); g.moveTo(...at(modA, r)); g.quadraticCurveTo(...at(modA + 0.05, (r + o) / 2), ...at(modA, o));
    g.strokeStyle = INK; g.lineWidth = r * 0.085; g.stroke(); g.strokeStyle = MUSCLE; g.lineWidth = r * 0.085 - 4.4 * u; g.stroke(); }
  // 6. LV cavity: round, or D-shaped when the dilated RV pushes the septum flat
  const septA = 0.82 * Math.PI, flat = occluded ? 0.3 : 0;
  const cav = (a: number) => cavR * (1 - flat * Math.max(0, Math.cos(a - septA)) ** 3);
  g.beginPath(); for (let i = 0; i <= 120; i++) { const a = (i / 120) * TAU; g.lineTo(...at(a, cav(a))); } g.closePath();
  g.fillStyle = PAPER; g.fill(); g.strokeStyle = INK; g.lineWidth = 3.2 * u; g.stroke();
  g.lineWidth = 1.6 * u; g.beginPath(); // fine LV trabeculae
  for (let i = 0; i < 60; i++) { const a = (i / 60) * TAU + 0.03; const d = cav(a); g.moveTo(...at(a, d)); g.lineTo(...at(a, d - (0.03 + 0.03 * rnd(i + 99)) * r)); }
  g.stroke();
  // 7. papillary muscles (mid level) or mitral leaflets (base)
  const pmAL = 0.2 * Math.PI, pmPM = 1.38 * Math.PI, hasPM = apexward >= 0.22 && apexward < 0.8, hasMV = apexward < 0.22;
  if (hasPM) for (const a of [pmAL, pmPM]) {
    g.save(); g.translate(...at(a, cav(a) * 0.68)); g.rotate(a); g.beginPath(); g.ellipse(0, 0, cavR * 0.24, cavR * 0.17, 0, 0, TAU);
    g.fillStyle = occluded && a === pmPM ? "#eba2a6" : MUSCLE; g.fill(); g.strokeStyle = INK; g.lineWidth = 2.6 * u; g.stroke(); g.restore();
  }
  if (hasMV) { const c1 = at(1.25 * Math.PI, cavR * 0.8), c2 = at(0.25 * Math.PI, cavR * 0.8);
    g.strokeStyle = INK; g.lineWidth = 4 * u;
    g.beginPath(); g.moveTo(...c1); g.quadraticCurveTo(...at(0.75 * Math.PI, cavR * 0.62), ...c2); g.stroke();
    g.beginPath(); g.moveTo(...c1); g.quadraticCurveTo(...at(1.75 * Math.PI, cavR * 0.35), ...c2); g.stroke(); }
  // 8. coronary arteries in cross-section, sitting in epicardial fat on the surface
  const vessels = [
    { key: "LAD", a: a0 - 0.06, rca: false, show: true },
    { key: "PDA", a: a1 + 0.06, rca: true, show: apexward < 0.9 },
    { key: "RCA", a: 0.98 * Math.PI, rca: true, show: apexward < 0.25 },
    { key: "AM", a: 0.98 * Math.PI, rca: true, show: apexward >= 0.25 && apexward < 0.75 },
    { key: "OM", a: 1.88 * Math.PI, rca: false, show: apexward < 0.7 },
  ].filter((v) => v.show).map((v) => ({ ...v, p: at(v.a, Rat(v.a) - r * 0.1) }));
  for (const v of vessels) {
    g.beginPath(); g.ellipse(v.p[0], v.p[1], r * 0.15, r * 0.11, v.a, 0, TAU); g.fillStyle = FAT; g.fill();
    g.beginPath(); g.arc(v.p[0], v.p[1], r * 0.07, 0, TAU); g.fillStyle = "#fbe9ea"; g.fill(); g.strokeStyle = RED; g.lineWidth = 3 * u; g.stroke();
    g.beginPath(); g.arc(v.p[0], v.p[1], r * 0.042, 0, TAU); g.fillStyle = occluded && v.rca ? INK : "#e8354a"; g.fill();
  }
  g.restore(); // end outline clip
  // 9. the real outline in ink
  outline(); g.strokeStyle = INK; g.lineWidth = 5.5 * u; g.stroke();
  g.textAlign = "center"; g.textBaseline = "middle"; g.font = `700 ${r * 0.36}px "Brygada 1918", serif`;
  g.fillStyle = INK; g.fillText("LV", lx + (occluded ? cavR * 0.12 : 0), ly);
  const am = 0.86 * Math.PI, rvMid = hasRV ? (r + rvOut(am, Math.round(N * (am - a0) / (a1 - a0)))) / 2 : 0;
  if (hasRV && rvMid - r > r * 0.22) { g.fillStyle = occluded ? RED : INK; g.font = `700 ${Math.min(r * 0.32, (rvMid - r) * 1.1)}px "Brygada 1918", serif`; g.fillText("RV", ...at(am, rvMid)); }
  if (!labels) return;
  // 10. labelled panel: leader lines to the outside, his habit of naming every part
  const label = (anchor: readonly [number, number], dir: number, text: string, color = INK) => {
    const [tx, ty] = at(dir, Rat(dir) + r * 0.62), c = Math.cos(dir);
    const [ex, ey] = at(dir, Rat(dir) + r * 0.5);
    g.strokeStyle = color; g.fillStyle = color; g.lineWidth = 1.8 * px;
    g.beginPath(); g.moveTo(...anchor); g.lineTo(ex, ey); g.stroke(); g.beginPath(); g.arc(anchor[0], anchor[1], 4 * px, 0, TAU); g.fill();
    g.textAlign = c > 0.3 ? "left" : c < -0.3 ? "right" : "center"; g.textBaseline = "middle";
    g.font = `600 ${30 * px}px "Source Serif 4", serif`;
    const lines = text.split("\n"), wMax = Math.max(...lines.map((l) => g.measureText(l).width)), pad = 40 * px, al = g.textAlign;
    const left = al === "left" ? tx : al === "right" ? tx - wMax : tx - wMax / 2, shift = Math.max(0, pad - left) - Math.max(0, left + wMax - (W - pad));
    const yy = Math.min(W - 60 * px, Math.max(60 * px, ty));
    lines.forEach((line, i) => g.fillText(line, tx + shift, yy + (i - (lines.length - 1) / 2) * 34 * px));
  };
  label(at(0, (cav(0) + Rat(0)) / 2), -0.03 * Math.PI, "LV wall\nthick");
  label(at(septA, (cav(septA) + r) / 2), 0.6 * Math.PI, "Septum");
  if (hasRV) label(at(1.06 * Math.PI, Rat(1.06 * Math.PI) - rvWall / 2), 1.06 * Math.PI, "RV free wall\nthin", occluded ? RED : INK);
  if (hasMod) label(at(modA, r + (rvOut(modA, Math.round(N * (modA - a0) / (a1 - a0))) - r) * 0.5), 0.76 * Math.PI, "Moderator band");
  if (hasPM) label(at(pmAL, cav(pmAL) * 0.68), 0.17 * Math.PI, "Papillary\nmuscle");
  if (hasMV) label(at(1.75 * Math.PI, cavR * 0.35), 1.62 * Math.PI, "Mitral valve");
  for (const v of vessels) {
    const dir = { LAD: 0.4 * Math.PI, PDA: 1.3 * Math.PI, RCA: 0.9 * Math.PI, AM: 0.9 * Math.PI, OM: 1.84 * Math.PI }[v.key]!;
    const name = { LAD: "LAD", PDA: "PDA (from RCA)", RCA: "RCA", AM: "Acute marginal\n(from RCA)", OM: "Obtuse marginal" }[v.key]!;
    label(v.p, dir, occluded && v.rca ? name.replace(/ ?\n?\(from RCA\)|$/, " · no flow") : name, occluded && v.rca ? RED : INK);
  }
  if (occluded) label(at(1.45 * Math.PI, (cavR + r) / 2), 1.46 * Math.PI, "Infarct: RV and\ninferior wall", RED);
  // orientation, as if looking up from the feet (the standard short-axis view)
  g.fillStyle = "#5b5d63"; g.font = `500 ${20 * px}px "Martian Mono", monospace`; g.textBaseline = "middle";
  g.textAlign = "center"; g.fillText("BACK", W / 2, 22 * px); g.fillText("FRONT (chest wall)", W / 2, W - 22 * px);
  g.save(); g.translate(22 * px, W / 2); g.rotate(-Math.PI / 2); g.fillText("PATIENT'S RIGHT", 0, 0); g.restore();
  g.save(); g.translate(W - 22 * px, W / 2); g.rotate(Math.PI / 2); g.fillText("PATIENT'S LEFT", 0, 0); g.restore();
}
