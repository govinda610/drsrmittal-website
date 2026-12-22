"""Record a guided video tour of the site (dev server on :4321) and save an MP4.
Run: <venv python> scripts/make_video.py   -> design/video/tour_<time>.mp4"""
import os, subprocess, sys, time, glob
from playwright.sync_api import sync_playwright
B = "http://localhost:4321"; W, H = 1440, 900
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
OUT = os.path.join(ROOT, "design/video"); os.makedirs(OUT, exist_ok=True)
SET = "(e,v)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,v);e.dispatchEvent(new Event('input',{bubbles:true}))}"
# Injected on every page: hide dev-only UI, add a caption pill and a visible cursor.
INIT = """
localStorage.setItem('calm','0');
addEventListener('DOMContentLoaded', () => {
  const st = document.createElement('style');
  st.textContent = 'astro-dev-toolbar,.rv-btn,.rv-bar{display:none!important}' +
    '#__cap{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);background:rgba(21,22,26,.93);color:#fffdfb;' +
    'font:600 21px/1.3 "Source Serif 4",Georgia,serif;padding:12px 24px;border-radius:999px;z-index:99999;transition:opacity .5s;' +
    'opacity:0;pointer-events:none;max-width:88vw;text-align:center;box-shadow:0 8px 30px rgba(0,0,0,.25)}' +
    '#__cur{position:fixed;left:0;top:0;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:rgba(209,18,43,.35);' +
    'border:2px solid #d1122b;z-index:100000;pointer-events:none;transition:transform .12s}#__cur.down{transform:scale(.7)}';
  document.head.append(st);
  const cap = document.createElement('div'); cap.id = '__cap'; document.body.append(cap);
  const cur = document.createElement('div'); cur.id = '__cur'; document.body.append(cur);
  addEventListener('mousemove', (e) => { cur.style.left = e.clientX + 'px'; cur.style.top = e.clientY + 'px'; }, true);
  addEventListener('mousedown', () => cur.classList.add('down'), true); addEventListener('mouseup', () => cur.classList.remove('down'), true);
  window.__cap = (t) => { cap.textContent = t || ''; cap.style.opacity = t ? 1 : 0; };
});
"""

pos = [W / 2, H / 2]
RAW = os.environ.get("RAW") == "1"     # RAW=1: no cursor/captions drawn in the page; log them for Remotion instead
EV = {"moves": [], "clicks": [], "caps": [], "navs": []}; T0 = [0.0]
now = lambda: round(time.time() - T0[0], 3)
def cap(pg, text, hold=0):
    EV["caps"].append([now(), text])
    pg.evaluate("t => window.__cap && window.__cap(t)", text)
    if hold: pg.wait_for_timeout(hold)

def wheel(pg, total, step=60, delay=28):
    """Scroll like a person with a mouse wheel (the page's smooth scroll animates it)."""
    n = max(1, abs(int(total / step)))
    for _ in range(n): pg.mouse.wheel(0, step if total > 0 else -step); pg.wait_for_timeout(delay)
    pg.wait_for_timeout(700)

def glide(pg, x, y, steps=25):
    EV["moves"].append([now(), pos[0], pos[1]])
    pg.mouse.move(x, y, steps=steps); pos[0], pos[1] = x, y
    EV["moves"].append([now(), x, y])

def to(pg, loc, click=True, pause=500):
    loc.scroll_into_view_if_needed(); pg.wait_for_timeout(250)
    bb = loc.bounding_box()
    if not bb: return
    glide(pg, bb["x"] + bb["width"] / 2, bb["y"] + bb["height"] / 2)
    if click: EV["clicks"].append([now(), pos[0], pos[1]]); pg.mouse.down(); pg.wait_for_timeout(90); pg.mouse.up()
    pg.wait_for_timeout(pause)

def drag(pg, loc, dx, dy=0):
    bb = loc.bounding_box(); x, y = bb["x"] + bb["width"] / 2, bb["y"] + bb["height"] / 2
    glide(pg, x, y); pg.mouse.down(); EV["moves"].append([now(), x, y])
    pg.mouse.move(x + dx, y + dy, steps=40); pg.mouse.up(); pos[0], pos[1] = x + dx, y + dy; EV["moves"].append([now(), x + dx, y + dy])
    pg.wait_for_timeout(400)

def go(pg, path, wait=1800):
    EV["navs"].append([now(), path]); pg.goto(B + path, wait_until="networkidle"); EV["navs"][-1].append(now())
    if path == "/": pos[0], pos[1] = W / 2, 30   # keep the cursor off the hero trace (it shows a tooltip)
    glide(pg, pos[0], pos[1], 1); pg.wait_for_timeout(wait)

def slide(pg, loc, values, gap=450):
    for v in values: loc.evaluate(SET, str(v)); pg.wait_for_timeout(gap)

def wheel_to(pg, sel, offset=0, step=60, delay=28):
    d = pg.evaluate("([s,o]) => document.querySelector(s).getBoundingClientRect().top - o", [sel, offset])
    wheel(pg, d, step, delay)

def home(pg):  # the main block has already opened the home page
    glide(pg, W / 2, 30, 1); pg.wait_for_timeout(4500)  # cursor parked in the header, off the trace
    cap(pg, "His website opens with a real heartbeat that writes his name", 3500)
    cap(pg, "A real recording. Switch it to an inferior heart attack, then lead III")
    to(pg, pg.locator("button.imi"), pause=1600); to(pg, pg.locator('.trace-ctl button[data-lead="III"]'), pause=3200)
    cap(pg, ""); wheel_to(pg, "#index", 0, 70, 30)
    cap(pg, "His work, in twelve leads: each lead opens one part of it", 800)
    for i in (0, 1, 2, 3): to(pg, pg.locator(".g12 .cell").nth(i), click=False, pause=650)
    cap(pg, ""); wheel_to(pg, "#life", 0, 70, 30)
    cap(pg, "His life, annotated like a tracing: from his MBBS in 1969 to today", 3500)
    # the timeline scrolls sideways as you scroll down; go slowly so every year and photo can be read
    d = pg.evaluate("document.getElementById('research').getBoundingClientRect().top - 120")
    wheel(pg, d, 30, 75)
    cap(pg, "Fifty years in print: more than 470 papers, one heartbeat per year", 1200)
    chips = pg.locator("#research .chip")
    if chips.count() > 2: to(pg, chips.nth(2), pause=1800)
    cap(pg, ""); wheel_to(pg, "#closing", 60, 70, 30)
    cap(pg, "His books, his honours, and where he consults today", 3500)
    cap(pg, ""); wheel_to(pg, "#lessons", 0, 70, 30)
    cap(pg, "Then his lessons, free for every doctor and student", 1500)
    wheel(pg, 1300, 40, 70)

def heart_lab(pg):
    cap(pg, ""); wheel_to(pg, "#heart-lab", 70, 70, 30); pg.wait_for_timeout(2500)
    wheel_to(pg, "#heart-lab .hl", 84, 40, 30); pg.wait_for_timeout(1500)
    hl = pg.locator("#heart-lab .hl")
    cap(pg, "Now hold the real heart: turn it with a finger or the mouse")
    drag(pg, hl, 260, 0); drag(pg, hl, -200, 0); pg.wait_for_timeout(600)
    cap(pg, "Cut it across, and slide the cut from the base to the apex")
    to(pg, pg.locator("#heart-lab .hl-seg button", has_text="Slice"), pause=2200)
    sl = pg.locator('#heart-lab input[aria-label="Move the short-axis slice"]')
    if sl.count(): slide(pg, sl, [0.1, 0.25, 0.4, 0.55, 0.4, 0.2], 500)
    pg.wait_for_timeout(900)
    to(pg, pg.locator("#heart-lab .hl-seg button", has_text="Slice"), pause=1500)
    wheel_to(pg, "#heart-lab .hl", 84, 40, 30)
    cap(pg, "Block the right coronary artery, and watch the clock: what fails, and in what order")
    to(pg, pg.locator("#heart-lab .hl-main"), pause=1500)
    tm = pg.locator('#heart-lab input[aria-label="Time"]')
    if tm.count(): slide(pg, tm, [i / 20 for i in range(1, 21)], 380)
    pg.wait_for_timeout(1500)
    cap(pg, "Open the artery again: a brief reflex, then the heart recovers over days")
    to(pg, pg.locator("#heart-lab .hl-main"), pause=1200)
    if tm.count(): slide(pg, tm, [i / 16 for i in range(1, 17)], 380)
    pg.wait_for_timeout(1500)
    cap(pg, "A question, the way he asks it on the ward")
    q = pg.locator("#predict")
    to(pg, q.locator("button").first, pause=1100); to(pg, q.locator('button[data-a="yes"]'), pause=3500)
    cap(pg, ""); wheel(pg, 700, 50, 40)
    cap(pg, "Four lessons so far, each from his own books and papers", 2500)

def fig_view(pg, fid, wait=2200):
    f = pg.locator(f"[id^='{fid}']").first
    pg.evaluate("s => { const e = document.querySelector(s); scrollTo({ top: e.getBoundingClientRect().top + scrollY - 80 }); }", f"[id^='{fid}']")
    pg.wait_for_timeout(wait); return f

def lessons(pg):
    go(pg, "/lessons/", 2200)
    cap(pg, "Cardiology Lessons by Dr. S.R. Mittal: search them, or start with any one")
    to(pg, pg.locator("#q"), pause=300); pg.keyboard.type("V4R", delay=160); pg.wait_for_timeout(1800)
    pg.locator("#q").fill(""); pg.wait_for_timeout(600)
    go(pg, "/lessons/right-ventricular-infarction/3-the-electrocardiogram/", 1500)
    cap(pg, "Every lesson is short chapters with figures you can work", 2200)
    f = fig_view(pg, "fig-04")
    cap(pg, "Move the electrode across the chest: only V4R looks straight at the right ventricle")
    for n in ("V4", "V6", "V3R", "V4R"): to(pg, f.locator(f"button:text-is('{n}')"), pause=1300)
    go(pg, "/lessons/right-ventricular-infarction/4-why-the-pressure-falls/", 1200)
    f = fig_view(pg, "fig-09")
    cap(pg, "Why the blood pressure falls: the two ventricles share one wall and one sac")
    for r in f.locator("input[type=range]").all()[:2]:
        lo, hi = float(r.get_attribute("min") or 0), float(r.get_attribute("max") or 1)
        slide(pg, r, [lo + (hi - lo) * k / 8 for k in range(9)], 300)
    pg.wait_for_timeout(1200)
    go(pg, "/lessons/exercise-heart-rate-response/1-what-makes-the-heart-rate-rise/", 1200)
    f = pg.locator(".lfig").first; f.scroll_into_view_if_needed(); pg.wait_for_timeout(1500)
    cap(pg, "His exercise ECG work: walk the Bruce protocol and watch a real heartbeat respond")
    bts = f.locator("button").all()
    for b in bts[:4]:
        if b.is_visible(): to(pg, b, pause=1300)
    for r in f.locator("input[type=range]").all()[:1]:
        lo, hi = float(r.get_attribute("min") or 0), float(r.get_attribute("max") or 1)
        slide(pg, r, [lo + (hi - lo) * k / 10 for k in range(11)], 330)
    pg.wait_for_timeout(1500)

def playground(pg):
    go(pg, "/heart/", 2500)
    cap(pg, "The Heart Playground: four ways to explore one heart"); wheel_to(pg, ".pg-tabs", 84, 50, 30); pg.wait_for_timeout(2500)
    to(pg, pg.locator(".pg-tabs button").nth(1), pause=3500)
    cap(pg, "Every part, from a real anatomy model: pull it apart")
    ex = pg.locator(".pg-stage input[type=range]")
    if ex.count(): slide(pg, ex.first, [k / 10 for k in range(11)], 280)
    drag(pg, pg.locator(".pg-stage .hl").first, 220, 0); pg.wait_for_timeout(800)
    to(pg, pg.locator(".pg-tabs button").nth(2), pause=1500)
    cap(pg, "One heartbeat, slowly: valves, pressures and heart sounds, in step with the ECG")
    b = pg.locator(".pg-stage button", has_text="Slow")
    if b.count(): to(pg, b.first, pause=500)
    p = pg.locator(".pg-stage button", has_text="Play")
    if p.count(): to(pg, p.first, pause=500)
    pg.wait_for_timeout(6000)
    to(pg, pg.locator(".pg-tabs button").nth(3), pause=1500)
    cap(pg, "Record an ECG: tap an electrode and see what that lead sees")
    for l in ("V1", "V4", "II"): to(pg, pg.locator(f'[aria-label="Lead {l}"]'), pause=1300)
    to(pg, pg.locator(".pg-stage button", has_text="Inferior infarction").first, pause=1000)
    cap(pg, "In an inferior heart attack, II, III and aVF face the injury")
    for l in ("III", "aVF"): to(pg, pg.locator(f'[aria-label="Lead {l}"]'), pause=1700)

def pages(pg):
    go(pg, "/research/", 1800)
    cap(pg, "His research: every paper we could trace, searchable")
    to(pg, pg.locator("#rq"), pause=300); pg.keyboard.type("exercise", delay=120); pg.wait_for_timeout(1500)
    wheel(pg, 900, 50, 45)
    go(pg, "/about/", 1800)
    cap(pg, "About him: his career, and honours checked against their sources"); wheel(pg, 1700, 40, 60)
    go(pg, "/visits/", 1800)
    cap(pg, "Visits: where he is, and a simple way for patients to ask for a time (sample dates shown)", 2500)
    nd = pg.locator(".nextdays button")
    if nd.count(): to(pg, nd.first, pause=3000)
    go(pg, "/", 5500)
    cap(pg, "Dr. S.R. Mittal · Cardiology Lessons, free to read", 4500)

with sync_playwright() as p:
    br = p.chromium.launch(channel="chrome")
    tmp = f"/tmp/tourvid_{int(time.time())}"
    ctx = br.new_context(viewport={"width": W, "height": H}, record_video_dir=tmp, record_video_size={"width": W, "height": H})
    ctx.add_init_script(INIT + ("addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='#__cap,#__cur{display:none!important}';document.head.append(s)});" if RAW else ""))
    pg = ctx.new_page(); errs = []
    t0 = time.time(); T0[0] = t0   # the video starts when the page is created, so the clock starts here too
    pg.on("pageerror", lambda e: errs.append(str(e)[:150]))
    pg.goto(B + "/", wait_until="networkidle"); lead = time.time() - t0
    for part in (home, heart_lab, lessons, playground, pages): part(pg)
    ctx.close(); br.close()
    src = glob.glob(tmp + "/*.webm")[0]; out = os.path.join(OUT, f"tour_{int(time.time())}.mp4")
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-ss", f"{max(0, lead - 0.2):.2f}", "-i", src, "-c:v", "libx264",
                    "-preset", "slow", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", out], check=True)
    if RAW:   # hand the clean recording and its event log to the Remotion project in ../video
        import json, shutil
        off = max(0, lead - 0.2)
        dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", out],
                                   capture_output=True, text=True).stdout)
        shift = lambda rows: [[round(r[0] - off, 3)] + r[1:] for r in rows if r[0] - off >= 0]
        tl = {"width": W, "height": H, "duration": dur, **{k: shift(v) for k, v in EV.items()}}
        rec = os.path.join(ROOT, "video/public/rec"); os.makedirs(rec, exist_ok=True)
        shutil.copy(out, os.path.join(rec, "tour.mp4"))
        json.dump(tl, open(os.path.join(ROOT, "video/src/timeline.json"), "w"), indent=0)
        subprocess.run([sys.executable, os.path.join(os.path.dirname(__file__), "calibrate_video.py")], check=True)  # line the log up with the video
        print("errors:", errs); print("raw recording + timeline written to video/"); raise SystemExit
    share = out.replace(".mp4", "_whatsapp.mp4")   # smaller copy for sharing on a phone
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", out, "-vf", "scale=1280:-2", "-c:v", "libx264", "-preset", "slow",
                    "-crf", "27", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", share], check=True)
    print("errors:", errs); print(out); print(share)
