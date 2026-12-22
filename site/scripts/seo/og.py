#!/usr/bin/env python3
"""Generate 1200x630 Open Graph cards (ECG-paper style) into public/img/og/.
Usage (from site/):  python3 scripts/seo/og.py            # default card + one per lesson
Needs: python with playwright (e.g. ~/miniforge3/bin/python; uses the installed Chrome: channel="chrome"). No network.
Card text comes from the lesson frontmatter; add more cards to EXTRA below.
"""
import html, pathlib, re, sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "public/img/og"
OUT.mkdir(parents=True, exist_ok=True)

EXTRA = {  # slug: (title, kicker)
    "default": ("Cardiology Lessons by Dr. S.R. Mittal", "Free ECG teaching"),
}

# One PQRST beat as a polyline (x,y) in a 200x100 box; repeated across the card.
BEAT = "0,60 20,60 28,52 36,60 60,60 66,66 72,10 80,86 88,60 120,60 140,44 160,60 200,60"

def card(title, kicker):
    return f"""<html><body style="margin:0;width:1200px;height:630px;position:relative;overflow:hidden;
background-color:#fff5f2;
background-image:linear-gradient(#f4b8b0 1px,transparent 1px),linear-gradient(90deg,#f4b8b0 1px,transparent 1px),
linear-gradient(#fadcd6 1px,transparent 1px),linear-gradient(90deg,#fadcd6 1px,transparent 1px);
background-size:150px 150px,150px 150px,30px 30px,30px 30px;font-family:Georgia,'Times New Roman',serif;color:#2a1210">
<svg viewBox="0 0 800 100" preserveAspectRatio="none" style="position:absolute;left:0;bottom:70px;width:1200px;height:150px">
<polyline fill="none" stroke="#8b1a14" stroke-width="2.2" points="{' '.join(f'{x+i*200},{y}' for i in range(4) for x,y in (tuple(map(int,p.split(','))) for p in BEAT.split()))}"/></svg>
<div style="position:absolute;left:70px;top:70px;right:70px">
<div style="font:600 26px Helvetica,Arial,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#8b1a14">{html.escape(kicker)}</div>
<div style="margin-top:26px;font-size:{'74px' if len(title) < 48 else '58px'};line-height:1.08;font-weight:700">{html.escape(title)}</div></div>
<div style="position:absolute;left:70px;bottom:28px;font:500 28px Helvetica,Arial,sans-serif;color:#5a2a26">Dr. S.R. Mittal &middot; Cardiologist, teacher of electrocardiography</div>
</body></html>"""

cards = dict(EXTRA)
for md in sorted((ROOT / "src/content/lessons").glob("*.md")):
    m = re.search(r'^title:\s*"(.*)"', md.read_text(), re.M)
    if m:
        cards[md.stem] = (m.group(1), "Free lesson")

with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    pg = b.new_page(viewport={"width": 1200, "height": 630})
    for slug, (title, kicker) in cards.items():
        pg.set_content(card(title, kicker))
        pg.screenshot(path=str(OUT / f"{slug}.png"))
        print("wrote", OUT / f"{slug}.png")
    b.close()
