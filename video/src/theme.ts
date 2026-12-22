// The site's palette and fonts, so the video looks like the website.
import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";
export const PAPER = "#fffdfb", INK = "#15161a", INK2 = "#2f2d2b", ECG = "#d1122b", GRID = "rgba(209, 18, 43, 0.13)";
export const DISPLAY = "Brygada 1918", SERIF = "Source Serif 4", MONO = "Martian Mono";
export const fontsReady = Promise.all([
  loadFont({ family: DISPLAY, url: staticFile("fonts/brygada-1918-latin.woff2"), weight: "400 700" }),
  loadFont({ family: SERIF, url: staticFile("fonts/source-serif-4-latin.woff2"), weight: "200 900" }),
  loadFont({ family: MONO, url: staticFile("fonts/martian-mono-latin.woff2"), weight: "100 800" }),
]);
// ECG paper: fine 1 mm lines and bold 5 mm lines, like the site background.
export const paper = {
  backgroundColor: PAPER,
  backgroundImage: `linear-gradient(${GRID} 2px, transparent 2px), linear-gradient(90deg, ${GRID} 2px, transparent 2px),
    linear-gradient(rgba(209,18,43,.06) 1px, transparent 1px), linear-gradient(90deg, rgba(209,18,43,.06) 1px, transparent 1px)`,
  backgroundSize: "60px 60px, 60px 60px, 12px 12px, 12px 12px",
} as const;
