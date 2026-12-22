import { useEffect, useState } from "react";
import { continueRender, delayRender, useVideoConfig } from "remotion";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { Title, End } from "./Cards";
import { Screen } from "./Screen";
import { fontsReady } from "./theme";
import tl from "./timeline.json";

export const TITLE_S = 4.5, END_S = 5, FADE_S = 0.6;

export function Tour() {
  const { fps } = useVideoConfig();
  const [handle] = useState(() => delayRender("Loading the site's fonts"));
  useEffect(() => { fontsReady.then(() => continueRender(handle)); }, [handle]);
  const fadeT = linearTiming({ durationInFrames: Math.round(FADE_S * fps) });
  return (
    <TransitionSeries>
      <TransitionSeries.Sequence durationInFrames={Math.round(TITLE_S * fps)}><Title /></TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={fadeT} />
      <TransitionSeries.Sequence durationInFrames={Math.round(tl.duration * fps)}><Screen /></TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={fadeT} />
      <TransitionSeries.Sequence durationInFrames={Math.round(END_S * fps)}><End /></TransitionSeries.Sequence>
    </TransitionSeries>
  );
}
