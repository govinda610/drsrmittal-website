"""Screenshot a page at desktop + mobile across scroll positions; print console errors.
usage: python3 scripts/shots.py /proto/1 p1 [fractions...]  -> design/shots/p1/{d,m}_<n>.jpg"""
import sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

path, tag = sys.argv[1], sys.argv[2]
fracs = [float(f) for f in sys.argv[3:]] or [0, 0.12, 0.25, 0.4, 0.55, 0.7, 0.85, 1.0]
out = Path(__file__).resolve().parents[2] / "design" / "shots" / tag
out.mkdir(parents=True, exist_ok=True)
stamp = time.strftime("%H%M%S")
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
    for kind, vp, mobile in [("d", {"width": 1440, "height": 900}, False), ("m", {"width": 390, "height": 844}, True)]:
        ctx = b.new_context(viewport=vp, device_scale_factor=1 if kind == "d" else 2, is_mobile=mobile, has_touch=mobile)
        pg = ctx.new_page(); errs = []
        pg.on("console", lambda m: errs.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
        pg.on("pageerror", lambda e: errs.append(f"pageerror: {e}"))
        pg.goto("http://localhost:4321" + path, wait_until="networkidle"); pg.wait_for_timeout(3500)
        H = pg.evaluate("document.documentElement.scrollHeight - innerHeight")
        for i, f in enumerate(fracs):
            pg.evaluate(f"window.scrollTo(0, {int(H * f)})"); pg.wait_for_timeout(1600)
            pg.screenshot(path=str(out / f"{kind}_{i}_{stamp}.jpg"), type="jpeg", quality=72)
        print(kind, "scrollHeight", H, "errors:", errs[:8])
        ctx.close()
    b.close()
print("saved to", out, "stamp", stamp)
