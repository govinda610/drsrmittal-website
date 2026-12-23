"""Load every main page and lesson overview in WebKit + Chrome, phone + desktop; report page errors,
console errors, failed requests and sideways scrolling. Run: <venv python> scripts/qa_sweep.py"""
import glob, os, json
from playwright.sync_api import sync_playwright
B = os.environ.get("BASE", "http://localhost:4321")   # BASE=https://drsrmittal.pages.dev to test the live site
pages = ["/", "/lessons/", "/heart/", "/research/", "/about/", "/books/", "/visits/", "/visits/status/"]
here = os.path.dirname(os.path.abspath(__file__))
pages += ["/lessons/" + os.path.basename(f)[:-3] + "/" for f in glob.glob(os.path.join(here, "../src/content/lessons/*.md"))]
bad = 0
with sync_playwright() as p:
    for eng in ["webkit", "chrome"]:
        br = p.webkit.launch() if eng == "webkit" else p.chromium.launch(channel="chrome")
        for vp in ["m", "d"]:
            ctx = br.new_context(**(p.devices["iPhone 15 Pro"] if vp == "m" else dict(viewport={"width": 1440, "height": 900})))
            ctx.add_init_script("localStorage.setItem('calm','0')")
            for u in pages:
                pg = ctx.new_page(); errs = []
                pg.on("pageerror", lambda e: errs.append("PE " + str(e)[:160]))
                pg.on("console", lambda m: m.type == "error" and "Outdated Optimize" not in m.text and errs.append("CE " + m.text[:160]))
                pg.on("response", lambda r: r.status >= 400 and errs.append(f"{r.status} " + r.url[-80:]))
                pg.goto(B + u, wait_until="networkidle", timeout=60000); pg.wait_for_timeout(1200)
                pg.evaluate("scrollTo(0, document.body.scrollHeight / 2)"); pg.wait_for_timeout(600)
                over = pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
                if errs or over > 1:
                    bad += 1; print(f"{eng}/{vp}{u}", "overflow", over, errs[:4])
                pg.close()
            ctx.close()
        br.close()
print(f"{len(pages) * 4} page loads, {bad} with problems")
