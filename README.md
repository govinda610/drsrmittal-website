# Dr. S.R. Mittal: his life, his research and his Cardiology Lessons

The website of **Dr. S.R. (Sitaram) Mittal**, a cardiologist who has taught doctors to read the
electrocardiogram for five decades: former Principal of JLN Medical College, Ajmer, recipient of the
Dr. B.C. Roy National Award, and now consulting at Saket Hospital, Jaipur.

It is a tribute site first (his life, fifty years of papers, his books and honours) and a free teaching
platform second: interactive lessons drawn from his books, with figures you can work and a 3D heart you can
cut, block and watch recover.

<p align="center">
  <img src="docs/media/preview.gif" alt="Cutting the 3D heart across and blocking the right coronary artery" width="880">
</p>

<p align="center"><b><a href="docs/media/tour.mp4">▶ Watch the full 4-minute tour (MP4)</a></b></p>

## What is on the site

| Section | What a visitor can do |
|---|---|
| **Home** | A live ECG from a real recording writes his name; switch it to an inferior infarction and change leads. A twelve-lead grid opens every part of the site. His life as a sideways-scrolling tracing, from his MBBS in 1969 to today. |
| **Cardiology Lessons** | Four lessons (right ventricular infarction; heart-rate response, ST elevation and the U wave during exercise), 36 short chapters, 39 interactive figures, predict-then-reveal questions, scored MCQs and linked references. |
| **Heart Playground** | A living 3D heart: turn it, slice it from base to apex, block the right coronary artery and run the clock, open it again. Every part of a real anatomy model, pulled apart. One heartbeat in slow motion. Record an ECG by tapping an electrode. |
| **Research** | Every paper we could trace (276 of the 470+ in his CV), searchable, filterable by theme, type and year. |
| **About, Books** | His career and honours, each checked against a source; his Springer book and the exercise-ECG book in preparation. |
| **Visits** | Where he is, and a simple way for patients to ask for a time when he is in Ajmer, with a desk for the family to confirm. |

## Screenshots

| | |
|---|---|
| ![Home: a real ECG writes his name](docs/screenshots/home.jpg) | ![His work, in twelve leads](docs/screenshots/twelve-leads.jpg) |
| **Home.** A real recording, annotated wave by wave. | **His work, in twelve leads.** Each lead opens one part of the site. |
| ![His life, from 1969](docs/screenshots/life.jpg) | ![The heart lab, 72 hours after the block](docs/screenshots/heart-lab.jpg) |
| **His life**, annotated like a tracing. | **The heart lab**, 72 hours after a right coronary occlusion. |
| ![A lesson figure](docs/screenshots/lesson-figure.jpg) | ![Every part of the heart, pulled apart](docs/screenshots/playground.jpg) |
| **A lesson figure**: why the pressure falls in RV infarction. | **Heart Playground**: every part, pulled apart. |
| ![Research](docs/screenshots/research.jpg) | ![On a phone](docs/screenshots/mobile.jpg) |
| **Research**: fifty years in print. | **On a phone**: large type, large targets. |

## Tech stack

| Layer | Used |
|---|---|
| Site | [Astro 7](https://astro.build) (static pages) with [React 19](https://react.dev) islands for the interactive parts |
| 3D | [three.js](https://threejs.org), [React Three Fiber](https://r3f.docs.pmnd.rs), [drei](https://github.com/pmndrs/drei) |
| Motion | [GSAP](https://gsap.com) with ScrollTrigger, [Lenis](https://lenis.darkroom.engineering) smooth scrolling; a Calm mode turns all motion off |
| ECG | Real recordings from [PTB-XL](https://physionet.org/content/ptb-xl/) drawn on canvas at 25 mm/s and 10 mm/mV |
| Lessons | Markdown, parsed with [marked](https://marked.js.org) into chapters, figures, quizzes and references |
| Visits backend | Cloudflare Pages Functions + D1 (SQLite); runs locally on Node's built-in SQLite |
| SEO | Sitemap, structured data (JSON-LD), `llms.txt` |
| Testing | Playwright (Chrome and WebKit, desktop and iPhone) |
| Video | [Remotion](https://www.remotion.dev) composes a Playwright recording into the tour video |

## Project layout

```
site/                      the website (Astro)
  src/pages/               routes: home, lessons, heart, research, about, books, visits
  src/content/lessons/     the four lessons, one Markdown file each
  src/components/          home sections (p1/), lesson figures (lesson/figs/), Heart Playground (heart/), visits UI
  src/server/visits/       the visits API (see its README for deployment and secrets)
  public/                  ECG recordings, 3D models, photos, fonts, publication data
  scripts/                 local visits API, QA checks, SEO tools, video recording
video/                     the Remotion project that renders the tour video
docs/                      screenshots, preview GIF and the tour video for this README
```

## Run it locally

Needs Node 22.23 or newer (Astro 7).

```bash
cd site
npm install
npm run dev                  # http://localhost:4321
node scripts/dev-api.mjs     # visits API on :8788 (the dev server proxies /api to it); local desk passcode: dev-passcode
npm run build                # static site in site/dist
```

## Checks

With the dev server running, using Python Playwright:

| Script | What it checks |
|---|---|
| `scripts/qa_sweep.py` | Every main page in Chrome and WebKit, phone and desktop: page errors, failed requests, sideways scrolling |
| `scripts/qa_figures.py` | Every lesson chapter: clicks every button and moves every slider in every figure, answers the quiz |
| `scripts/visits-e2e.py` | The visits flow end to end: ask for a time, look it up, confirm and postpone from the desk |
| `npm run seo:audit` | Titles, descriptions, canonical links and structured data in the built site |

## Making the tour video

```bash
cd site && RAW=1 python scripts/make_video.py   # records the scripted tour, logs every click and caption, calibrates timing
cd ../video && npm install && npm run render     # Remotion: title card, zooms, cursor, captions -> video/out/tour.mp4
```

## Status

- The lessons are drafts for Dr. Mittal's review: they teach physiology and do not give doses.
- The site is not deployed yet. It is built for Cloudflare Pages; the visits backend needs a D1 database and a
  `DESK_PASSCODE` secret (see `site/src/server/visits/README.md`).

## Credits and licences

| Asset | Source | Licence |
|---|---|---|
| ECG recordings | Wagner P. et al., *PTB-XL, a large publicly available electrocardiography dataset*, PhysioNet | CC BY 4.0 |
| Living heart model | "Human Heart 3D Model" by Mesh-Magnet, Sketchfab (texture recompressed) | CC BY 4.0 |
| Heart parts model | BodyParts3D / Anatomography 4.0, DBCLS Japan (Mitsuhashi N. et al., *Nucleic Acids Res.* 2009) | CC BY-SA 2.1 Japan |
| Fonts | Brygada 1918, Source Serif 4, Martian Mono | SIL Open Font License |
| Publication list | Public bibliographic indexes (OpenAlex, Crossref, PubMed, Semantic Scholar), linked to each paper's DOI | metadata only |

Details for each model are in the `CREDITS.txt` next to it in `site/public/models/`.

The lessons, photographs and text are © Dr. S.R. Mittal. No open-source licence has been chosen for this
repository; all rights are reserved.
