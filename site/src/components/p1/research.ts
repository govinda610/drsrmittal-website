import { mountCareerStrip } from "../research/careerStrip";

type Pub = { t: string; y: number; j: string; d: string; c: number; k: string; oa: string; p: string; a: string; au: string };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export async function initResearch() {
  const host = document.getElementById("home-strip"); if (!host) return;
  const pubs: Pub[] = await (await fetch("/data/publications.json")).json();
  let yearFilter = -1;
  // the shared career rhythm strip: scrub to read a year, tap (or Enter) to list its papers below
  mountCareerStrip(host, pubs, (y) => { yearFilter = y ?? -1; render(true); });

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
    status.textContent = `${rows.length} paper${rows.length === 1 ? "" : "s"}` + (yearFilter > 0 ? ` from ${yearFilter} (tap the year again, or press Esc, to clear)` : "") + (topic !== "All" ? ` · ${topic}` : "");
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
