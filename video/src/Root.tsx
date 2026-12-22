import { Composition } from "remotion";
import { Tour, TITLE_S, END_S, FADE_S } from "./Tour";
import tl from "./timeline.json";

export const FPS = 30;
export const Root = () => (
  <Composition
    id="Tour"
    component={Tour}
    width={1920}
    height={1080}
    fps={FPS}
    durationInFrames={Math.round((TITLE_S + tl.duration + END_S - 2 * FADE_S) * FPS)}
  />
);
