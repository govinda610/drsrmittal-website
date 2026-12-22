// Calm mode (no motion) is remembered on the device, so it must always be visible: the button says
// "Calm: on" and a small note offers to turn motion back on.
export function calmUi(btn: HTMLButtonElement, onChange: () => void) {
  const root = document.documentElement;
  const isCalm = () => root.dataset.calm === "1";
  let note: HTMLDivElement | null = null;
  const sync = () => {
    btn.setAttribute("aria-pressed", String(isCalm())); btn.textContent = isCalm() ? "Calm: on" : "Calm";
    btn.title = isCalm() ? "Motion is paused. Tap to turn it back on." : "Pause all motion";
    if (isCalm() && !note) {
      note = Object.assign(document.createElement("div"), { className: "calm-note", role: "status" });
      note.innerHTML = `<span>Calm mode: motion is paused.</span> <button type="button">Turn motion back on</button>`;
      note.querySelector("button")!.addEventListener("click", () => set("0"));
      document.body.append(note);
    } else if (!isCalm() && note) { note.remove(); note = null; }
  };
  const set = (v: "0" | "1") => { root.dataset.calm = v; localStorage.setItem("calm", v); sync(); onChange(); };
  btn.addEventListener("click", () => set(isCalm() ? "0" : "1"));
  sync();
}
