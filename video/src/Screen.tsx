import { AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Video } from "@remotion/media";
import { ECG, INK, PAPER, SERIF, paper } from "./theme";
import { H, W, captionAt, clickTimes, cursorAt, navCover, zoomAt } from "./motion";

const K = 1000 / H, FW = W * K, FH = H * K, FX = (1920 - FW) / 2, FY = 24; // the browser window, framed on ECG paper

export function Screen() {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), t = f / fps;
  const [s, cx, cy] = zoomAt(t), [mx, my] = cursorAt(t), [text, capOp] = captionAt(t), cover = navCover(t);
  const ripples = clickTimes.filter(([c]) => t >= c && t < c + 0.6);
  return (
    <AbsoluteFill style={paper}>
      <div style={{ position: "absolute", left: FX, top: FY, width: FW, height: FH, borderRadius: 18, overflow: "hidden",
        boxShadow: "0 30px 80px rgba(21,22,26,.25), 0 0 0 2px rgba(21,22,26,.85)", background: PAPER }}>
        <div style={{ width: W, height: H, transform: `scale(${K})`, transformOrigin: "0 0", position: "relative" }}>
          <div style={{ width: W, height: H, transform: `scale(${s})`, transformOrigin: `${cx}px ${cy}px`, position: "relative" }}>
            <Video src={staticFile("rec/tour.mp4")} muted style={{ width: W, height: H, display: "block" }} />
            {ripples.map(([c, x, y]) => { const p = (t - c) / 0.6;
              return <div key={c} style={{ position: "absolute", left: x - 10 - 34 * p, top: y - 10 - 34 * p, width: 20 + 68 * p, height: 20 + 68 * p,
                borderRadius: "50%", border: `3px solid ${ECG}`, opacity: 0.6 * (1 - p) }} />; })}
            <svg width={30} height={36} viewBox="0 0 20 24" style={{ position: "absolute", left: mx - 2, top: my - 2, overflow: "visible",
              filter: "drop-shadow(0 2px 3px rgba(0,0,0,.35))" }}>
              <path d="M1 1 L1 19 L6 14.5 L9.5 22 L12.5 20.6 L9 13.4 L15.5 13.4 Z" fill={INK} stroke="#fff" strokeWidth={1.6} strokeLinejoin="round" />
            </svg>
          </div>
          {cover > 0 && <div style={{ position: "absolute", inset: 0, background: PAPER, opacity: cover }} />}
        </div>
      </div>
      {text && <div style={{ position: "absolute", left: 0, right: 0, bottom: 78, display: "flex", justifyContent: "center", opacity: capOp }}>
        <div style={{ maxWidth: 1500, background: "rgba(21,22,26,.93)", color: "#fffdfb", fontFamily: SERIF, fontWeight: 600, fontSize: 38,
          lineHeight: 1.3, padding: "18px 36px", borderRadius: 999, textAlign: "center", boxShadow: "0 10px 30px rgba(0,0,0,.25)" }}>{text}</div>
      </div>}
    </AbsoluteFill>
  );
}
