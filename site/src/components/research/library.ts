import { mountCareerStrip, type Strip } from "./careerStrip";
// Research library: search + facets + sort, 25 at a time. All rows are in the HTML (readable without JS, crawlable).
const list = document.getElementById("papers")!, rows = [...list.querySelectorAll<HTMLLIElement>(".pp")];
const q = document.getElementById("rq") as HTMLInputElement, sort = document.getElementById("rsort") as HTMLSelectElement;
const more = document.getElementById("rmore") as HTMLButtonElement, n = document.getElementById("rn")!, clear = document.getElementById("rclear")!;
const facetBtns = [...document.querySelectorAll<HTMLButtonElement>(".facets button[data-f]")];
const PAGE = 25; let limit = PAGE, year: string | null = null;
const active = () => { const f: Record<string, string[]> = {}; facetBtns.filter((b) => b.getAttribute("aria-pressed") === "true").forEach((b) => (f[b.dataset.f!] ??= []).push(b.dataset.v!)); return f; };

function apply(resetPage = true) {
  if (resetPage) limit = PAGE;
  const words = q.value.toLowerCase().split(/\s+/).filter(Boolean), f = active();
  const keyed = [...rows].sort((a, b) => sort.value === "old" ? +a.dataset.year! - +b.dataset.year! : sort.value === "cited" ? +b.dataset.cites! - +a.dataset.cites! : +b.dataset.year! - +a.dataset.year!);
  keyed.forEach((r) => list.append(r));
  let shown = 0, match = 0;
  for (const r of keyed) {
    const ok = words.every((w) => r.dataset.text!.includes(w)) && (!year || r.dataset.year === year) &&
      Object.entries(f).every(([k, vs]) => vs.includes(r.dataset[k] || ""));
    if (ok) match++;
    r.hidden = !ok || ++shown > limit;
    if (!ok) shown--;
  }
  n.innerHTML = `<b>${match}</b> publication${match === 1 ? "" : "s"}${year ? ` from ${year}` : ""}`;
  more.hidden = match <= limit; more.textContent = `Show ${Math.min(PAGE, match - limit)} more (${match - limit} left)`;
  clear.hidden = !(words.length || year || Object.keys(f).length);
  strip?.select(year ? +year : null);
}
q.addEventListener("input", () => apply());
sort.addEventListener("change", () => apply());
more.addEventListener("click", () => { limit += PAGE; apply(false); });
facetBtns.forEach((b) => b.addEventListener("click", () => { b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true")); apply(); }));
clear.addEventListener("click", () => { q.value = ""; year = null; facetBtns.forEach((b) => b.setAttribute("aria-pressed", "false")); apply(); });
const go = () => document.getElementById("library")!.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
// The career strip picks a year (tap it again, or Esc, to clear); the list below follows.
let strip: Strip | null = null;
const stripHost = document.getElementById("career-strip");
if (stripHost) fetch("/data/publications.json").then((r) => r.json()).then((pubs) => {
  strip = mountCareerStrip(stripHost, pubs, (y) => { year = y === null ? null : String(y); apply(); });
  strip.select(year ? +year : null);
});
document.querySelectorAll<HTMLButtonElement>("button[data-theme]").forEach((b) => b.addEventListener("click", () => {
  facetBtns.forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.f === "theme" && x.dataset.v === b.dataset.theme))); year = null; apply(); go(); }));
apply();
