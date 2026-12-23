"""Open every lesson chapter, click every button / move every slider in every figure, answer the quiz;
report page errors, figures that fail to mount, and NaN/undefined in figure text.
Run: <venv python> scripts/qa_figures.py [webkit|chrome] [d|m]"""
import os, sys
from playwright.sync_api import sync_playwright
B = os.environ.get("BASE", "http://localhost:4321")
eng = sys.argv[1] if len(sys.argv) > 1 else "webkit"; vp = sys.argv[2] if len(sys.argv) > 2 else "d"
SET = "(e,v)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,v);e.dispatchEvent(new Event('input',{bubbles:true}))}"
with sync_playwright() as p:
    br = p.webkit.launch() if eng == "webkit" else p.chromium.launch(channel="chrome")
    ctx = br.new_context(**(p.devices["iPhone 15 Pro"] if vp == "m" else dict(viewport={"width": 1440, "height": 900})))
    ctx.add_init_script("localStorage.setItem('calm','0')")
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append("PE " + str(e)[:160]))
    pg.on("console", lambda m: m.type == "error" and "Outdated Optimize" not in m.text and errs.append("CE " + m.text[:160]))
    pg.goto(B + "/lessons/", wait_until="networkidle")
    lessons = pg.evaluate("[...new Set([...document.querySelectorAll('a')].map(a=>new URL(a.href).pathname).filter(h=>/^\\/lessons\\/[^/]+\\/$/.test(h)))]")
    chapters = []
    for l in lessons:
        pg.goto(B + l, wait_until="networkidle")
        chapters += pg.evaluate("[...new Set([...document.querySelectorAll('a')].map(a=>new URL(a.href).pathname).filter(h=>/^\\/lessons\\/[^/]+\\/[^/]+\\/$/.test(h)))]")
    chapters = sorted(set(chapters)); bad = 0; nfig = 0
    for ch in chapters:
        errs.clear(); pg.goto(B + ch, wait_until="networkidle")
        h = pg.evaluate("document.body.scrollHeight")
        for y in range(0, h, 700): pg.evaluate(f"scrollTo(0,{y})"); pg.wait_for_timeout(100)
        pg.wait_for_timeout(1500)
        figs = pg.query_selector_all(".lfig"); nfig += len(figs)
        empty = [f.get_attribute("id") for f in figs if f.evaluate("e=>!e.querySelector('svg,canvas')")]
        for f in figs:
            for b in f.query_selector_all("button"):
                try:
                    if b.is_visible() and b.is_enabled(): b.scroll_into_view_if_needed(timeout=3000); b.click(timeout=3000); pg.wait_for_timeout(50)
                except Exception as e: errs.append("CLICK " + (b.text_content() or "")[:20] + " " + str(e).split("\n")[0][:70])
            for r in f.query_selector_all("input[type=range]"):
                for v in ("min", "max", "mid"):
                    r.evaluate(f"(e)=>{{const v={{min:e.min||0,max:e.max||100,mid:((+e.min||0)+(+e.max||100))/2}}['{v}'];({SET})(e,String(v))}}")
        for q in pg.query_selector_all(".mcq"):
            o = q.query_selector("button")
            if o:
                try: o.click(timeout=2000)
                except Exception: pass
        pg.wait_for_timeout(400)
        nan = pg.evaluate("[...document.querySelectorAll('.lfig')].map(f=>f.innerText).join(' ').match(/NaN|undefined|Infinity|\\[object/g)")
        if errs or empty or nan: bad += 1; print(ch, "empty", empty, "nan", nan, errs[:4])
    print(f"{eng}/{vp}: {len(chapters)} chapters, {nfig} figures, {bad} chapters with problems")
