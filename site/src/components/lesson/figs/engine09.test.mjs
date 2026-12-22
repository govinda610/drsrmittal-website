// node --experimental-strip-types src/components/lesson/figs/engine09.test.mjs
import { engine } from "./engine09.ts";
const base = { rv: 1, peri: true, ra: true, hr: 72, av: true, lv: 1 };
const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) process.exitCode = 1; };
const n = engine(base), rvi = engine({ ...base, rv: 0.3 }), open = engine({ ...base, rv: 0.3, peri: false });
const noRa = engine({ ...base, rv: 0.3, ra: false }), noAv = engine({ ...base, rv: 0.3, av: false });
ok(!n.raAboveLv, "normal: RA pressure below LV filling pressure");
ok(rvi.raAboveLv, "RV infarction: RA pressure above LV filling pressure (62)");
ok(rvi.bp < n.bp && rvi.lvFill < n.lvFill, "RV infarction lowers LV filling and blood pressure");
ok(open.lvFill > rvi.lvFill && open.shift < rvi.shift, "opening the pericardium improves LV filling, less septal shift (63)");
ok(noRa.bp < rvi.bp, "losing RA contraction lowers pressure further (65)");
ok(noAv.bp < rvi.bp, "AV dissociation lowers pressure further (64)");
