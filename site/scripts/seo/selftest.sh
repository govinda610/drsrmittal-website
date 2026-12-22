#!/usr/bin/env bash
# Builds fixture pages (which use SeoHead + every builder) in a throwaway copy of the site, then audits dist/.
# Usage: bash scripts/seo/selftest.sh   (run from site/)
set -euo pipefail
SRC="$(cd "$(dirname "$0")/../.." && pwd)"
TMP="$(mktemp -d /tmp/seotest.XXXX)"
rsync -a --exclude node_modules --exclude dist --exclude .astro "$SRC/" "$TMP/"
ln -s "$SRC/node_modules" "$TMP/node_modules"
rm -rf "$TMP/src/pages"; mkdir -p "$TMP/src/pages"
cp -R "$SRC/scripts/seo/fixtures/pages/." "$TMP/src/pages/"
cd "$TMP" && npm run build >/tmp/seotest-build.log 2>&1 || { tail -30 /tmp/seotest-build.log; exit 1; }
node "$SRC/scripts/seo/audit.mjs" "$TMP/dist" "$@"
echo "temp copy: $TMP"
