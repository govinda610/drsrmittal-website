// Shared controls for lesson figures: large, labelled, keyboard- and touch-friendly.
import type { ReactNode } from "react";
export const INK = "#15161a", RED = "#d1122b", PAPER = "#fffdfb", GREY = "#8a8580";

export function Shell({ children, controls, readouts, schematic }: { children: ReactNode; controls?: ReactNode; readouts?: ReactNode; schematic?: boolean }) {
  return (
    <div className="fx">
      <div className="fx-art">{schematic && <span className="fx-schem">Schematic</span>}{children}</div>
      {(controls || readouts) && <div className="fx-side">{controls && <div className="fx-ctl">{controls}</div>}{readouts && <div className="fx-read">{readouts}</div>}</div>}
    </div>
  );
}

export function Seg<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="fx-field"><span className="fx-l">{label}</span>
      <div className="fx-seg" role="group" aria-label={label}>
        {options.map(([v, t]) => <button key={v} aria-pressed={v === value} onClick={() => onChange(v)}>{t}</button>)}
      </div></div>
  );
}

export function Slider({ label, value, min, max, step = 1, onChange, show }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; show?: string }) {
  return (
    <label className="fx-field"><span className="fx-l">{label}<b>{show ?? value}</b></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} />
    </label>
  );
}

export function Read({ label, value, tone }: { label: string; value: ReactNode; tone?: "red" | "ink" }) {
  return <div className={`fx-r${tone === "red" ? " red" : ""}`}><span>{label}</span><b>{value}</b></div>;
}

/** A qualitative bar (no numbers), for readouts the evidence only supports as directions. */
export function Bar({ label, v, tone }: { label: string; v: number; tone?: "red" }) {
  return <div className="fx-bar"><span>{label}</span><i><em style={{ width: `${Math.max(2, Math.min(100, v * 100))}%`, background: tone === "red" ? RED : INK }} /></i></div>;
}
