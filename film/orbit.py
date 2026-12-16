"""Perspective flight photography for the decision chapters."""

import json
import math
import sys
import time
from pathlib import Path

import av
import cairo as ca
import numpy as np
from flight import Flight, H, W

root = Path("../renders")
timeline = json.loads(Path("film/timeline.json").read_text(encoding="utf8"))
rig = Flight()
print(rig.ctx.info["GL_RENDERER"], flush=True)


def shoot(i):
    ev = next(e for e in timeline[i]["events"] if e["slot"] == 8)
    path = root / f"track-{i:02}.mp4"
    count = ev["end"] - ev["start"]
    if path.exists() and "refresh" not in sys.argv:
        with av.open(str(path)) as prev:
            if prev.streams.video[0].frames == count:
                return
    t = time.time()
    rig.setup(i, 6)
    rng = np.random.default_rng(i + 1)
    debris = rng.uniform(
        [-1, -1, 0, 0.3], [1, 1, 1, 1.6], size=(190 if i in (0, 3, 8) else 32, 4)
    )
    with av.open(str(root / "flight.tmp.mp4"), "w") as out:
        s = out.add_stream("libx264", rate=30)
        s.width = W
        s.height = H
        s.pix_fmt = "yuv420p"
        s.options = {"preset": "veryfast", "crf": "15", "threads": "3"}
        for n in range(count):
            u = n / count
            surface = rig.render(u)
            ctx = ca.Context(surface)
            ctx.scale(1.5, 1.5)
            ctx.set_operator(ca.OPERATOR_ADD)
            for x, y, z, r in debris:
                distance = 0.36 + (z - u * 0.73) % 1.0
                px = 640 + 705 * (x - 0.28 * u) / distance
                py = 360 + 422 * (y + 0.08 * u) / distance
                if not (0 < px < 1280 and 0 < py < 720):
                    continue
                a = max(0.0, math.sin(math.pi * (distance - 0.36))) ** 2
                ctx.set_source_rgba(
                    1,
                    0.61 if i in (0, 3, 10) else 0.85,
                    0.38 if i in (0, 3, 10) else 1,
                    a * 0.6,
                )
                ctx.set_line_width(r / distance)
                ctx.move_to(px, py)
                ctx.line_to(
                    px + ((px - 640) * 0.005 - 1.1) / distance,
                    py + (py - 360) * 0.005 / distance,
                )
                ctx.stroke()
            for x, y, r in rig.glows:
                p = ca.RadialGradient(x, y, 0, x, y, r * 0.6)
                for stop, alpha in [(0, 0.88), (0.22, 0.33), (0.51, 0.11), (1, 0)]:
                    p.add_color_stop_rgba(stop, 0.27, 0.69, 1, alpha)
                ctx.set_source(p)
                ctx.rectangle(x - r, y - r, 2 * r, 2 * r)
                ctx.fill()
            surface.flush()
            f = av.VideoFrame.from_ndarray(
                np.ndarray((H, W, 4), np.uint8, buffer=surface.get_data()),
                format="bgra",
            )
            f.pts = n
            for packet in s.encode(f):
                out.mux(packet)
        for packet in s.encode():
            out.mux(packet)
    (root / "flight.tmp.mp4").replace(path)
    print("flight", i, round(time.time() - t, 2), flush=True)


for i in [int(a) for a in sys.argv[1:] if a.isdigit()] or range(11):
    shoot(i)
