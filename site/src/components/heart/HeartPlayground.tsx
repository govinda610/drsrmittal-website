// Heart Playground: two hearts. "Living heart" beats, can be cut and blocked; "Every part" comes apart piece by piece.
import { lazy, Suspense, useState } from "react";
const HeartLab = lazy(() => import("../p1/HeartLab"));
const PartsHeart = lazy(() => import("./PartsHeart"));
const OneBeat = lazy(() => import("./OneBeat"));
const RecordEcg = lazy(() => import("./RecordEcg"));
export default function HeartPlayground() {
  const [mode, setMode] = useState<"live" | "parts" | "beat" | "ecg">("live");
  return (
    <div className="pg">
      <div className="pg-tabs" role="tablist" aria-label="Which heart">
        <button role="tab" aria-selected={mode === "live"} onClick={() => setMode("live")}><b>Living heart</b><span>Beats. Cut it. Block an artery.</span></button>
        <button role="tab" aria-selected={mode === "parts"} onClick={() => setMode("parts")}><b>Every part</b><span>Chambers, valves, arteries, veins. Pull it apart.</span></button>
        <button role="tab" aria-selected={mode === "beat"} onClick={() => setMode("beat")}><b>One heartbeat</b><span>Valves, pressures, sounds and the ECG, slowly.</span></button>
        <button role="tab" aria-selected={mode === "ecg"} onClick={() => setMode("ecg")}><b>Record an ECG</b><span>Tap an electrode, see that lead.</span></button>
      </div>
      <div className={`pg-stage${mode === "beat" || mode === "ecg" ? " flat" : ""}`}><Suspense fallback={<p className="hl-load">Loading…</p>}>{mode === "live" ? <HeartLab /> : mode === "parts" ? <PartsHeart /> : mode === "beat" ? <div className="lfig"><OneBeat /></div> : <div className="lfig"><RecordEcg /></div>}</Suspense></div>
    </div>
  );
}
