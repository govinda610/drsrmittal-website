// Chapter reader: remembers progress, highlights the current section, runs Predict cards, the MCQ quiz,
// reference pop-ups, and mounts interactive figures when they come near the screen.

const root = document.querySelector<HTMLElement>("[data-lesson]")!;
const key = "lesson:" + root.dataset.lesson, chapter = root.dataset.chapter!;
const state = JSON.parse(localStorage.getItem(key) || "{}") as { read?: string[]; last?: string; self?: Record<string, string>; quiz?: Record<string, string> };
state.read ??= []; state.self ??= {}; state.quiz ??= {};
const save = () => localStorage.setItem(key, JSON.stringify(state));
state.last = chapter; save();
for (const a of document.querySelectorAll<HTMLAnchorElement>(".strip a")) if (state.read.includes(a.dataset.ch!)) a.classList.add("done");

// read = reached the chapter's end
const end = document.querySelector(".pn");
if (end) new IntersectionObserver(([e], io) => { if (e.isIntersecting && !state.read!.includes(chapter)) { state.read!.push(chapter); save(); io.disconnect(); } }).observe(end);

// scroll-spy for "In this chapter"
const links = [...document.querySelectorAll<HTMLAnchorElement>(".toc ol:first-of-type a[href^='#']")];
const heads = links.map((a) => document.getElementById(decodeURIComponent(a.hash.slice(1)))).filter(Boolean) as HTMLElement[];
if (heads.length) addEventListener("scroll", () => {
  let cur = 0; heads.forEach((h, i) => { if (h.getBoundingClientRect().top < 160) cur = i; });
  links.forEach((a, i) => a.classList.toggle("on", i === cur));
}, { passive: true });

// Predict cards: self-rating after the reveal
document.querySelectorAll<HTMLElement>("[data-predict]").forEach((card, i) => {
  const id = `${chapter}#${i}`, btns = card.querySelectorAll<HTMLButtonElement>("[data-self]");
  const mark = (v: string) => btns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.self === v)));
  if (state.self![id]) mark(state.self![id]);
  btns.forEach((b) => b.addEventListener("click", () => { state.self![id] = b.dataset.self!; save(); mark(b.dataset.self!); }));
});

// MCQ quiz: one try per question, explanation always shown after, running score (remembered)
const quiz = document.querySelector<HTMLElement>("[data-quiz]");
if (quiz) {
  const total = +quiz.dataset.total!, score = quiz.querySelector<HTMLElement>(".quiz-score")!;
  const update = () => { const done = Object.keys(state.quiz!).length, right = [...quiz.querySelectorAll<HTMLElement>(".mcq")].filter((q) => state.quiz![q.id] === q.dataset.ans).length;
    score.textContent = done === 0 ? `${total} questions. Choose one answer each; the explanation follows.` : (done === total ? `Score: ${right} of ${total} right${right === total ? " — every one." : ". Read the explanations of the ones you missed."}` : `Score: ${right} right out of ${done} answered, ${total - done} to go.`); };
  const settle = (q: HTMLElement, pick: string) => {
    q.querySelectorAll<HTMLButtonElement>("button[data-o]").forEach((b) => { b.disabled = true;
      if (b.dataset.o === q.dataset.ans) b.classList.add("right"); else if (b.dataset.o === pick) b.classList.add("wrong"); });
    q.querySelector<HTMLElement>(".mcq-exp")!.hidden = false;
  };
  quiz.querySelectorAll<HTMLElement>(".mcq").forEach((q) => {
    if (state.quiz![q.id]) settle(q, state.quiz![q.id]);
    q.querySelectorAll<HTMLButtonElement>("button[data-o]").forEach((b) => b.addEventListener("click", () => { state.quiz![q.id] = b.dataset.o!; save(); settle(q, b.dataset.o!); update(); }));
  });
  update();
}

// reference pop-ups: hover (desktop) or tap (touch) a citation number
const refs = JSON.parse(document.getElementById("refs")?.textContent || "[]") as string[];
let pop: HTMLDivElement | null = null;
const close = () => { pop?.remove(); pop = null; };
const linkify = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
document.querySelectorAll<HTMLAnchorElement>(".cite a[data-ref]").forEach((a) => {
  const show = () => { close(); const t = refs[+a.dataset.ref! - 1]; if (!t) return;
    pop = Object.assign(document.createElement("div"), { className: "ref-pop", innerHTML: `<b>${a.dataset.ref}.</b> ${linkify(t)}` });
    document.body.append(pop); const r = a.getBoundingClientRect();
    pop.style.left = Math.max(8, Math.min(innerWidth - pop.offsetWidth - 8, r.left + scrollX - 20)) + "px"; pop.style.top = r.bottom + scrollY + 8 + "px"; };
  a.addEventListener("mouseenter", show);
  a.addEventListener("click", (e) => { if (matchMedia("(hover: none)").matches) { e.preventDefault(); pop ? close() : show(); } });
});
addEventListener("scroll", close, { passive: true });
document.addEventListener("click", (e) => { if (pop && !(e.target as HTMLElement).closest(".ref-pop, .cite")) close(); });

