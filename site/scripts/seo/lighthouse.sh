#!/usr/bin/env bash
# Lighthouse SEO + accessibility scores for given URLs. Pinned version (checked: no install scripts, no compromise reports as of 2026-12-13).
# Usage: bash scripts/seo/lighthouse.sh http://localhost:4321/ http://localhost:4321/lessons/right-ventricular-infarction/
# To test a built dist offline:  npx astro preview &   (serves dist on :4321) then run this.
set -euo pipefail
LH="lighthouse@${LH_VERSION:-13.7.0}"
export CHROME_PATH="${CHROME_PATH:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
OUT="$(cd "$(dirname "$0")" && pwd)/lighthouse-out"; mkdir -p "$OUT"
for url in "$@"; do
  name="$(echo "$url" | sed -E 's#https?://##; s#[^A-Za-z0-9]+#_#g')"
  npx --yes "$LH" "$url" --only-categories=seo,accessibility,best-practices --chrome-flags="--headless=new --no-sandbox" \
    --output=json --output-path="$OUT/$name.json" --quiet
  node -e "const r=require('$OUT/$name.json');const c=r.categories;console.log('$url', Object.entries(c).map(([k,v])=>k+':'+Math.round(v.score*100)).join('  '));
  for(const a of Object.values(r.audits)) if(a.score!==null&&a.score<1&&a.scoreDisplayMode==='binary') console.log('  FAIL', a.id, '-', a.title)"
done
