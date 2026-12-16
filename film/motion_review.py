"""Inspect transient defects without treating a strong signal as proof of one.

Compare three consecutive exposures in a single take. Flow from the middle
frame into each neighbor compensates for a moving camera and subjects. Seek
regions with a brightness or color excursion from *both* neighbors. A passing glint,
rain, a blink or a real light cue can also give a large response. Inspect the
three pictures and the marked crop before changing anything in the edit.
"""

import argparse
import hashlib
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import cv2
import numpy as np
from edit_list import shots, studio

Y, X = np.mgrid[:126, :224].astype(np.float32)
cv2.setNumThreads(1)


def measure(before, center, after):
    luma = np.ascontiguousarray(center[:, :, 0])

    def project(image):
        v = cv2.calcOpticalFlowFarneback(
            luma, image[:, :, 0], None, 0.5, 2, 13, 2, 5, 1.2, 0
        )
        warped = cv2.remap(
            image,
            X + v[:, :, 0],
            Y + v[:, :, 1],
            cv2.INTER_LINEAR,
            borderMode=cv2.BORDER_REFLECT,
        )
        return center.astype(np.float32) - warped, v

    left, u = project(before)
    right, v = project(after)
    # Positive product means both changes point in the same direction.
    # Exclude unstable flow at the edge. Report the strongest 9x9 area.
    signals = left[5:-5, 5:-5] * right[5:-5, 5:-5]
    impulse = np.sqrt(np.maximum(signals[:, :, 0], 0))
    # The two chroma differences must point in the same direction in
    # (Cr, Cb). A red/green switch can have little change in luma.
    chroma = np.sqrt(np.maximum(signals[:, :, 1] + signals[:, :, 2], 0))
    color = cv2.boxFilter(chroma, -1, (7, 7))
    cy, cx = np.unravel_index(color.argmax(), color.shape)
    box = cv2.boxFilter(impulse, -1, (9, 9))
    y, x = np.unravel_index(box.argmax(), box.shape)
    return {
        "patch": round(float(box.max()), 2),
        "color": round(float(color.max()), 2),
        "color_xy": [int(cx + 5), int(cy + 5)],
        "xy": [int(x + 5), int(y + 5)],
        "pulse": round(float(np.mean(impulse > 14) * 100), 4),
        "jump": round(float(np.linalg.norm(u + v, axis=2).mean()), 3),
        "level": round(float(luma.mean()), 3),
    }


def open_clip(path):
    cap = cv2.VideoCapture(str(path), cv2.CAP_FFMPEG, [cv2.CAP_PROP_N_THREADS, 2])
    if not cap.isOpened():
        raise OSError(path)
    return cap


def inspect(path, out):
    cache = out / (path.stem + ".json")
    with path.open("rb") as f:
        digest = hashlib.file_digest(f, "sha256").hexdigest()
    if cache.is_file():
        saved = json.loads(cache.read_text())
        if saved["sha256"] == digest and "color" in saved["stats"][0]:
            return saved
    cap = open_clip(path)
    try:
        a = b = None
        records = []
        for i in range(int(cap.get(cv2.CAP_PROP_FRAME_COUNT))):
            ok, frame = cap.read()
            if not ok:
                raise ValueError((path, i))
            small = cv2.resize(frame, (224, 126), interpolation=cv2.INTER_AREA)
            c = cv2.cvtColor(small, cv2.COLOR_BGR2YCrCb)
            if a is not None:
                records.append(dict(frame=i - 1, **measure(a, b, c)))
            a, b = b, c
    finally:
        cap.release()
    if not records:
        raise ValueError(path)
    row = {"file": path.stem, "sha256": digest, "stats": records}
    cache.write_text(json.dumps(row))
    return row


def rank(row, key):
    scores = [v[key] for v in row["stats"]]
    best = row["stats"][int(np.argmax(scores))]
    # Subtract typical changes in this take. This favors an isolated flash
    # over continuous rain. Raw scores are retained in the JSON.
    return float(max(scores) - np.median(scores)), row["file"], best


def proof(path, mark, label):
    x, y = mark["color_xy" if label == "color" else "xy"]
    cap = open_clip(path)
    try:
        n = mark["frame"]
        cap.set(cv2.CAP_PROP_POS_FRAMES, n - 1)
        row = []
        for i in (n - 1, n, n + 1):
            ok, frame = cap.read()
            if not ok:
                raise ValueError((path, i))
            h, w = frame.shape[:2]
            # 40 x 32 pixels at the analysis scale, shown at high magnification.
            x0, y0 = min(184, max(0, x - 20)), min(94, max(0, y - 16))
            if i == n:
                scene = cv2.resize(frame, (320, 180), interpolation=cv2.INTER_AREA)
                cv2.rectangle(
                    scene,
                    (int(x0 * 320 / 224), int(y0 * 180 / 126)),
                    (int((x0 + 40) * 320 / 224), int((y0 + 32) * 180 / 126)),
                    (60, 220, 255),
                    1,
                )
            crop = frame[
                int(y0 * h / 126) : int((y0 + 32) * h / 126),
                int(x0 * w / 224) : int((x0 + 40) * w / 224),
            ]
            row.append(cv2.resize(crop, (225, 180), interpolation=cv2.INTER_CUBIC))
    finally:
        cap.release()
    strip = cv2.hconcat([scene, *row])
    strip = cv2.copyMakeBorder(strip, 0, 24, 0, 0, cv2.BORDER_CONSTANT)
    desc = f"{path.stem}   {label}    Frames {n - 1}, {n}, {n + 1}    Patch {mark['patch']:.1f}    Color {mark['color']:.1f}    Area {mark['pulse']:.2f}%    Flow {mark['jump']:.2f}"
    cv2.putText(strip, desc, (5, 197), 0, 0.48, (245, 245, 245), 1, cv2.LINE_AA)
    return strip


def main():
    p = argparse.ArgumentParser()
    p.add_argument("stage", choices=["wan", "acting", "prints"])
    p.add_argument("prefixes", nargs="*")
    p.add_argument("--available", action="store_true", help="allow unfinished reels")
    p.add_argument("--count", type=int, default=12, help="pictures per diagnostic")
    p.add_argument(
        "--metric", choices=["patch", "color", "pulse", "jump", "all"], default="all"
    )
    args = p.parse_args()
    root = studio / args.stage
    out = studio / "qc" / "transients" / args.stage
    out.mkdir(exist_ok=True, parents=True)
    if args.stage == "wan":
        names = list(json.loads(Path("film/reels.json").read_text()))
    elif args.stage == "acting":
        names = [s.source for s in shots() if s.mode == "dialogue"]
    else:
        names = [s.name for s in shots()]
    if args.prefixes:
        names = [k for k in names if k.startswith(tuple(args.prefixes))]
    paths = {k: root / (k + ".mp4") for k in names}
    if args.available:
        paths = {k: path for k, path in paths.items() if path.is_file()}
    if not paths:
        p.error("No complete takes for this selection.")
    with ThreadPoolExecutor(2) as workers:
        data = list(workers.map(lambda path: inspect(path, out), paths.values()))
    print(
        f"{len(data)} of {len(names)} selected takes, {sum(len(r['stats']) for r in data)} interior exposures."
    )
    for key in (
        ["patch", "color", "pulse", "jump"] if args.metric == "all" else [args.metric]
    ):
        rows = sorted((rank(row, key) for row in data), reverse=True)
        print(
            key,
            ", ".join(f"{k}@{r['frame']} {r[key]:.2f}" for _, k, r in rows[:8]),
            flush=True,
        )
        for i in range(0, min(len(rows), args.count), 5):
            items = rows[i : min(i + 5, args.count)]
            strips = [proof(paths[k], r, key) for _, k, r in items]
            dest = out / f"{key}-{i // 5}.jpg"
            assert cv2.imwrite(
                str(dest), cv2.vconcat(strips), [cv2.IMWRITE_JPEG_QUALITY, 93]
            )


if __name__ == "__main__":
    main()
