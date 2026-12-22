// Small helpers shared by the exercise-lesson figures (drag in SVG, ink text, gaussian ECG pieces).
import { useRef, useEffect, useState, type PointerEvent, type ReactNode } from "react";
import { INK } from "./ui";
export const MONO = "Martian Mono, monospace", SERIF = "Source Serif 4, serif", DISP = "Brygada 1918, serif";
export const calm = () => typeof document !== "undefined" && (document.documentElement.dataset.calm === "1" || matchMedia("(prefers-reduced-motion: reduce)").matches);
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const gs = (x: number, m: number, s: number, a: number) => a * Math.exp(-((x - m) ** 2) / (2 * s * s));
export const sig = (x: number) => 1 / (1 + Math.exp(-x));
/** polyline path of f over [a,b] mapped by X/Y */
export function line(f: (t: number) => number, a: number, b: number, n: number, X: (t: number) => number, Y: (v: number) => number) {
  let d = ""; for (let i = 0; i <= n; i++) { const t = a + ((b - a) * i) / n; d += `${i ? "L" : "M"}${X(t).toFixed(1)} ${Y(f(t)).toFixed(1)}`; } return d;
}
/** One pointer-drag surface: mark handles with data-d="name"; cb(name, x, y) gets viewBox coordinates. */
export function useDrag(cb: (k: string, x: number, y: number) => void) {
  const ref = useRef<SVGSVGElement>(null), k = useRef<string | null>(null);
  const pt = (e: PointerEvent) => { const s = ref.current!, r = s.getBoundingClientRect(), v = s.viewBox.baseVal; return [((e.clientX - r.left) / r.width) * v.width + v.x, ((e.clientY - r.top) / r.height) * v.height + v.y]; };
  return {
    ref, className: "ex",
    onPointerDown: (e: PointerEvent) => { const t = (e.target as Element).closest("[data-d]"); if (!t) return; k.current = t.getAttribute("data-d"); (e.currentTarget as Element).setPointerCapture(e.pointerId); const [x, y] = pt(e); cb(k.current!, x, y); },
    onPointerMove: (e: PointerEvent) => { if (!k.current) return; const [x, y] = pt(e); cb(k.current, x, y); },
    onPointerUp: () => { k.current = null; }, onPointerCancel: () => { k.current = null; },
  };
}
export function T({ x, y, s = 18, a = "start", c = INK, f = MONO, w = 500, halo, children }: { x: number; y: number; s?: number; a?: "start" | "middle" | "end"; c?: string; f?: string; w?: number; halo?: string; children: ReactNode }) {
  return <text x={x} y={y} fontSize={s} textAnchor={a} fill={c} fontFamily={f} fontWeight={w} {...(halo ? { stroke: halo, strokeWidth: 5, paintOrder: "stroke", strokeLinejoin: "round" as const } : {})}>{children}</text>;
}
/** big, transparent grab area plus a visible knob */
export function Knob({ d, x, y, c = "#d1122b", r = 11, hit = 44 }: { d: string; x: number; y: number; c?: string; r?: number; hit?: number }) {
  return <g data-d={d}><circle cx={x} cy={y} r={hit} fill="transparent" /><circle cx={x} cy={y} r={r} fill={c} stroke="#fff" strokeWidth="3" /></g>;
}
/** ECG paper grid for a box */
export function Paper({ x, y, w, h, mm = 10 }: { x: number; y: number; w: number; h: number; mm?: number }) {
  const a: ReactNode[] = [];
  for (let i = 0; i <= w; i += mm) a.push(<path key={"v" + i} d={`M${x + i} ${y}V${y + h}`} stroke="rgba(222,102,94,.28)" strokeWidth={i % (mm * 5) === 0 ? 1.4 : 0.6} />);
  for (let j = 0; j <= h; j += mm) a.push(<path key={"h" + j} d={`M${x} ${y + j}H${x + w}`} stroke="rgba(222,102,94,.28)" strokeWidth={j % (mm * 5) === 0 ? 1.4 : 0.6} />);
  return <g><rect x={x} y={y} width={w} height={h} fill="#fff8f4" />{a}</g>;
}
/** requestAnimationFrame clock, frozen in Calm mode */
export function useClock(on = true) {
  const [t, setT] = useState(0);
  useEffect(() => { if (!on || calm()) return; let raf = 0; const t0 = performance.now(); const f = (n: number) => { setT((n - t0) / 1000); raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf); }, [on]);
  return t;
}
