"""Align the event log with the recorded video. Playwright's video runs slightly ahead of the script's clock,
so find each page switch in the video (the biggest frame-to-frame change near a logged navigation; pages paint
~0.1 s after navigation starts) and shift every logged time by the median difference.
Run: <venv python> scripts/calibrate_video.py   (reads/writes ../video/public/rec/tour.mp4 and ../video/src/timeline.json)"""
import json, os, subprocess, statistics
import numpy as np
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
VID, TL = os.path.join(ROOT, "video/public/rec/tour.mp4"), os.path.join(ROOT, "video/src/timeline.json")
PAINT = 0.1   # navigation start -> first paint of the new page (measured: 0.03 to 0.09 s on the dev server)
d = json.load(open(TL))
if d.get("calibrated") is not None: raise SystemExit(f"already calibrated by {d['calibrated']} s")
W, H, offs = 160, 100, []
for t0, path, t1 in d["navs"]:
    a = max(0, t0 - 1.5)
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-ss", str(a), "-t", str(t1 - t0 + 2.5), "-i", VID,
                          "-vf", f"scale={W}:{H},format=gray", "-f", "rawvideo", "-"], capture_output=True).stdout
    fr = np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.int16)
    df = np.abs(np.diff(fr, axis=0)).mean(axis=(1, 2)); i = int(df.argmax())
    sw = a + (i + 1) / 25
    if abs(sw - t0) < 1.5: offs.append(sw - (t0 + PAINT))   # ignore windows where something else changed more
shift = round(statistics.median(offs), 3) if len(offs) >= 3 else 0.0
for k in ("moves", "clicks", "caps", "navs"):
    for row in d[k]:
        row[0] = round(row[0] + shift, 3)
        if k == "navs": row[2] = round(row[2] + shift, 3)
d["calibrated"] = shift
json.dump(d, open(TL, "w"), indent=0)
print(f"page switches measured: {len(offs)}, offsets {[round(o, 2) for o in offs]}, shifted all events by {shift} s")
