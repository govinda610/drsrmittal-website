// Career rhythm strip: one heartbeat per year, the R wave as tall as that year's papers, on ECG paper where each
// big square is 5 papers. His Springer book (51 chapters, 2023) is one marker, not 52 "papers". Scrub with a
// finger or the mouse, or use the arrow keys; a live readout replaces tooltips. Tap/click/Enter selects a year.
import "./careerStrip.css";
import { prefersReducedMotion } from "../../lib/ecg";

export type StripPub = { t: string; y: number; j: string; c: number | null; k: string };
export type Strip = { select(year: number | null): void };

const Y0 = 1969;                     // MBBS
const UNIT = 10, TOP = 22, BOTTOM = 3; // viewBox units per paper; papers of headroom above, room for the S wave below
const LABEL: Record<string, string> = {
  "ECG / arrhythmia": "ECG and arrhythmia", "right heart / pulmonary": "Right heart and lungs", "exercise/treadmill ECG": "Exercise ECG",
  "RV infarction": "RV infarction", echocardiography: "Echocardiography", "coronary / MI": "Coronary disease", "case report": "Case reports",
  hypertension: "Hypertension", "esophageal ECG": "Oesophageal ECG", "coronary microvascular": "Microvascular disease",
  "pericardial disease": "Pericardial disease", cardiomyopathy: "Cardiomyopathy", "rheumatic heart disease": "Rheumatic heart disease",
};
// Verified milestones (the Life timeline and About page use the same facts).
const MILES: [number, string, string][] = [
  [1969, "MBBS", "MBBS, Rajasthan University, gold medal"], [1974, "MD", "MD Medicine, RNT Medical College, Udaipur"],
  [1979, "DM", "DM Cardiology, PGIMER, Chandigarh"], [1995, "Professor", "Professor and Head of Cardiology, JLN Medical College, Ajmer"],
  [1997, "ISE President", "President, Indian Society of Electrocardiology"],
  [2005, "Principal · B.C. Roy Award", "Principal, JLN Medical College (2005–08); B.C. Roy National Award"],
  [2023, "Springer book", "Insights into Electrocardiograms with MCQs, Springer"],
];
const isBook = (p: StripPub) => /Springer eBooks/.test(p.j) || /^Insights into Electrocardiograms/.test(p.t);
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/** PQRST for one year (x in year units 0..1), R height = papers. Zero papers: a flat line. */
function beatPoints(i: number, n: number): string {
  const x0 = i * 100;
  if (!n) return `L${x0 + 100} 0`;
  const pts: [number, number][] = [[0.22, 0], [0.25, -3], [0.28, -5.5], [0.31, -3], [0.34, 0], [0.44, 0], [0.47, 4],
    [0.5, -n * UNIT], [0.53, 18], [0.57, 0], [0.67, 0], [0.7, -5], [0.74, -9], [0.78, -5], [0.82, 0], [1, 0]];
  return pts.map(([u, y]) => `L${(x0 + u * 100).toFixed(1)} ${y}`).join(" ");
}

export function mountCareerStrip(host: HTMLElement, pubs: StripPub[], onSelect: (year: number | null) => void): Strip {
  const Y1 = Math.max(...pubs.map((p) => p.y)), N = Y1 - Y0 + 1;
  const years = Array.from({ length: N }, (_, i) => pubs.filter((p) => p.y === Y0 + i && !isBook(p)));
  const book = pubs.filter(isBook), bookYear = book.length ? Math.max(...book.map((p) => p.y)) : null;
  const chapters = book.filter((p) => /Springer eBooks/.test(p.j)).length;
  const counts = years.map((a) => a.length), total = counts.reduce((a, b) => a + b, 0);
  const busiest = counts.indexOf(Math.max(...counts));
  const ix = (y: number) => y - Y0, pct = (i: number) => ((i + 0.5) / N) * 100;
  const yPct = (papers: number) => ((BOTTOM * UNIT + papers * UNIT) / ((TOP + BOTTOM) * UNIT)) * 100; // % from the bottom
  const trace = `M0 0 ${counts.map((n, i) => beatPoints(i, n)).join(" ")}`;
  const vb = `0 ${-TOP * UNIT} ${N * 100} ${(TOP + BOTTOM) * UNIT}`;
  const narrow = () => host.clientWidth < 640;
  const peaks = new Set<number>();
  [...counts.keys()].filter((i) => counts[i] >= 10).sort((a, b) => counts[b] - counts[a])
    .forEach((i) => { if (!peaks.has(i - 1) && !peaks.has(i + 1)) peaks.add(i); });

  host.innerHTML = `<div class="cs">
    <div class="cs-read" aria-live="polite"></div>
    <div class="cs-body">
      <div class="cs-y" aria-hidden="true">${[0, 5, 10, 15, 20].map((v) => `<span style="bottom:${yPct(v)}%">${v}</span>`).join("")}</div>
      <div class="cs-plot" tabindex="0" role="slider" aria-label="Papers per year. Use the arrow keys to move between years, Enter to show that year's papers."
        aria-valuemin="${Y0}" aria-valuemax="${Y1}">
        <svg viewBox="${vb}" preserveAspectRatio="none" aria-hidden="true">
          <path class="cs-trace" d="${trace}" pathLength="1" />
          <path class="cs-hl cs-hl-sel" d="" /><path class="cs-hl cs-hl-act" d="" />
        </svg>
        <div class="cs-col cs-col-act" hidden></div><div class="cs-col cs-col-sel" hidden></div>
        ${counts.map((n, i) => (peaks.has(i) ? `<span class="cs-peak" style="left:${pct(i)}%;bottom:${yPct(n)}%">${n}</span>` : "")).join("")}
        ${bookYear ? `<span class="cs-book" style="left:${pct(ix(bookYear))}%" title="Springer book">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5C4 4.7 4.7 4 5.5 4H11v15H5.5A1.5 1.5 0 0 0 4 20.5zM20 5.5c0-.8-.7-1.5-1.5-1.5H13v15h5.5c.8 0 1.5.7 1.5 1.5z"/></svg>
          <em>${chapters} chapters</em></span>` : ""}
      </div>
    </div>
    <div class="cs-axis" aria-hidden="true"></div>
    <ol class="cs-miles" aria-label="Milestones">${MILES.map(([y, s, l], k) => `<li class="r${k % 2}" style="left:${pct(ix(y))}%"><b>${y}</b> <span class="l">${s}</span><span class="sr-only">: ${esc(l)}</span></li>`).join("")}</ol>
    <p class="cs-cap mono">Each heartbeat is one year; its height is the number of papers. Each big square = 5 papers.${bookYear ? ` The ${bookYear} Springer book (${chapters} chapters) is shown as one book.` : ""}</p>
  </div>`;
  const $ = <T extends Element>(s: string) => host.querySelector(s) as T;
  const plot = $<HTMLElement>(".cs-plot"), read = $<HTMLElement>(".cs-read"), colAct = $<HTMLElement>(".cs-col-act"), col = $<HTMLElement>(".cs-col-sel");
  const hlAct = $<SVGPathElement>(".cs-hl-act"), hlSel = $<SVGPathElement>(".cs-hl-sel");

  const axis = () => { const step = narrow() ? 10 : 5;
    $<HTMLElement>(".cs-axis").innerHTML = Array.from({ length: N }, (_, i) => Y0 + i).filter((y) => y === Y0 || y === Y1 || (y % step === 0 && Y1 - y > (narrow() ? 6 : 2) && y - Y0 > (narrow() ? 6 : 2)))
      .map((y) => `<span style="left:${pct(ix(y))}%">${y}</span>`).join(""); };

  function summary(count = total) {
    return `<p class="cs-year">${Y0}–${Y1}</p><p class="cs-n"><b>${count}</b> papers in indexed journals${bookYear ? `, and his ${bookYear} Springer book` : ""}.
      Busiest year: <b>${Y0 + busiest}</b> (${counts[busiest]}).</p><p class="cs-hint">Drag along the strip to read each year; tap one to list its papers.</p>`;
  }
  function yearText(y: number, selected: boolean) {
    const list = years[ix(y)], mile = MILES.find(([m]) => m === y);
    const topics = Object.entries(list.reduce<Record<string, number>>((a, p) => { if (p.k !== "other") a[p.k] = (a[p.k] ?? 0) + 1; return a; }, {}))
      .sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, n]) => `${esc(LABEL[k] ?? k)} (${n})`).join(", ");
    const top = [...list].sort((a, b) => (b.c ?? 0) - (a.c ?? 0)).slice(0, 2)
      .map((p) => `<li title="${esc(p.t)}">${esc(p.t)}</li>`).join("");
    return `<p class="cs-year">${y}</p>
      <p class="cs-n">${list.length ? `<b>${list.length}</b> ${list.length === 1 ? "paper" : "papers"}` : "No papers indexed"}${y === bookYear ? `, and his Springer book (${chapters} chapters)` : ""}${topics ? ` · ${topics}` : ""}</p>
      ${mile ? `<p class="cs-mile">${esc(mile[2])}</p>` : ""}${top ? `<ul class="cs-top">${top}</ul>` : ""}
      <p class="cs-hint">${selected ? "Listed below. Tap the year again to show all." : "Tap to list this year's papers."}</p>`;
  }

  let act: number | null = null, sel: number | null = null, counting = false;
  const seg = (y: number | null) => (y === null ? "" : `M${ix(y) * 100} 0 ${beatPoints(ix(y), counts[ix(y)])}`);
  function render() {
    const shown = act ?? sel;
    hlAct.setAttribute("d", act !== null && act !== sel ? seg(act) : ""); hlSel.setAttribute("d", seg(sel));
    const place = (el: HTMLElement, y: number | null) => { el.hidden = y === null; if (y !== null) { el.style.left = `${(ix(y) / N) * 100}%`; el.style.width = `${100 / N}%`; } };
    place(colAct, act !== null && act !== sel ? act : null); place(col, sel);
    if (!counting) read.innerHTML = shown === null ? summary() : yearText(shown, shown === sel);
    const v = shown ?? Y0; plot.setAttribute("aria-valuenow", String(v));
    plot.setAttribute("aria-valuetext", shown === null ? "No year chosen" : `${v}: ${plural(counts[ix(v)], "paper")}${v === sel ? ", listed below" : ""}`);
  }
  const setAct = (y: number | null) => { if (y !== act) { act = y; render(); } };
  const toggle = (y: number) => { sel = sel === y ? null : y; onSelect(sel); render(); };
  const yearAt = (e: PointerEvent) => { const r = plot.getBoundingClientRect();
    return Y0 + Math.min(N - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * N))); };

  // Scrub: hovering (mouse) or dragging (finger) anywhere moves the reading; a tap/click without dragging selects.
  let down: { x: number; moved: boolean } | null = null;
  plot.addEventListener("pointerdown", (e) => { down = { x: e.clientX, moved: false }; setAct(yearAt(e)); });
  plot.addEventListener("pointermove", (e) => { if (down && Math.abs(e.clientX - down.x) > 6) down.moved = true;
    if (e.pointerType === "mouse" || down) setAct(yearAt(e)); });
  plot.addEventListener("pointerup", (e) => { if (down && !down.moved) toggle(yearAt(e)); down = null; });
  plot.addEventListener("pointercancel", () => { down = null; });   // the page scrolled vertically instead
  plot.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse" && !down) setAct(null); });
  plot.addEventListener("keydown", (e) => {
    const cur = act ?? sel ?? Y0 + busiest, to = (y: number) => { e.preventDefault(); setAct(Math.min(Y1, Math.max(Y0, y))); };
    if (e.key === "ArrowRight" || e.key === "ArrowUp") to(cur + 1); else if (e.key === "ArrowLeft" || e.key === "ArrowDown") to(cur - 1);
    else if (e.key === "PageUp") to(cur + 5); else if (e.key === "PageDown") to(cur - 5);
    else if (e.key === "Home") to(Y0); else if (e.key === "End") to(Y1);
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(cur); setAct(cur); }
    else if (e.key === "Escape" && sel !== null) { sel = null; onSelect(null); render(); }
  });
  plot.addEventListener("focus", () => { if (act === null) setAct(sel ?? Y0 + busiest); });
  plot.addEventListener("blur", () => setAct(null));

  // ECG-paper squares stay square and line up with the baseline: big square = 5 papers.
  let measuredW = -1;
  const sizeReadout = () => { const w = read.clientWidth; if (!w || w === measuredW) return; measuredW = w;
    const probe = read.cloneNode() as HTMLElement; probe.style.cssText = `position:absolute;visibility:hidden;height:auto;width:${w}px`;
    host.querySelector(".cs")!.append(probe); let max = 0;
    for (const html of [summary(), ...Array.from({ length: N }, (_, i) => yearText(Y0 + i, true)), ...Array.from({ length: N }, (_, i) => yearText(Y0 + i, false))]) {
      probe.innerHTML = html; max = Math.max(max, probe.scrollHeight); }
    probe.remove(); read.style.height = `${max}px`; };
  const fit = () => { sizeReadout(); const h = plot.clientHeight, big = (h * 5) / (TOP + BOTTOM);
    plot.style.setProperty("--big", `${big}px`); plot.style.setProperty("--base", `${(h * BOTTOM) / (TOP + BOTTOM)}px`); axis(); };
  new ResizeObserver(fit).observe(plot); fit(); render();

  // First view: the trace writes itself left to right while the count runs up (Calm mode: shown complete).
  if (!prefersReducedMotion()) {
    host.classList.add("cs-pending");
    const io = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; io.disconnect(); host.classList.replace("cs-pending", "cs-go");
      counting = true; const t0 = performance.now(), D = 2600;
      const tick = (t: number) => { const p = Math.min(1, (t - t0) / D);
        if (act === null && sel === null) read.innerHTML = summary(Math.round(total * p)); else counting = false;
        if (p < 1 && counting) requestAnimationFrame(tick); else { counting = false; render(); } };
      requestAnimationFrame(tick); }, { threshold: 0.35 });
    io.observe(plot);
  }
  return { select(y) { sel = y; render(); } };
}
