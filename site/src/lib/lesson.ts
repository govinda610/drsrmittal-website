// Lesson engine: one markdown file per lesson -> overview + chapter pages ("## N. Title" starts a chapter).
// Runs at build time only (node fs).
import fs from "node:fs";
import path from "node:path";
import { Marked } from "marked";

const DIR = path.resolve("src/content/lessons");

export type Figure = { id: string; n: number; kind: string; title: string; caption: string; interaction: string; data: string };
export type Chapter = { n: number; slug: string; title: string; html: string; sections: { id: string; title: string }[];
  minutes: number; kind: "text" | "quiz" | "refs"; figures: Figure[] };
export type Lesson = { slug: string; meta: Record<string, string>; introHtml: string; outcomes: string[];
  chapters: Chapter[]; minutes: number; figures: Figure[]; refs: string[]; mcqCount: number };

export const slugify = (s: string) => s.toLowerCase().replace(/<[^>]+>/g, "").replace(/&[a-z]+;/g, "")
  .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const words = (s: string) => s.replace(/```[\s\S]*?```/g, "").split(/\s+/).length;

function frontmatter(src: string) {
  const m = src.match(/^---\n([\s\S]*?)\n---\n/); const meta: Record<string, string> = {};
  if (m) for (const line of m[1].split("\n")) { const kv = line.match(/^(\w+):\s*"?(.*?)"?\s*$/); if (kv) meta[kv[1]] = kv[2]; }
  return { meta, body: m ? src.slice(m[0].length) : src };
}

function parseFigure(block: string, n: number): Figure {
  const g = (k: string) => (block.match(new RegExp(`^${k}:\\s*"([\\s\\S]*?)"\\s*$`, "m")) || [, ""])[1]!.replace(/\\"/g, '"');
  return { id: g("id"), n, kind: g("kind"), title: g("title"), caption: g("caption"), interaction: g("interaction"), data: g("data") };
}

function figureHtml(f: Figure) {
  return `\n\n<figure class="lfig" id="${f.id}" data-fig="${f.id}" data-kind="${f.kind}">
<div class="lfig-stage" data-mount><p class="lfig-wait">Figure ${f.n} · ${esc(f.title)}</p></div>
<figcaption><span class="lfig-n">Fig. ${f.n}</span> <b>${esc(f.title)}.</b> ${esc(f.caption)}</figcaption>
<details class="lfig-how"><summary>What you can do with this figure</summary><p>${esc(f.interaction)}</p><p class="lfig-data">${esc(f.data)}</p></details>
</figure>\n\n`;
}

const EV = /<strong>(RCT|Meta-analys[ie]s|Observational|Experimental|Expert opinion)([^<]*)<\/strong>/g;
const evClass = (w: string) => ({ RCT: "rct", Observational: "obs", Experimental: "exp", "Expert opinion": "eo" } as Record<string, string>)[w] ?? "ma";

/** Turn "(1, 4)" into links to the reference list, only outside tags and only when every number is a real reference. */
function citeLinks(html: string, nRefs: number, refsHref: string) {
  return html.split(/(<[^>]+>)/).map((part) => part.startsWith("<") ? part :
    part.replace(/\((\d{1,3}(?:,\s?\d{1,3})*)\)/g, (all, list: string) => {
      const ns = list.split(/,\s?/).map(Number); if (!ns.every((x) => x >= 1 && x <= nRefs)) return all;
      return `<span class="cite">(${ns.map((x) => `<a href="${refsHref}#ref-${x}" data-ref="${x}">${x}</a>`).join(", ")})</span>`;
    })).join("");
}

function makeMarked() {
  const md = new Marked({ gfm: true });
  md.use({ renderer: {
    heading({ tokens, depth }) { const text = this.parser.parseInline(tokens); return `<h${depth} id="${slugify(text)}">${text}</h${depth}>\n`; },
  } });
  return md;
}
const wrapTables = (h: string) => h.replace(/<table>/g, '<div class="tbl"><table>').replace(/<\/table>/g, "</table></div>");

/** A text chapter: "### Try it" and "### Predict" sub-sections become interactive cards. */
function renderText(md: Marked, body: string) {
  const parts = body.split(/^### /m), sections: { id: string; title: string }[] = [];
  let html = md.parse(parts[0]) as string;
  for (const p of parts.slice(1)) {
    const nl = p.indexOf("\n"), title = p.slice(0, nl).trim(), rest = p.slice(nl + 1);
    if (/^Try it/i.test(title)) {
      html += `<aside class="try-card"><p class="card-k">Try it</p>${md.parse(rest)}</aside>`;
    } else if (/^Predict/i.test(title)) {
      const [q, reveal = ""] = rest.split(/<details>\s*<summary>[^<]*<\/summary>/);
      html += `<section class="predict-card" data-predict><p class="card-k">Predict, then reveal</p>${md.parse(q)}
<label class="pc-note"><span>Your answer, before you look (optional)</span><textarea rows="2"></textarea></label>
<details class="pc-reveal"><summary>Reveal the answer</summary>${md.parse(reveal.replace(/<\/details>\s*$/, ""))}
<div class="pc-self" role="group" aria-label="How did you do?"><span>Did you get it?</span><button data-self="yes">Yes</button><button data-self="partly">Partly</button><button data-self="no">Not yet</button></div></details></section>`;
    } else {
      const id = slugify(title); sections.push({ id, title: title.replace(/^\d+(\.\d+)*\s*/, "") });
      html += `<h3 id="${id}">${md.parseInline(title)}</h3>` + md.parse(rest);
    }
  }
  return { html, sections };
}

/** MCQs: "**Q.n-** stem / (a)..(d) / <details> **Ans: (x).** explanation </details>" -> scored quiz. */
function renderQuiz(md: Marked, body: string) {
  const re = /\*\*Q\.(\d+)-\*\*\s*([\s\S]*?)\n\n((?:\([a-e]\)[^\n]*\n?)+)\s*<details>\s*<summary>[^<]*<\/summary>([\s\S]*?)<\/details>/g;
  let html = "", n = 0, m: RegExpExecArray | null;
  while ((m = re.exec(body))) {
    n++; const opts = m[3].trim().split("\n").map((l) => l.match(/^\(([a-e])\)\s*(.*)$/)!).filter(Boolean);
    const exp = m[4].trim(), ans = (exp.match(/Ans:\s*\(([a-e])\)/) || [, ""])[1];
    html += `<div class="mcq" data-ans="${ans}" id="q-${m[1]}"><p class="mcq-stem"><span class="mcq-n">Q.${m[1]}</span> ${md.parseInline(m[2].trim())}</p>
<div class="mcq-opts">${opts.map((o) => `<button data-o="${o[1]}"><span class="mcq-l">${o[1]}</span><span>${md.parseInline(o[2])}</span></button>`).join("")}</div>
<div class="mcq-exp" hidden>${md.parse(exp)}</div></div>`;
  }
  return { html: `<div class="quiz" data-quiz data-total="${n}">${html}<p class="quiz-score" aria-live="polite">Answer each question. Your score appears here.</p></div>`, count: n };
}

const cache = new Map<string, Lesson>();
export function listLessons() { return fs.readdirSync(DIR).filter((f) => f.endsWith(".md")).map((f) => loadLesson(f.replace(/\.md$/, "")))
  .sort((a, b) => (+a.meta.lessonNo || 99) - (+b.meta.lessonNo || 99)); }

export function loadLesson(slug: string): Lesson {
  if (!import.meta.env?.DEV && cache.has(slug)) return cache.get(slug)!; // in dev, always re-read so markdown edits show up
  const { meta, body } = frontmatter(fs.readFileSync(path.join(DIR, slug + ".md"), "utf8"));
  const md = makeMarked(), figures: Figure[] = [];
  // figures, numbered in reading order
  const withFigs = body.replace(/```figure\n([\s\S]*?)```/g, (_, b: string) => { const f = parseFigure(b, figures.length + 1); figures.push(f); return `@@FIG:${f.id}@@`; });
  const blocks = withFigs.split(/^## (?=\d+\. )/m);
  const intro = blocks[0];
  const outcomes = [...intro.matchAll(/^\([a-z]\)\s*(.+)$/gm)].map((m) => m[1]);
  const refBlock = blocks.find((b) => /^\d+\. References/.test(b)) ?? "";
  const refs = [...refBlock.slice(refBlock.indexOf("\n")).matchAll(/^(\d+)\.\s+(.+)$/gm)].map((m) => m[2]);
  const refsSlug = (() => { const b = refBlock.match(/^(\d+)\. (.+)/); return b ? `${b[1]}-${slugify(b[2])}` : "references"; })();
  const figOf = (s: string) => s.replace(/@@FIG:([\w-]+)@@/g, (_, id) => figureHtml(figures.find((f) => f.id === id)!));
  let mcqCount = 0;
  const chapters: Chapter[] = blocks.slice(1).map((b) => {
    const head = b.match(/^(\d+)\. (.+)\n/)!, n = +head[1], title = head[2].trim(), rest = b.slice(head[0].length);
    const slug = `${n}-${slugify(title)}`, figs = figures.filter((f) => rest.includes(`@@FIG:${f.id}@@`));
    let kind: Chapter["kind"] = "text", html: string, sections: Chapter["sections"] = [];
    if (/^MCQ/i.test(title)) { const q = renderQuiz(md, rest); html = q.html; mcqCount = q.count; kind = "quiz"; }
    else if (/^References/i.test(title)) {
      kind = "refs"; let i = 0;
      html = (md.parse(rest) as string).replace(/<li>/g, () => `<li id="ref-${++i}">`);
    } else { const t = renderText(md, figOf(rest)); html = t.html; sections = t.sections; }
    if (kind !== "refs") html = citeLinks(html, refs.length, `../${refsSlug}/`);
    html = wrapTables(html).replace(EV, (_, w, more) => `<strong class="ev ev-${evClass(w)}">${w}${more}</strong>`);
    return { n, slug, title, html, sections, kind, figures: figs, minutes: Math.max(2, Math.round(words(rest) / 200)) };
  });
  const introHtml = citeLinks(md.parse(intro.replace(/^### What the reader[\s\S]*$/m, "")) as string, refs.length, `${refsSlug}/`);
  const lesson: Lesson = { slug, meta, introHtml, outcomes, chapters, figures, refs, mcqCount,
    minutes: chapters.reduce((a, c) => a + c.minutes, 0) };
  cache.set(slug, lesson); return lesson;
}
