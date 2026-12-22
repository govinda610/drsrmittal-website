"""End-to-end check of the Visits feature (WebKit + Chrome, iPhone 15 Pro + 1440px desktop).
Needs the dev site on :4321 and `node scripts/dev-api.mjs --seed --fresh` on :8788 (restart the API after server changes).
Run: ~/datascience-setup/web-search-mcp/.venv/bin/python scripts/visits-e2e.py
It cancels every stay in the dev database first and clears rate limits (dev data only)."""
import datetime as dt, json, os, re, sqlite3, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

BASE = "http://localhost:4321"
ROOT = Path(__file__).resolve().parents[1]
SHOTS = ROOT.parent / "design/shots/visits"
LOG, DB = ROOT / ".data/notifier.log", ROOT / ".data/visits.db"
STAMP = time.strftime("%Y%m%d-%H%M%S")
CODE_RE = re.compile(r"^[A-HJKMNP-Z2-9]{3}-[A-HJKMNP-Z2-9]{3}$")
errors, warnings = [], []
TODAY = dt.date.today()

def nice(d): return f"{d:%a} {d.day} {d:%b}"
def iso(d): return d.isoformat()

def clear_limits():
    con = sqlite3.connect(DB, timeout=10); con.execute("DELETE FROM rate_limits"); con.commit(); con.close()

def shot(page, tag, name, full=True):
    SHOTS.mkdir(parents=True, exist_ok=True)
    path = str(SHOTS / f"{STAMP}-{tag}-{name}.png")
    if full and tag.startswith("chromium"):  # full_page would drop Chrome's mobile emulation: use CDP
        cdp = page.context.new_cdp_session(page)
        m = cdp.send("Page.getLayoutMetrics")["cssContentSize"]
        r = cdp.send("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": True, "clip": {"x": 0, "y": 0, "width": m["width"], "height": m["height"], "scale": 1}})
        import base64; Path(path).write_bytes(base64.b64decode(r["data"]))
    else:
        page.screenshot(path=path, full_page=full)

def watch(page, tag):
    page.on("console", lambda m: m.type == "error" and "status of 404" not in m.text and errors.append(f"{tag} console: {m.text}"))
    page.on("pageerror", lambda e: errors.append(f"{tag} pageerror: {e}"))
    page.on("requestfailed", lambda r: not re.search("cancel|abort", r.failure or "", re.I) and errors.append(f"{tag} reqfailed: {r.url} {r.failure}"))
    page.on("response", lambda r: r.status >= 400 and r.status != 409 and "favicon" not in r.url and not (r.status == 404 and r.url.endswith("/api/visits/status")) and errors.append(f"{tag} HTTP {r.status}: {r.url}"))
    page.on("dialog", lambda d: d.accept())

def log_lines():
    return [json.loads(l) for l in LOG.read_text().splitlines()] if LOG.exists() else []
def msgs(name, kind): return [m for m in log_lines() if m.get("name") == name and m["kind"] == kind]

def desk_login(desk):
    desk.goto(f"{BASE}/visits/desk/")
    desk.get_by_label("Passcode").or_(desk.get_by_text("Today is")).first.wait_for()
    if desk.get_by_label("Passcode").count():
        desk.get_by_label("Passcode").fill("dev-passcode"); desk.get_by_role("button", name="Open my desk").click()
    expect(desk.get_by_text("Today is")).to_be_visible()

def cancel_all_stays(desk):
    st = desk.request.get(f"{BASE}/api/visits/desk/state").json()
    for s in st["stays"]: desk.request.post(f"{BASE}/api/visits/desk/stay/{s['id']}/cancel", data={"note": "e2e cleanup"})

def find_day(page, pattern, role="button"):
    expect(page.locator(".cal")).to_be_visible()
    day = page.get_by_role(role, name=re.compile(pattern + ", Dr"))
    for _ in range(8):
        if day.count(): break
        page.get_by_label("Next month").click()
    return day

def book(panel, page, name, phone, email, reason="Breathless on stairs"):
    panel.get_by_label("Your name").fill(name)
    panel.get_by_label("Age", exact=True).fill("72")
    panel.get_by_label("Phone or WhatsApp number").fill(phone)
    if email: panel.get_by_label("Email (optional)").fill(email)
    panel.get_by_label("Reason, in one line").fill(reason)
    panel.get_by_role("radio", name="Morning").click()

def confirm_at(desk, name, time_label="4:00 pm"):
    desk.reload(); expect(desk.get_by_text("Today is")).to_be_visible()
    card = desk.locator("article", has_text=name); expect(card).to_be_visible()
    card.get_by_role("button", name="Confirm at a time").click()
    card.get_by_role("button", name=time_label).click()
    card.get_by_role("button", name=re.compile("Confirm " + time_label)).click()
    expect(desk.get_by_text(f"Confirmed: {name}")).to_be_visible()

def check_touch_and_overflow(page, tag, where):
    bad = page.evaluate("""() => [...document.querySelectorAll('.visits button, .visits .btn, .visits input:not(.hp), .visits textarea, .visits [role=radio]')]
      .filter(e => e.offsetParent && !e.closest('.hp')).map(e => [e.getBoundingClientRect().height, (e.innerText || e.getAttribute('aria-label') || e.name || e.type || '').slice(0, 30)])
      .filter(([h]) => h < 47.5)""")
    if bad: errors.append(f"{tag} {where}: targets under 48px: {bad[:5]}")
    small = page.evaluate("""() => [...document.querySelectorAll('.visits p, .visits label span, .visits li, .visits h1, .visits h2, .visits h3, .visits input, .visits button, .visits a')]
      .filter(e => e.offsetParent && e.childElementCount === 0 && e.textContent.trim() && !e.closest('.cal-grid, .cal-key, .pill, .kicker, .mono, small'))
      .map(e => [parseFloat(getComputedStyle(e).fontSize), e.textContent.trim().slice(0, 25)]).filter(([s]) => s < 18)""")
    if small: errors.append(f"{tag} {where}: text under 18px: {small[:5]}")
    page.evaluate("window.scrollTo(300, 0)")
    if page.evaluate("window.scrollX") > 0: errors.append(f"{tag} {where}: horizontal overflow")
    page.evaluate("window.scrollTo(0, 0)")

def check_columns(page, tag, desktop):
    left, right = page.locator(".v-left").bounding_box(), page.locator(".v-right").bounding_box()
    if desktop:
        assert right["x"] > left["x"] + left["width"] - 5, f"{tag}: not two columns"
        assert left["width"] > 400 and right["width"] > 400, f"{tag}: columns too narrow {left['width']} {right['width']}"
    else:
        assert abs(right["x"] - left["x"]) < 5 and right["y"] > left["y"], f"{tag}: phone layout should be one column"

def flow(browser, opts, tag, run, desktop):
    clear_limits()
    ctx = browser.new_context(**opts)
    page, desk = ctx.new_page(), ctx.new_page(); watch(page, tag); watch(desk, tag + "-desk")
    arrive = TODAY + dt.timedelta(days=13); leave = arrive + dt.timedelta(days=4)
    d1, d2 = arrive, arrive + dt.timedelta(days=1)
    tag_s = STAMP[-6:]
    A, B = f"Asha {run} {tag_s}", f"Bimal {run} {tag_s}"
    mailA = f"asha{run}.{tag_s}@example.com"
    # 1. Desk: add a stay, check default caps, change a cap, shorten and extend
    desk_login(desk); cancel_all_stays(desk); desk.reload(); expect(desk.get_by_text("Today is")).to_be_visible()
    desk.get_by_label("First day in Ajmer").fill(iso(arrive)); desk.get_by_label("Last day in Ajmer").fill(iso(leave))
    desk.get_by_role("button", name="Add this stay").click(); expect(desk.get_by_text("Stay added")).to_be_visible()
    row = lambda d: desk.locator(".dayrow", has_text=nice(d))
    for i, want in enumerate(["6", "6", "5", "5", "4"]):
        expect(row(arrive + dt.timedelta(days=i)).locator("output")).to_have_text(want)
    for want in ["5", "4", "3", "2", "1"]:
        row(d2).get_by_role("button", name=re.compile("Fewer places")).click(); expect(row(d2).locator("output")).to_have_text(want)
    shot(desk, tag, "1-desk-stay")
    desk.get_by_role("button", name="Stay 1 day shorter").click(); expect(desk.get_by_text(f"Stay now ends on {nice(leave - dt.timedelta(days=1))}")).to_be_visible()
    desk.get_by_role("button", name="Stay 1 day longer").click(); expect(desk.get_by_text(f"Stay now ends on {nice(leave)}")).to_be_visible()
    expect(row(leave).locator("output")).to_have_text("4")
    # 2. Public page: layout, places left, book the day that has one place
    page.goto(f"{BASE}/visits/"); expect(page.locator(".status-line")).to_contain_text("Next in Ajmer")
    check_columns(page, tag, desktop); shot(page, tag, "2-visits-top")
    check_touch_and_overflow(page, tag, "/visits/")
    find_day(page, "^" + nice(d1)) .click(); expect(page.locator(".ask-time")).to_contain_text("6 places left")
    find_day(page, "^" + nice(d2)) .click(); panel = page.locator(".ask-time"); expect(panel).to_contain_text("1 place left")
    book(panel, page, A, f"98290 1{run:04d}", mailA); shot(page, tag, "3-form", full=False)
    check_touch_and_overflow(page, tag, "form open")
    panel.get_by_role("button", name="Send my request").click()
    code = panel.locator(".bigcode").inner_text(); assert CODE_RE.match(code), f"bad code {code}"
    raw = code.replace("-", "")
    href = panel.get_by_role("link", name="Share to WhatsApp").get_attribute("href")
    assert href.startswith("https://wa.me/?text=") and f"%2Fvisits%2Fstatus%2F%3Fcode%3D{raw}" in href, href
    panel.get_by_role("button", name="Copy").click(); expect(panel.get_by_role("button", name=re.compile("Copied"))).to_be_visible()
    assert raw in page.evaluate("localStorage.getItem('visits.mine')")
    shot(page, tag, "4-code")
    expect(page.get_by_role("img", name=re.compile("^" + nice(d2) + ", Dr.*full"))).to_be_visible()   # day is now full
    assert page.get_by_role("button", name=re.compile("^" + nice(d2) + ", Dr")).count() == 0, "full day should not be bookable"
    pub = page.request.get(f"{BASE}/api/visits/public").json()
    vid = next(v["id"] for v in pub["visits"] if v["date"] == iso(d2)); assert next(v["left"] for v in pub["visits"] if v["id"] == vid) == 0
    r = page.request.post(f"{BASE}/api/visits/request", data={"name": "X", "phone": "9829099999", "age": 50, "reason": "x", "visitId": vid})
    assert r.status == 409 and "full" in r.json()["error"], r.text()
    return ctx, page, desk, dict(A=A, B=B, mailA=mailA, d1=d1, d2=d2, arrive=arrive, leave=leave, raw=raw, code=code, row=row)

def flow2(browser, opts, tag, run, desktop, ctx, page, desk, S):
    A, B, d1, d2, raw = S["A"], S["B"], S["d1"], S["d2"], S["raw"]
    # 3. Remembered on this device: no typing on /visits/ or /visits/status/
    page.goto(f"{BASE}/visits/"); expect(page.locator(".mine")).to_contain_text(S["code"]); expect(page.locator(".mine")).to_contain_text("Requested")
    shot(page, tag, "5-visits-with-your-request")
    page.goto(f"{BASE}/visits/status/"); expect(page.get_by_text("Requested. Waiting")).to_be_visible(); shot(page, tag, "6-status-remembered")
    other = browser.new_context(**opts); op = other.new_page(); watch(op, tag + "-link")   # a phone that never saw the code
    op.goto(f"{BASE}/visits/status/?code={raw}"); expect(op.get_by_text("Requested. Waiting")).to_be_visible()
    op.goto(f"{BASE}/visits/"); expect(op.locator(".mine")).to_contain_text(S["code"])
    op.goto(f"{BASE}/visits/status/"); op.get_by_label("Your reference code").fill("ZZZ-ZZZ")
    op.get_by_role("button", name="Check my request").click(); expect(op.get_by_text("could not find that code")).to_be_visible(); other.close()
    # 4. Desk confirms A; status updates; reminder (idempotent) with email
    confirm_at(desk, A)
    page.reload(); expect(page.get_by_text(re.compile("Confirmed: .* at 4:00 pm"))).to_be_visible(); shot(page, tag, "7-status-confirmed")
    rem = desk.request.post(f"{BASE}/api/visits/desk/remind", data={"days": 14}).json(); assert rem["patients"] == 1, rem
    assert desk.request.post(f"{BASE}/api/visits/desk/remind", data={"days": 14}).json()["patients"] == 0
    # 5. B books day 1 (no email), desk suggests another time, B accepts
    page.goto(f"{BASE}/visits/"); find_day(page, "^" + nice(d1)) .click(); panel = page.locator(".ask-time")
    book(panel, page, B, f"98290 2{run:04d}", ""); panel.get_by_role("button", name="Send my request").click(); expect(panel.locator(".bigcode")).to_be_visible()
    desk.reload(); card = desk.locator("article", has_text=B); expect(card).to_be_visible()
    card.get_by_role("button", name="Suggest another time").click(); card.get_by_role("button", name="3:00 pm").click()
    card.get_by_role("button", name=re.compile("Suggest 3:00 pm")).click(); expect(desk.get_by_text(re.compile("Suggestion sent"))).to_be_visible()
    page.goto(f"{BASE}/visits/status/"); expect(page.get_by_text("suggests another time")).to_be_visible(); shot(page, tag, "8-status-suggested")
    page.get_by_role("button", name="Accept this time").click(); expect(page.get_by_text(re.compile("Confirmed: .* at 3:00 pm")).first).to_be_visible()
    # 6. Inquiry with email, desk reply
    page.goto(f"{BASE}/visits/"); ask = page.locator("#ask")
    ask.get_by_label("Your name").fill(f"Chitra {run} {STAMP[-6:]}"); ask.get_by_label("Phone or WhatsApp number").fill(f"98290 3{run:04d}")
    ask.get_by_label("Email (optional)").fill(f"chitra{run}@example.com"); ask.get_by_label("Your question").fill("Can I bring old reports?")
    ask.get_by_role("button", name="Send my question").click(); expect(ask.locator(".bigcode")).to_be_visible()
    desk.reload(); q = desk.locator("article", has_text=f"Chitra {run} {STAMP[-6:]}"); q.get_by_label("Your reply").fill("Yes, please bring them.")
    q.get_by_role("button", name="Send reply").click(); expect(desk.get_by_text("Reply sent to")).to_be_visible()
    return S

def flow3(browser, opts, tag, run, desktop, ctx, page, desk, S):
    A, B, d2, arrive, leave = S["A"], S["B"], S["d2"], S["arrive"], S["leave"]
    # 7. Postpone the whole stay by 10 days; both patients told; requests move to the same days of the new stay
    desk.reload(); expect(desk.get_by_text("Today is")).to_be_visible()
    stay = desk.locator("article", has_text=f"{nice(arrive)} to {nice(leave)}").first
    stay.get_by_role("button", name="Postpone the stay").click()
    new_arrive = arrive + dt.timedelta(days=10); stay.get_by_label(re.compile("New first day")).fill(iso(new_arrive))
    expect(stay.get_by_role("radio", name=re.compile("Move their requests"))).to_have_attribute("aria-checked", "true"); shot(desk, tag, "9-desk-postpone")
    stay.get_by_role("button", name=re.compile("Postpone and tell 2 patients")).click()
    expect(desk.get_by_text(re.compile("Postponed\\. 2 patients told"))).to_be_visible(); shot(desk, tag, "10-desk-after")
    new_d2 = d2 + dt.timedelta(days=10)
    page.goto(f"{BASE}/visits/status/"); expect(page.get_by_text(re.compile("was postponed to " + nice(new_d2))).first).to_be_visible(); shot(page, tag, "11-status-postponed")
    page.goto(f"{BASE}/visits/"); expect(page.locator(".status-line")).to_contain_text(f"postponed from {nice(arrive)}")
    expect(find_day(page, "^" + nice(new_d2), "img")).to_be_visible()   # the booked day moved and is still full
    shot(page, tag, "12-visits-after-postpone")
    # 8. Notifier log: emails for A (with link and code), none for B, postponement text has the new day
    time.sleep(0.3)
    for kind in ["received", "confirmed", "reminder", "postponed"]:
        m = msgs(A, kind); assert m and m[-1].get("email") == S["mailA"], f"{tag}: no {kind} log line with email for {A}"
        assert f"/visits/status/?code={S['raw']}" in m[-1]["text"], f"{tag}: {kind} text lacks the status link"
    assert nice(new_d2) in msgs(A, "postponed")[-1]["text"], "postponed text lacks the new day"
    assert msgs(B, "suggested") and "email" not in msgs(B, "suggested")[-1] and msgs(B, "postponed")
    assert [m for m in log_lines() if m["kind"] == "reply" and m.get("email") == f"chitra{run}@example.com"], "no reply email logged"
    cancel_all_stays(desk)
    print(tag, "OK", S["code"], "->", msgs(A, "postponed")[-1]["text"][:80])
    ctx.close()

def api_limits(p):
    clear_limits()
    r = p.request.new_context(base_url="http://127.0.0.1:8788")
    codes = [r.post("/api/visits/status", data={"code": f"AB{i:04d}".replace("0", "A").replace("1", "B")[:6]}).status for i in range(22)]
    assert codes[:20] == [404] * 20 and codes[20] == 429, codes
    clear_limits(); print("lookup rate limit OK (20 wrong guesses, then 429)")

with sync_playwright() as p:
    iphone, desktop = dict(p.devices["iPhone 15 Pro"]), dict(viewport={"width": 1440, "height": 900})
    runs = [("chromium-iphone", p.chromium, iphone, 1, False), ("webkit-iphone", p.webkit, iphone, 2, False),
            ("chromium-desktop", p.chromium, desktop, 3, True), ("webkit-desktop", p.webkit, desktop, 4, True)]
    for tag, bt, opts, n, is_desktop in runs[:int(os.environ.get('RUNS', 4))]:
        b = bt.launch(channel="chrome") if tag.startswith("chromium") else bt.launch()
        try:
            ctx, page, desk, S = flow(b, opts, tag, n, is_desktop)
            flow2(b, opts, tag, n, is_desktop, ctx, page, desk, S); flow3(b, opts, tag, n, is_desktop, ctx, page, desk, S)
        except Exception as e:
            import traceback; errors.append(f"{tag} FAILED: {e}\n" + " | ".join(l.strip() for l in traceback.format_exc().splitlines() if "visits-e2e.py" in l or l.strip().startswith(("find_day","expect","panel","page","desk","book","confirm_at"))))
        b.close()
    try: api_limits(p)
    except Exception as e: errors.append(f"rate limit check FAILED: {e}")
print("ERRORS:", *errors, sep="\n") if errors else print("NO ERRORS")
sys.exit(1 if errors else 0)
