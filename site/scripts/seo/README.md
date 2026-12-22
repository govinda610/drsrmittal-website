# scripts/seo

All scripts run from `site/` with Node 22.18+ (type stripping; no extra dependencies).

| Script | What it does |
|---|---|
| `generate.mjs` | Writes `public/robots.txt`, `llms.txt`, `llms-full.txt`, `lessons/<slug>.md` (markdown twin of each lesson). Runs automatically before `npm run build` (`prebuild`). `SITE_URL=... ` overrides the origin; `AI_TRAINING=disallow` blocks GPTBot/ClaudeBot/Google-Extended/CCBot. |
| `audit.mjs [dist]` | Audits a built site: unique title/description/canonical, one h1, JSON-LD parses + required properties, img alt, internal links, og:image, sitemap/robots/llms. Exit 1 on errors. Writes `last-audit.json`. `--include-proto` also audits /proto and /review. |
| `selftest.sh` | Copies the site to /tmp, swaps in `fixtures/pages` (they exercise SeoHead and every builder), builds, audits. Use to check the SEO library without touching real pages. |
| `lighthouse.sh URL...` | Lighthouse SEO, accessibility and best-practices (pinned `lighthouse@13.7.0`, no install scripts). Needs Chrome. Serve a built `dist` with `npx astro preview` or run against the dev server. |
| `geo-eval.mjs` | Sends `geo-prompts.json` (25 prompts) to LLMs via `pi -p` (no tools; default models `zai/glm-5.3-flash`, `minimax/MiniMax-M3.1-Flash`; never the paid Gemini API) and to the local web-search MCP; records whether the person, site or book appears. Output: `research/tech/geo_baseline_2026-12-13.json`. Re-run after launch with `--label post-launch --out research/tech/geo_<date>.json` and compare `summary` and the entity answers p01-p06. |
| `og.py` | 1200x630 ECG-paper Open Graph cards into `public/img/og/` (default + one per lesson). Needs Python with Playwright and Chrome (`~/miniforge3/bin/python scripts/seo/og.py`). |

## Typical flow
```
npm run build            # runs generate.mjs first
node scripts/seo/audit.mjs
bash scripts/seo/selftest.sh
```

## Per-lesson markdown twins
`generate.mjs` turns `src/content/lessons/<slug>.md` into `public/lessons/<slug>.md`: frontmatter replaced by a header (title, author, last reviewed, canonical URL, licence, summary), `figure` fences replaced by caption blockquotes, `<details>` flattened. `SeoHead` advertises it with `<link rel="alternate" type="text/markdown">` when `markdownPath` is set. Chapter pages can get twins the same way later (split on `## N.`).

## IndexNow (after each deploy, once a key exists)
```
KEY=<32-hex>; echo $KEY > public/$KEY.txt   # commit, deploy
curl -X POST https://api.indexnow.org/indexnow -H 'content-type: application/json' \
  -d '{"host":"drsrmittal.com","key":"'$KEY'","urlList":["https://drsrmittal.com/","https://drsrmittal.com/lessons/right-ventricular-infarction/"]}'
```

## Not done / needs people
Real ORCID, Scholar, Wikidata, hospital URLs in `src/lib/seo/constants.ts` (`SAME_AS`); the domain; a real address/phone for `/visits/`; confirming the CC BY 4.0 licence choice (`LICENSE_URL`).
