// Prototype review comments: press "Comment" (or C), click anywhere, type a note.
// Saves to the local comment server (scripts/comments_server.py, :4399); falls back to localStorage.
(() => {
  const API = "http://127.0.0.1:4399";
  const page = location.pathname;
  const css = `
  .rv-btn{position:fixed;right:20px;bottom:20px;z-index:99999;font:600 15px/1 system-ui,sans-serif;
    background:#111;color:#fff;border:0;border-radius:999px;padding:14px 20px;cursor:pointer;box-shadow:0 6px 24px #0004}
  .rv-btn[data-on="1"]{background:#c8102e}
  .rv-on *{cursor:crosshair!important}
  .rv-pin{position:absolute;z-index:99998;width:28px;height:28px;margin:-14px 0 0 -14px;border-radius:50%;
    background:#c8102e;color:#fff;font:700 13px/28px system-ui;text-align:center;box-shadow:0 0 0 3px #fff,0 4px 14px #0005;cursor:pointer}
  .rv-pin:hover+.rv-note,.rv-note:hover{display:block}
  .rv-note{display:none;position:absolute;z-index:99999;max-width:320px;background:#fff;color:#111;padding:10px 12px;
    font:14px/1.4 system-ui;border-radius:8px;box-shadow:0 8px 30px #0003;margin:18px 0 0 -14px;white-space:pre-wrap}
  .rv-box{position:absolute;z-index:100000;background:#fff;padding:10px;border-radius:10px;box-shadow:0 10px 40px #0004;width:320px}
  .rv-box textarea{width:100%;height:90px;font:15px/1.4 system-ui;padding:8px;border:1px solid #ccc;border-radius:6px}
  .rv-box button{margin-top:6px;margin-right:6px;font:600 14px system-ui;padding:8px 14px;border-radius:6px;border:0;cursor:pointer}
  .rv-save{background:#111;color:#fff}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  let on = false, n = 0;
  const btn = document.createElement("button");
  btn.className = "rv-btn"; btn.textContent = "Comment"; btn.title = "Leave a review comment (C)";
  document.body.appendChild(btn);
  const setOn = v => { on = v; btn.dataset.on = v ? "1" : "0"; btn.textContent = v ? "Click where to comment · Esc" : "Comment";
    document.documentElement.classList.toggle("rv-on", v); };
  btn.addEventListener("click", e => { e.stopPropagation(); setOn(!on); });
  addEventListener("keydown", e => {
    if (e.key === "Escape") setOn(false);
    if ((e.key === "c" || e.key === "C") && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) setOn(!on);
  });
  const pin = (c) => {
    n += 1;
    const p = document.createElement("div"); p.className = "rv-pin"; p.textContent = n;
    p.style.left = c.x + "px"; p.style.top = c.y + "px";
    const t = document.createElement("div"); t.className = "rv-note"; t.textContent = `${c.text}\n— ${c.ts || "now"}`;
    t.style.left = c.x + "px"; t.style.top = c.y + "px";
    document.body.append(p, t);
  };
  const describe = el => {
    const parts = []; let e = el;
    while (e && e !== document.body && parts.length < 4) {
      parts.unshift(e.tagName.toLowerCase() + (e.id ? "#" + e.id : "") + (e.className && typeof e.className === "string" ? "." + e.className.trim().split(/\s+/).slice(0, 2).join(".") : ""));
      e = e.parentElement;
    }
    return parts.join(" > ");
  };
  document.addEventListener("click", e => {
    if (!on || e.target.closest(".rv-btn,.rv-box")) return;
    e.preventDefault(); e.stopPropagation(); setOn(false);
    const x = e.pageX, y = e.pageY;
    const box = document.createElement("div"); box.className = "rv-box";
    box.style.left = Math.min(x, scrollX + innerWidth - 340) + "px"; box.style.top = y + "px";
    box.innerHTML = '<textarea placeholder="What do you think here?"></textarea><br><button class="rv-save">Save</button><button class="rv-cancel">Cancel</button>';
    document.body.appendChild(box); box.querySelector("textarea").focus();
    box.querySelector(".rv-cancel").onclick = () => box.remove();
    box.querySelector(".rv-save").onclick = async () => {
      const text = box.querySelector("textarea").value.trim(); box.remove(); if (!text) return;
      const c = { page, x, y, vw: innerWidth, vh: innerHeight, scrollY, target: describe(e.target),
                  near: (e.target.innerText || "").trim().slice(0, 120), text };
      try { await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(c) }); }
      catch { const k = "rv:" + page; localStorage.setItem(k, JSON.stringify([...(JSON.parse(localStorage.getItem(k) || "[]")), c])); }
      pin(c);
    };
  }, true);
  fetch(API + "?page=" + encodeURIComponent(page)).then(r => r.json()).then(rows => rows.forEach(pin))
    .catch(() => JSON.parse(localStorage.getItem("rv:" + page) || "[]").forEach(pin));
})();
