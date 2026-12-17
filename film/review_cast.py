"""Make an eye-line and motion contact sheet of each manually framed performer.

These measurements prioritize cuts for inspection. An uneven blink, a glance or
a quick turn can all be intentional. The face mesh is sampled only in the fixed
cast crop, never on members of a crowd or on material outside this production.
"""

import argparse
import hashlib
import json

import cv2
import numpy as np
from edit_list import performance, studio
from review_speech import landmarks, load
from texture import LIDS, OUTER, base_matte, camera_transform, take_matte


def metrics(pts):
    """Measure both lids perpendicular to the line between the eye corners."""
    horizontal = pts[263] - pts[33]
    size = float(np.linalg.norm(horizontal))
    if not 65 < size < 320:
        raise ValueError(
            f"Check the fixed camera crop ({size:.1f} pixels between eyes)"
        )
    ortho = np.array([-horizontal[1], horizontal[0]]) / size

    def opening(upper, lower, a, b):
        return float(
            np.dot(pts[lower] - pts[upper], ortho) / np.linalg.norm(pts[b] - pts[a])
        )

    return [
        opening(159, 145, 33, 133),
        opening(386, 374, 362, 263),
        opening(13, 14, 33, 263),
        *map(float, pts[168]),
        size,
    ]


def rank(data):
    a = np.array(data)
    eyes = a[:, :2]
    scale = np.maximum(np.percentile(eyes, 80, axis=0), 0.10)
    norm = eyes / scale
    closed = np.clip(norm.mean(axis=1), 0, 1) < 0.43
    run = np.diff(np.flatnonzero(np.r_[True, ~closed, True])) - 1
    symmetry = np.abs(norm[:, 0] - norm[:, 1])
    moves = np.linalg.norm(np.diff(a[:, 3:5], axis=0), axis=1) / a[1:, 5]
    worst = int(symmetry.argmax())
    mouth = np.abs(np.diff(a[:, 2]))
    return {
        "openness": [round(float(v), 3) for v in scale],
        "longestClosure": int(run.max()),
        "blinkAt": int(np.argmin(norm.mean(axis=1))),
        "asymmetry": round(float(symmetry[worst]), 3),
        "asymmetryAt": worst,
        "headStep": round(float(moves.max()), 4),
        "headAt": 1 + int(moves.argmax()),
        "lipStep": round(float(mouth.max()), 4),
        "lipAt": 1 + int(mouth.argmax()),
        "widest": round(float(a[:, 2].max()), 4),
        "widestAt": int(a[:, 2].argmax()),
    }


def crop(frame, info, mouth):
    x, y, size = info[3:]
    side = 1.48 * size
    cy = y + (0.815 if mouth else 0.04) * size
    cut = cv2.getRectSubPix(frame, (round(side), round(side * 0.33)), (x, cy))
    return cv2.resize(cut, (190, 63), interpolation=cv2.INTER_AREA)


def inspect_matte(poses, width, height):
    """Measure coverage back in the camera frame, after resampling."""
    matrix = camera_transform(width, height)

    def check(mask):
        alpha = cv2.warpAffine(mask, matrix[:2], (width, height))

        def at(ids):
            x, y = np.rint(poses[:, ids]).astype("int32").transpose(2, 0, 1)
            return alpha[y, x]

        return round(float(at(OUTER).min()), 5), round(float(at(LIDS).max()), 5)

    before = check(base_matte())
    lip, eye = check(take_matte(poses, matrix))
    if lip < 0.995 or eye > 0:
        raise ValueError(f"Review lip and lid coverage {lip} {eye}")
    return {
        "frames": len(poses),
        "lipWeight": lip,
        "eyeWeight": eye,
        "uncorrected": before,
    }


def take(session, i, j, stage, output, explicit):
    name = f"{i:02}-{j}"
    roll, length = performance(i, j)
    path = studio / stage / ((roll if stage == "wan" else "take-" + name) + ".mp4")
    if not path.exists():
        if explicit:
            raise FileNotFoundError(path)
        return
    cache = output / (name + ".json")
    with path.open("rb") as f:
        digest = hashlib.file_digest(f, "sha256").hexdigest()
    sheet = output / (name + ".jpg")
    if cache.exists() and sheet.exists():
        record = json.loads(cache.read_text())
        if record.get("sha256") == digest and (
            stage != "wan" or "matte" in record["metrics"]
        ):
            return record["metrics"]
    count = (length * 25 + 29) // 30
    cam = cv2.VideoCapture(str(path), cv2.CAP_FFMPEG, [cv2.CAP_PROP_N_THREADS, 2])
    frames = []
    info = []
    poses = []
    try:
        for n in range(count):
            ok, frame = cam.read()
            assert ok, (name, n)
            pose = landmarks(session, frame, 0.5, 1.0)
            poses.append(pose)
            row = metrics(pose)
            frames.append((crop(frame, row, False), crop(frame, row, True)))
            info.append(row)
    finally:
        cam.release()
    sample = rank(info)
    if stage == "wan":
        sample["matte"] = inspect_matte(np.stack(poses), frame.shape[1], frame.shape[0])
    marks = ("asymmetryAt", "headAt", "widestAt" if stage == "wan" else "lipAt")
    rows = []
    for num, key in enumerate(marks):
        pos = sample[key]
        start = max(0, min(len(frames) - 5, pos - 2))
        strip = cv2.hconcat([f[int(num == 2)] for f in frames[start : start + 5]])
        strip = cv2.copyMakeBorder(strip, 0, 21, 0, 0, cv2.BORDER_CONSTANT)
        cv2.putText(
            strip,
            f"{name}  {key} {pos}    {start} to {start + 4}",
            (8, 78),
            0,
            0.49,
            (197, 226, 246),
            1,
            cv2.LINE_AA,
        )
        rows.append(strip)
    assert cv2.imwrite(str(sheet), cv2.vconcat(rows), [cv2.IMWRITE_JPEG_QUALITY, 93])
    cache.write_text(
        json.dumps(
            {"metrics": sample, "sha256": digest, "motion": np.round(info, 5).tolist()},
            allow_nan=False,
        )
    )
    return sample


def main():
    a = argparse.ArgumentParser()
    a.add_argument("stage", choices=["acting", "wan"])
    a.add_argument("takes", nargs="*")
    a.add_argument("--available", action="store_true")
    args = a.parse_args()
    root = studio / "qc" / "cast" / args.stage
    root.mkdir(exist_ok=True, parents=True)
    cv2.setNumThreads(2)
    session = load()
    records = {}
    for k in args.takes or [f"{i:02}-{j}" for i in range(11) for j in (0, 1, 5, 6)]:
        line = take(
            session, *map(int, k.split("-")), args.stage, root, not args.available
        )
        if line:
            records[k] = line
    assert records
    print(len(records), "shots")
    if args.stage == "wan":
        masks = [line["matte"] for line in records.values()]
        print(
            "Matte",
            sum(m["frames"] for m in masks),
            "exposures. Minimum lip weight",
            min(m["lipWeight"] for m in masks),
            "maximum eye weight",
            max(m["eyeWeight"] for m in masks),
        )
    for col in ["asymmetry", "longestClosure", "headStep", "lipStep", "widest"]:
        highest = sorted(records, key=lambda k: -records[k][col])[:8]
        print(col, " ".join(f"{k}={records[k][col]}" for k in highest))


if __name__ == "__main__":
    main()
