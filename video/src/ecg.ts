// A schematic PQRST trace as an SVG path (for the title and end cards; the site itself uses real recordings).
const g = (x: number, mu: number, sd: number, a: number) => a * Math.exp(-((x - mu) ** 2) / (2 * sd * sd));
const beat = (u: number) => g(u, 0.18, 0.025, 0.12) - g(u, 0.37, 0.008, 0.1) + g(u, 0.4, 0.011, 1) - g(u, 0.43, 0.01, 0.25) + g(u, 0.66, 0.045, 0.28);
export function ecgPath(width: number, mid: number, amp: number, beatW: number) {
  const pts: string[] = [];
  for (let x = 0; x <= width; x += 2) pts.push(`${x === 0 ? "M" : "L"}${x} ${(mid - beat((x % beatW) / beatW) * amp).toFixed(1)}`);
  return pts.join(" ");
}
