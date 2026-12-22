import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { DISPLAY, ECG, INK, INK2, MONO, SERIF, paper } from "./theme";
import { ecgPath } from "./ecg";

const rise = (f: number, fps: number, at: number) => ({
  opacity: interpolate(f, [at * fps, (at + 0.6) * fps], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
  transform: `translateY(${interpolate(f, [at * fps, (at + 0.8) * fps], [28, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) })}px)`,
});

function Trace({ y, draw, shift = 0 }: { y: number; draw: number; shift?: number }) {
  return (
    <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
      <path d={ecgPath(1920 + 480, y, 230, 480)} transform={`translate(${-shift % 480} 0)`} pathLength={1}
        strokeDasharray={1} strokeDashoffset={1 - draw} fill="none" stroke={ECG} strokeWidth={6} strokeLinejoin="round" />
    </svg>
  );
}

export function Title() {
  const f = useCurrentFrame(), { fps } = useVideoConfig();
  const draw = interpolate(f, [0, 2.2 * fps], [0, 1], { extrapolateRight: "clamp", easing: Easing.inOut(Easing.quad) });
  return (
    <AbsoluteFill style={paper}>
      <Trace y={800} draw={draw} />
      <div style={{ position: "absolute", left: 160, top: 220, ...rise(f, fps, 0.5) }}>
        <div style={{ fontFamily: DISPLAY, fontSize: 168, lineHeight: 1, color: INK, letterSpacing: -3 }}>Dr. S.R. Mittal</div>
      </div>
      <div style={{ position: "absolute", left: 166, top: 430, fontFamily: SERIF, fontSize: 54, color: INK2, ...rise(f, fps, 1.0) }}>
        Cardiologist, and a teacher of the electrocardiogram
      </div>
      <div style={{ position: "absolute", left: 170, top: 530, fontFamily: MONO, fontSize: 30, letterSpacing: 4, color: ECG, textTransform: "uppercase", ...rise(f, fps, 1.5) }}>
        A tour of his website
      </div>
    </AbsoluteFill>
  );
}

export function End() {
  const f = useCurrentFrame(), { fps } = useVideoConfig();
  return (
    <AbsoluteFill style={paper}>
      <Trace y={860} draw={1} shift={f * 6} />
      <div style={{ position: "absolute", left: 160, top: 230, ...rise(f, fps, 0.3) }}>
        <div style={{ fontFamily: DISPLAY, fontSize: 150, lineHeight: 1, color: INK, letterSpacing: -3 }}>Dr. S.R. Mittal</div>
      </div>
      <div style={{ position: "absolute", left: 166, top: 420, width: 1500, fontFamily: SERIF, fontSize: 52, lineHeight: 1.35, color: INK2, ...rise(f, fps, 0.8) }}>
        His life, fifty years of research, and his Cardiology Lessons, in one place.
      </div>
      <div style={{ position: "absolute", left: 170, top: 600, fontFamily: MONO, fontSize: 30, letterSpacing: 4, color: ECG, textTransform: "uppercase", ...rise(f, fps, 1.3) }}>
        Free to read, always
      </div>
    </AbsoluteFill>
  );
}
