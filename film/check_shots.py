"""Match edited source prints to published files, separately from rendering.

Check the first visible frame, the last visible frame and samples inside
each cut against the expected print. Measure the photograph behind the
graphics, away from labels, gradients and the final fade to black. A good
match confirms the selected shot reached the intended time in the movie.
It cannot reveal an object that was already wrong in the source.
"""

import hashlib
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from edit_list import chapter, ending, framing, negative, performance, timeline


def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def program():
    for i, f in enumerate(timeline):
        pieces = []
        for item in f["events"]:
            j = item["slot"]
            for shot in chapter(i, j):
                pieces.append((item["start"] + shot.start, j, shot))
        yield f["id"], i, f["frames"], pieces
    for i in range(1, 11):
        for branch in ["hold", "clear"]:
            key, shots, _, _ = ending(i, branch)
            yield key, i, shots[-1].stop, [(s.start, None, s) for s in shots]


def reference(i, j, shot):
    # Areas are measured in the 1280 x 720 editorial design.
    box = (0, 0, 1280, 720, 1, 0.5, 0.5)
    safe = (70, 66, 1200, 650)
    if shot.mode == "training":
        box = (649, 151, 551, 332, 1, 0.5, 0.5)
        safe = (662, 171, 1183, 469)
    elif j == 5:
        box = framing(i, j)
        safe = (825, 74, 1210, 626)
    elif shot.mode == "atlas":
        safe = (800, 80, 1200, 650)
    elif shot.mode in ("dialogue", "incident", "view"):
        if shot.mode == "dialogue":
            box = framing(i, j)
        safe = (235, 125, 1150, 396)
    x, y, w, h, scale, cx, cy = box
    zoom = max(w / 1280, h / 720) * scale
    dx = x + w / 2 - 1280 * zoom * cx
    dy = y + h / 2 - 720 * zoom * cy
    x0, y0, x1, y1 = safe
    # Sample corresponding points in source and delivery coordinates.
    cols, rows = np.meshgrid(np.linspace(x0, x1, 124), np.linspace(y0, y1, 76))

    def map_onto(x, y):
        return np.stack([x * 0.3 - 0.5, y * 0.3 - 0.5], axis=-1).astype(np.float32)

    source = map_onto((cols - dx) / zoom, (rows - dy) / zoom)
    if shot.mode == "training":
        # The training insert lives inside the photographed console bezel.
        # Its drawing coordinates exclude the housing on all four sides.
        return source, map_onto(47 + 0.93 * cols, 54 + 0.85 * rows)
    return source, map_onto(cols, rows)


def sample(frame, points=None):
    rgb = cv2.resize(frame, (384, 216), interpolation=cv2.INTER_AREA)
    y = cv2.cvtColor(rgb, cv2.COLOR_BGR2GRAY)
    if points is None:
        return y
    return cv2.remap(y, points, None, cv2.INTER_LINEAR)


def correlation(x, y):
    v = float(np.corrcoef(x.ravel(), y.ravel())[0, 1])
    assert np.isfinite(v)
    return v


def inspect(key, i, total, layout):
    file = Path("public/films") / (key + ".mp4")
    master = cv2.VideoCapture(str(file))
    assert int(master.get(cv2.CAP_PROP_FRAME_COUNT)) == total
    assert master.get(cv2.CAP_PROP_FPS) == layout[0][-1].hz
    poster = cv2.imread(str(file.with_suffix(".jpg")))
    assert poster.shape[:2] == (720, 1280)
    k = 0
    cover = 0
    record = []
    for start, j, shot in layout:
        while k < start:
            assert master.grab()
            k += 1
        assert k == start
        info = json.loads(shot.path.with_suffix(".json").read_text())
        source = negative(shot)
        assert info["negative"] == source.name and info["sha256"] == digest(source)
        assert info["duration"] == shot.frames and info["rate"] == shot.hz
        camera = performance(i, j)[0] if shot.mode == "dialogue" else source.stem
        reel = cv2.VideoCapture(str(shot.path))
        assert int(reel.get(cv2.CAP_PROP_FRAME_COUNT)) == shot.frames
        surface, screen = reference(i, j, shot)
        last = shot.frames - 1
        if j == 5 and start + shot.frames == total:
            last -= 18
        results = []
        for pos in range(shot.frames):
            assert master.grab() and reel.grab()
            if pos <= last and (pos % 6 == 0 or pos == last):
                ok1, frame = master.retrieve()
                ok2, base = reel.retrieve()
                assert ok1 and ok2
                if k == 0:
                    cover = correlation(sample(poster), sample(frame))
                results.append(
                    correlation(sample(base, surface), sample(frame, screen))
                )
            k += 1
        assert not reel.grab()
        reel.release()
        record.append(
            {
                "shot": shot.name,
                "roll": camera,
                "at": start,
                "frames": shot.frames,
                "first": round(info["start"], 3),
                "last": round(info["end"], 3),
                "samples": len(results),
                "match": round(min(results), 5),
                **{k: info[k] for k in ("window", "omitted", "treatment") if k in info},
            }
        )
    master.release()
    minimum = min(r["match"] for r in record)
    print(
        key,
        len(record),
        "camera shots",
        sum(r["samples"] for r in record),
        "samples. Lowest",
        minimum,
        "poster",
        round(cover, 5),
        flush=True,
    )
    assert minimum > 0.90, (key, [s for s in record if s["match"] <= 0.90])
    assert cover > 0.95
    return {
        "id": key,
        "sha256": digest(file),
        "poster": round(cover, 5),
        "shots": record,
    }


if __name__ == "__main__":
    cv2.setNumThreads(2)
    prefix = tuple(sys.argv[1:])
    records = [
        inspect(*row) for row in program() if not prefix or row[0].startswith(prefix)
    ]
    assert records
    if not prefix:
        names = [s["roll"] for r in records for s in r["shots"]]
        assert len(records) == 31 and len(set(names)) == len(names)
        assert set(names) == set(json.loads(Path("film/reels.json").read_text()))
        Path("film/shot-checks.json").write_text(json.dumps(records, indent=2) + "\n")
