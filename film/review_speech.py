"""Review mouth motion against the dry dialogue. Run in the cast environment.

The artist framed every actor by hand. We make one fixed square crop of the
designated actor, then sample the existing face mesh on CPU. No person search.
A vowel often coincides with a wider opening, but some consonants are loud
with a nearly closed mouth. This is a timing diagnostic, not a phoneme test.
Compare the whole ensemble with deliberately displaced or mismatched sound.
Review the individual outliers by eye and ear before changing a performance.
"""

import argparse
import hashlib
import json
import wave
from pathlib import Path

import cv2
import numpy as np
import onnxruntime as ort
from articulation import groups
from edit_list import framing, performance, studio, timeline
from recordings import recording


def load():
    model = "ditto_onnx/face_mesh.onnx"
    network = Path("../actor") / model
    pinned = json.loads(Path("film/models.json").read_text())[model]
    assert hashlib.sha256(network.read_bytes()).hexdigest() == pinned
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 2
    opts.inter_op_num_threads = 1
    opts.log_severity_level = 3
    return ort.InferenceSession(
        str(network), sess_options=opts, providers=["CPUExecutionProvider"]
    )


def landmarks(session, frame, cx, scale):
    h, w = frame.shape[:2]
    side = round(0.84 * h * scale)
    x = int(cx * w - side / 2)
    y = max(0, round(h * (0.5 - 0.096 * scale) - side / 2))
    region = frame[y : y + side, x : x + side]
    assert region.shape[:2] == (side, side)
    roi = cv2.resize(region, (256, 256), interpolation=cv2.INTER_AREA)
    tensor = cv2.cvtColor(roi, cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0
    (mesh,) = session.run(["Identity"], {"input": tensor[None]})
    return mesh.reshape(-1, 3)[:, :2] * (side / 256.0) + np.array([x, y])


def mouth(session, frame, cx, scale):
    pts = landmarks(session, frame, cx, scale)
    # Use the distance between outer eye corners as the unit of length.
    across = pts[263] - pts[33]
    norm = np.linalg.norm(across)
    normal = np.array([-across[1], across[0]]) / norm
    return float(np.dot(pts[14] - pts[13], normal) / norm)


def audio(path, delay, n, hz):
    with wave.open(str(path), "rb") as f:
        assert f.getframerate() == 24000 and f.getnchannels() == 1
        signal = (
            np.frombuffer(f.readframes(f.getnframes()), "<i2").astype(float) / 32768
        )
    stride = 24000 // hz
    sound = np.pad(signal, (delay * 800, n * stride))[: n * stride]
    energy = np.sqrt((sound.reshape(n, stride) ** 2).mean(axis=1))
    return np.minimum(np.sqrt(energy / np.percentile(energy, 85)), 1.3)


def measure(session, i, slot, source):
    key = f"{i:02}-{slot}"
    _, n = performance(i, slot)
    row = timeline[i]
    ev = next(e for e in row["events"] if e["slot"] == slot)
    if source:
        clip = studio / "acting" / ("take-" + key + ".mp4")
        hz = 25
        cx, scale = 0.5, 1
        first = 0
        n = int(n * 25 / 30)
    else:
        clip = Path("public/films") / (row["id"] + ".mp4")
        hz = 30
        left, _, width, _, scale, origin, _ = framing(i, slot)
        cx = (left + width / 2) / 1280 + (0.5 - origin) * scale
        first = ev["start"]
    movie = cv2.VideoCapture(str(clip))
    assert movie.isOpened() and movie.get(cv2.CAP_PROP_FPS) == hz, clip
    movie.set(cv2.CAP_PROP_POS_FRAMES, first)
    items = []
    for _ in range(n):
        ok, frame = movie.read()
        assert ok
        items.append(mouth(session, frame, cx, scale))
    movie.release()
    opening = np.array(items)
    voice = audio(recording(key), ev["voice"] - ev["start"], n, hz)
    return opening, voice


def closures(line, opening, hz):
    """Read the closest delivered exposures to the marked lip contacts.

    The measured separation is in units of the distance between outer
    eye corners. The peak is from the short interval around each target.
    A landmark model can err by several pixels. Review the crops as well.
    """
    out = []
    margin = round(hz * 0.16)
    for first, last in groups(line):
        a, b = round(first * hz / 25), round(last * hz / 25)
        assert 0 <= a <= b < len(opening), (line, a, b, len(opening))
        nearby = opening[max(0, a - margin) : b + 1 + margin]
        out.append(
            {
                "first": a,
                "last": b,
                "gap": round(float(np.min(opening[a : b + 1])), 4),
                "peak": round(float(np.max(nearby)), 4),
            }
        )
    return out


def review(series, hz):
    # Use the same central window for all clips, offsets and comparisons.
    # Skip the leading silence to avoid a spurious alignment at t=0.
    radius = round(0.28 * hz)
    start = max(radius, round(0.6 * hz))
    end = min(len(d[0]) for d in series.values()) - radius
    assert end - start >= 1.7 * hz
    result = []
    for key, (picture, voice) in series.items():

        def corr(lag, sound, picture=picture):
            return float(
                np.corrcoef(picture[start + lag : end + lag], sound[start:end])[0, 1]
            )

        profile = [corr(k, voice) for k in range(-radius, radius + 1)]
        others = [corr(0, v) for other, (_, v) in series.items() if other != key]
        span = np.diff(np.percentile(picture, [10, 95]))[0]
        jump = int(np.argmax(np.abs(np.diff(picture)))) + 1
        row = {
            "line": key,
            "contacts": closures(key, picture, hz),
            "motionRange": round(float(span), 4),
            "largestStepFrame": jump,
            "largestStep": round(abs(float(picture[jump] - picture[jump - 1])), 4),
            "sameLine": round(profile[radius], 4),
            "otherLines": round(float(np.mean(others)), 4),
            "lagScan": [round(x, 4) for x in profile],
        }
        print(
            key,
            row["motionRange"],
            row["largestStep"],
            row["sameLine"],
            row["otherLines"],
            flush=True,
        )
        result.append(row)
    mean = np.mean([r["lagScan"] for r in result], axis=0)
    return {
        "hz": hz,
        "first": start,
        "stop": end,
        "zero": radius,
        "peakLagFrames": int(np.argmax(mean)) - radius,
        "meanCorrelation": round(float(mean[radius]), 4),
        "meanMismatch": round(float(np.mean([r["otherLines"] for r in result])), 4),
        "lagScan": [round(float(n), 4) for n in mean],
        "shots": result,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--source", action="store_true", help="check the raw takes before printing"
    )
    parser.add_argument(
        "--out", type=Path, help="write the detailed record outside the web build"
    )
    parser.add_argument("takes", nargs="*", help="optional list such as 00-1 01-1")
    args = parser.parse_args()
    cv2.setNumThreads(2)
    session = load()
    names = args.takes or [f"{i:02}-{j}" for i in range(11) for j in (0, 1, 5, 6)]
    assert len(set(names)) >= 2
    series = {s: measure(session, *map(int, s.split("-")), args.source) for s in names}
    data = review(series, 25 if args.source else 30)
    cues = [
        (m["gap"], r["line"], m["first"]) for r in data["shots"] for m in r["contacts"]
    ]
    if cues:
        print(
            "Lip contacts",
            len(cues),
            "median gap",
            round(float(np.median([v[0] for v in cues])), 4),
        )
        print("Inspect largest gaps", sorted(cues, reverse=True)[:6])
    print({k: v for k, v in data.items() if k != "shots"})
    if args.out:
        args.out.write_text(
            json.dumps(data, indent=2, allow_nan=False) + "\n", encoding="utf8"
        )


if __name__ == "__main__":
    main()
