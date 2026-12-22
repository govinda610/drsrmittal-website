# SeoHead integration (copy-paste per page type)

Put `<SeoHead />` once inside `<head>` of the layout (props passed through from each page). Everything is imported from `src/lib/seo`. The layout still owns `<meta charset>`, viewport, fonts, favicon, and must render exactly one `<h1>` per page, a `<main>` landmark, `<html lang="en">`, and meaningful `alt` text.

```astro
---
import SeoHead from '../components/seo/SeoHead.astro';
import * as S from '../lib/seo';
---
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />
  <SeoHead title="..." description="..." canonicalPath="/..." jsonLd={[...]} />
</head>
```
Props: `title` (page part only; site name is appended if it fits in 60 chars; `rawTitle` for the home page), `description` (auto-trimmed to 160), `canonicalPath`, `type` (website | article | profile | book), `image` (defaults to `/img/og/default.png`; lessons: `/img/og/<slug>.png`), `jsonLd[]`, `noindex`, `scholarMeta`, `markdownPath`, `modifiedTime`, `translations`. In dev, length problems print as an HTML comment.

## Home `/`
```astro
<SeoHead rawTitle title={S.SITE_NAME} description="Free ECG and cardiology lessons by Dr. S.R. Mittal, cardiologist and teacher of electrocardiography: interactive lessons, MCQs, research library and books." canonicalPath="/" jsonLd={[S.person(), S.website()]} />
```

## About `/about/` (entity anchor; type profile)
```astro
<SeoHead title="About Dr. S.R. Mittal, cardiologist and ECG teacher" description="Career, credentials and awards of Dr. S.R. Mittal: DM Cardiology PGIMER 1979, former Principal of JLN Medical College Ajmer, author of Insights into Electrocardiograms." canonicalPath="/about/" type="profile" jsonLd={[S.person(), S.breadcrumbs([{name:'Home',path:'/'},{name:'About',path:'/about/'}])]} />
```
Fill `SAME_AS` in `src/lib/seo/constants.ts` as profiles are created; links appear in JSON-LD automatically. Show the same facts as visible text (credentials, awards with dates).

## Lesson library `/lessons/`
```astro
<SeoHead title="Free ECG and cardiology lessons" description="..." canonicalPath="/lessons/" jsonLd={[S.collection('Lessons','/lessons/','Free interactive lessons',lessons.map(l=>({name:l.title,path:`/lessons/${l.slug}/`}))), S.breadcrumbs([...])]} />
```

## Lesson overview `/lessons/<slug>/`
```astro
---
import fs from 'node:fs';
const md = fs.readFileSync(`src/content/lessons/${slug}.md`, 'utf8');   // or the collection entry's body
const fm = S.frontmatter(md);                                           // or entry.data
const base = `/lessons/${slug}/`;
const chapters = S.chapters(md).map(c => ({ name: c.name, path: `${base}${c.slug}/` }));
const ld = [
  S.lesson({ slug, title: fm.title, summary: fm.summary, lastReviewed: fm.lastReviewed, readingMinutes: Number(fm.readingMinutes), image: `/img/og/${slug}.png`, topic: S.TOPICS[slug], chapters, references: S.references(md) }),
  S.quiz(base, `${fm.title}: self-test`, S.mcqs(md)),          // only where the MCQs are on the page
  S.breadcrumbs([{name:'Home',path:'/'},{name:'Lessons',path:'/lessons/'},{name:fm.title,path:base}]),
];
---
<SeoHead title={`${fm.title}: ECG, V4R and haemodynamics`} description={fm.seoDescription ?? fm.summary} canonicalPath={base} type="article" image={`/img/og/${slug}.png`} markdownPath={`/lessons/${slug}.md`} modifiedTime={fm.lastReviewed} jsonLd={ld} />
```
Add new lessons to `TOPICS` in `src/lib/seo/topics.ts` (condition name, teaches, level). Only add medical codes you have verified. **Add a `seoDescription` frontmatter field (<=155 chars, answer-first); the long `summary` truncates badly.** Show visibly: author byline linking `/about/`, "Last reviewed <date>", references, and a safety statement.

## Chapter `/lessons/<slug>/<chapter>/`
Use `S.lesson(...)` with `pagePath = base + chapter + '/'`, title `"<chapter name> | <lesson title>"`, a chapter-specific description (first sentence of the chapter), breadcrumbs Home > Lessons > Lesson > Chapter, and `canonicalPath` = the chapter URL (never the overview). Chapter slugs: `S.chapters(md)[i].slug` (e.g. `3-the-electrocardiogram`).

## Research library `/research/` and paper `/research/<id>/`
```astro
// list: S.collection('Research library','/research/','...', pubs.map(p=>({name:p.title,path:`/research/${p.id}/`})))
// ids:  const pubs = S.withIds(sortedPublications)   // sort by year desc then title, same order everywhere
// paper page:
const ld = [S.scholarlyArticle(p), S.breadcrumbs([...])];
const scholar = S.scholarMeta({ title: p.title, authors: p.authors_full.split(';').map(a=>a.trim()), date: p.year, journal: p.journal, volume: p.volume, pages: p.pages, doi: p.doi, pmid: p.pmid, abstractPath: `/research/${p.id}/` });
<SeoHead title={p.title} description={abstract-or-"Paper by Dr. S.R. Mittal in <journal>, <year>."} canonicalPath={`/research/${p.id}/`} type="article" scholarMeta={scholar} jsonLd={ld} />
```
Never change an id once published (it is the URL). Scholar needs the abstract or full text visible on the page.

## Books `/books/`
`jsonLd={[S.book(), S.breadcrumbs([...])]}`, type "book". Link to the Springer page (`S.BOOK.url`), do not sell the book from this site.

## Visits `/visits/`
```astro
jsonLd={[S.clinic({ name: 'Saket Hospital', locality: 'Jaipur', streetAddress: /* only if verified */, telephone: /* only if verified */ })]}
```
Appointment form pages and thank-you pages: `noindex`.

## Images (diagrams, ECG tracings)
Visible `<figure><img alt="..."><figcaption>` plus optional `S.imageObject({ path, caption, creditText: 'Dr. S.R. Mittal', license: S.LICENSE_URL })` inside the page's `jsonLd` array. Alt text states what the figure shows and the take-away, not "image of".

## Checks before every deploy
`npm run build && node scripts/seo/audit.mjs` (must report 0 errors). See `scripts/seo/README.md`.
