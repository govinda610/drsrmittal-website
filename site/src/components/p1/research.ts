import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { prefersReducedMotion } from "../../lib/ecg";
gsap.registerPlugin(ScrollTrigger);

type Pub = { t: string; y: number; j: string; d: string; c: number; k: string; oa: string; p: string; a: string; au: string };
const Y0 = 1969, Y1 = 2025;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export async function initResearch() {
  const canvas = document.getElementById("pub-rhythm") as HTMLCanvasElement | null; if (!canvas) return;
  const pubs: Pub[] = await (await fetch("/data/publications.json")).json();
  const per = new Map<number, Pub[]>(); for (const p of pubs) per.set(p.y, [...(per.get(p.y) ?? []), p]);
  const max = Math.max(...[...per.values()].map((a) => a.length));
  const ctx = canvas.getContext("2d")!, tip = document.getElementById("pub-tip")!;
  let w = 0, h = 0, drawn = prefersReducedMotion() ? 1 : 0, hoverY = -1, yearFilter = -1;
  const colW = () => w / (Y1 - Y0 + 1), xOf = (y: number) => (y - Y0) * colW();
  const fit = () => { const r = canvas.getBoundingClientRect(), d = Math.min(2, devicePixelRatio); w = r.width; h = r.height;
    canvas.width = w * d; canvas.height = h * d; ctx.setTransform(d, 0, 0, d, 0, 0); draw(); };
  // one PQRST complex per year; R height = that year's count
  const beat = (u: number, n: number) => { // u in 0..1 across the year column -> mV-like value
    const g = (c: number, s: number, a: number) => a * Math.exp(-((u - c) ** 2) / (2 * s * s));
    const r = n ? 0.14 + 0.86 * Math.sqrt(n / max) : 0;
    return n ? g(0.3, 0.035, 0.08) - g(0.46, 0.012, 0.06) + g(0.5, 0.014, r) - g(0.54, 0.012, 0.1) + g(0.74, 0.06, 0.12) : 0;
  };
  function draw() {
    ctx.clearRect(0, 0, w, h); const base = h * 0.8, amp = h * 0.72, cw = colW(), upto = w * drawn;
    ctx.font = `500 ${w < 760 ? 9 : 11}px "Martian Mono", monospace`; ctx.fillStyle = "#4a4745"; ctx.textAlign = "center";
    for (let y = 1970; y <= Y1; y += w < 760 ? 10 : 5) ctx.fillText(String(y), xOf(y) + cw / 2, h - 8);
    const seg = (from: number, to: number, color: string, lw: number) => {
      ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineJoin = "round"; ctx.beginPath();
      for (let x = from; x <= Math.min(to, upto); x += 0.75) { const yr = Y0 + Math.floor(x / cw), u = (x % cw) / cw;
        const yy = base - beat(u, per.get(yr)?.length ?? 0) * amp; x === from ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy); }
      ctx.stroke(); };
    seg(0, w, "#15161a", w < 760 ? 1.8 : 2.4);
    for (const y of [hoverY, yearFilter]) if (y >= Y0) seg(xOf(y), xOf(y) + cw, "#d1122b", 3.2);
    if (drawn < 1) { const x = upto, yr = Y0 + Math.floor(x / cw), yy = base - beat((x % cw) / cw, per.get(yr)?.length ?? 0) * amp;
      ctx.fillStyle = "#d1122b"; ctx.beginPath(); ctx.arc(x, yy, 5, 0, 7); ctx.fill(); }
  }
  fit(); addEventListener("resize", fit);
  if (!prefersReducedMotion()) gsap.to({ v: 0 }, { v: 1, duration: 3.2, ease: "none", onUpdate() { drawn = this.targets()[0].v; draw(); },
    scrollTrigger: { trigger: canvas, start: "top 80%", once: true } });
  canvas.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect(), y = Y0 + Math.floor((e.clientX - r.left) / colW()); if (y === hoverY) return;
    hoverY = y; draw(); const list = per.get(y) ?? [];
    tip.hidden = false; tip.innerHTML = `<b>${y}</b>${list.length} paper${list.length === 1 ? "" : "s"} indexed${list.length ? "<br>" + list.slice(0, 3).map((p) => "· " + esc(p.t.slice(0, 70))).join("<br>") : ""}`;
    const tx = Math.min(r.width - 300, Math.max(0, xOf(y) - 40)); tip.style.left = `${tx}px`; tip.style.top = "8px";
  });
  canvas.addEventListener("pointerleave", () => { hoverY = -1; tip.hidden = true; draw(); });
  canvas.addEventListener("click", () => { yearFilter = yearFilter === hoverY ? -1 : hoverY; draw(); render(true); });

  // ---- list: topic chips, search, year filter ----
  const listEl = document.getElementById("papers")!, more = document.getElementById("pub-more") as HTMLButtonElement;
  const status = document.getElementById("res-status")!, q = document.getElementById("pub-q") as HTMLInputElement;
  const chips = [...document.querySelectorAll<HTMLButtonElement>(".research .chip")];
  let topic = "All", shown = 12;
  chips.forEach((c) => { const t = c.dataset.topic!; c.querySelector(".cnt")!.textContent = String(t === "All" ? pubs.length : pubs.filter((p) => p.k === t).length);
    c.addEventListener("click", () => { topic = t; chips.forEach((x) => x.setAttribute("aria-pressed", String(x === c))); render(true); }); });
  q.addEventListener("input", () => render(true));
  more.addEventListener("click", () => { shown += 24; render(false); });
  function render(reset: boolean) {
    if (reset) shown = 12;
    const s = q.value.trim().toLowerCase();
    const rows = pubs.filter((p) => (topic === "All" || p.k === topic) && (yearFilter < 0 || p.y === yearFilter)
      && (!s || p.t.toLowerCase().includes(s) || p.j.toLowerCase().includes(s)));
    status.textContent = `${rows.length} paper${rows.length === 1 ? "" : "s"}` + (yearFilter > 0 ? ` from ${yearFilter} (click the year again to clear)` : "") + (topic !== "All" ? ` · ${topic}` : "");
    listEl.innerHTML = rows.slice(0, shown).map((p) => {
      const href = p.d ? `https://doi.org/${encodeURI(p.d)}` : p.oa || (p.p ? `https://pubmed.ncbi.nlm.nih.gov/${p.p}/` : "");
      const title = href ? `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(p.t)}</a>` : esc(p.t);
      const links = [p.p && `<a href="https://pubmed.ncbi.nlm.nih.gov/${esc(p.p)}/" target="_blank" rel="noopener">PubMed</a>`,
        p.oa && `<a href="${esc(p.oa)}" target="_blank" rel="noopener">Free full text</a>`].filter(Boolean).join("");
      const abs = p.a ? `<details class="pa"><summary>Abstract</summary><p>${esc(p.a)}</p></details>` : "";
      return `<li class="paper${p.k === "RV infarction" ? " rv" : ""}"><span class="py">${p.y}</span><span class="pt">${title}</span>`
        + `<span class="pj">${p.au ? esc(p.au.length > 120 ? p.au.slice(0, 117) + "…" : p.au) + ". " : ""}<i>${esc(/Springer eBooks/.test(p.j) ? "Insights into Electrocardiograms with MCQs (Springer)" : p.j)}</i></span>`
        + `<span class="pk">${esc(p.k === "other" ? "" : p.k)}${p.c ? ` · cited ${p.c}` : ""}</span>`
        + (abs || links ? `<span class="pl">${abs}${links}</span>` : "") + `</li>`;
    }).join("");
    more.hidden = rows.length <= shown;
  }
  render(true);
}
