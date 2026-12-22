// One schematic right-sided complex (small r, deep S) on 1 mm = `mm` px paper, with ST shifted by `st` mm.
// The ST segment curves smoothly into the T wave, as when it is elevated (coved) or isoelectric.
export function complexPath(x0: number, y0: number, mm: number, st: number) {
  const X = (t: number) => x0 + t * mm, Y = (v: number) => y0 - v * mm; // t in mm of paper (25 mm/s), v in mm (10 mm/mV)
  const tA = 0.55 * Math.max(0, 3 - Math.max(0, st)) + 1.2;              // T amplitude shrinks into the ST dome
  return [
    `M${X(0)} ${Y(0)} H${X(4)}`,
    `C${X(5)} ${Y(0)} ${X(5.2)} ${Y(1.2)} ${X(6.3)} ${Y(1.2)} C${X(7.4)} ${Y(1.2)} ${X(7.6)} ${Y(0)} ${X(8.6)} ${Y(0)}`, // P
    `H${X(10.5)} L${X(11.3)} ${Y(2.2)} L${X(12.4)} ${Y(-9)} L${X(13.4)} ${Y(st)}`,                                  // r, S, J point
    `C${X(15.5)} ${Y(st + 0.4 * Math.max(0, st))} ${X(18)} ${Y(st + tA)} ${X(19.5)} ${Y(Math.max(st, 0) * 0.5 + tA)}`, // ST into T
    `C${X(21)} ${Y(tA * 0.8)} ${X(22)} ${Y(0)} ${X(24)} ${Y(0)} H${X(30)}`,
  ].join(" ");
}
