"""Scan a release without importing its render code or loading neural models.

A luma-change measurement can identify held frames, dark runs or implausible
single-frame jumps for inspection. It cannot establish that an image looks real.
Usage from project root:
    python film/continuity.py --reference ../finish/baseline
    python film/continuity.py
The optional old release has films/, timeline.json and the two check files.
"""

import argparse
import hashlib
import json
import statistics
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import cv2

cv2.setNumThreads(1)
root = Path("film")


def read(file):
    return json.loads(file.read_text(encoding="utf8"))


def digest(file):
    with file.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def diagnostics(deltas, spans):
    # delta[k] measures the transition from frame k to frame k+1.
    # Treat any near-hold between two moving frames as a possible skipped tick.
    count = quiet = stalls = longest = 0
    quiet_frames = []
    for a, b in spans:
        local = deltas[a:b]
        if len(local) < 3:
            raise ValueError((a, b))
        run = 0
        for n, d in enumerate(local):
            count += 1
            if d < 0.12:
                run += 1
                longest = max(longest, run)
                quiet += 1
                if 0 < n < len(local) - 1 and min(local[n - 1], local[n + 1]) > 0.5:
                    stalls += 1
                    quiet_frames.append(n + a + 1)
            else:
                run = 0
    assert count
    return dict(
        pairs=count, nearStill=quiet, isolated=stalls, longestRun=longest
    ), quiet_frames


def inspect(item):
    asset, path, timeline, notes = item
    key = asset["id"]
    src = path / (key + ".mp4")
    checksum = digest(src)
    assert checksum == asset["hashes"]["mp4"], key
    cap = cv2.VideoCapture(str(src), cv2.CAP_FFMPEG, [cv2.CAP_PROP_N_THREADS, 2])
    fps = cap.get(cv2.CAP_PROP_FPS)
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    assert total == asset["frames"], (key, total, asset["frames"])
    prev = None
    delta = []
    levels = []
    dark = []
    repeats = []
    for k in range(total):
        ok, bgr = cap.read()
        assert ok, (key, k)
        small = cv2.cvtColor(
            cv2.resize(bgr, (256, 144), interpolation=cv2.INTER_LINEAR),
            cv2.COLOR_BGR2GRAY,
        )
        levels.append(float(small.mean()))
        if small.max() < 18 or (small.mean() < 4 and small.std() < 5):
            dark.append(k)
        # Crop out the station ID, title belt and outer edges.
        mid = small[29:110, 32:218]
        if prev is not None:
            value = float(cv2.absdiff(mid, prev).mean())
            if value == 0:
                repeats.append(k)
            delta.append(value)
        prev = mid
    assert not cap.read()[0]
    cap.release()
    is_feature = key in timeline
    if is_feature:
        # Skip the intentional diagram holds, and trim fades and edit edges
        # symmetrically between the two releases.
        spans = [
            (row["start"] + 8, row["end"] - 6)
            for row in timeline[key]["events"]
            if row["slot"] in (0, 1, 5, 6, 7, 8)
        ]
    else:
        spans = [(3, total - 3)]
    stats, flag = diagnostics(delta, spans)
    # Seek bright or dark impulses (big change and immediate return).
    impulses = [
        k
        for k in range(1, total - 1)
        if abs(levels[k] - levels[k - 1]) > 20
        and abs(levels[k + 1] - levels[k]) > 20
        and abs(levels[k - 1] - levels[k + 1]) < 6
    ]
    internal = [k for k in dark if not (is_feature and k >= total - 18)]
    rec = dict(
        id=key,
        sha256=checksum,
        frames=total,
        hz=fps,
        **stats,
        internalBlack=len(internal),
        impulses=len(impulses),
    )
    if notes:
        notes.mkdir(parents=True, exist_ok=True)
        # Every large cut can be cross-checked against the editor's cut sheet.
        large = [
            k + 1
            for k, d in enumerate(delta)
            if d > max(15, 6 * statistics.median(delta))
        ]
        (notes / (key + ".json")).write_text(
            json.dumps(
                dict(
                    **rec,
                    isolatedPositions=flag,
                    exactPatchRepeats=repeats,
                    dark=dark,
                    brightOrDark=impulses,
                    largeChanges=large,
                    delta=[round(x, 4) for x in delta],
                )
            )
            + "\n"
        )
    print(
        key, total, stats, "black", len(internal), "impulses", len(impulses), flush=True
    )
    return rec


def report(rows):
    for group in ("last-light", "clear", "hold"):
        subset = [e for e in rows if group in e["id"]]
        stat = {
            k: sum(r[k] for r in subset)
            for k in (
                "frames",
                "pairs",
                "nearStill",
                "isolated",
                "internalBlack",
                "impulses",
            )
        }
        print(
            group, stat, "isolated %", round(100 * stat["isolated"] / stat["pairs"], 4)
        )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--reference", type=Path)
    parser.add_argument("--notes", type=Path)
    parser.add_argument("--workers", type=int, default=2)
    args = parser.parse_args()
    meta = args.reference or root
    media = (args.reference or Path("public")) / "films"
    items = read(meta / "checks.json") + read(meta / "outcome-checks.json")
    assert len({r["id"] for r in items}) == len(items) == 31
    timeline = {e["id"]: e for e in read(meta / "timeline.json")}
    with ThreadPoolExecutor(args.workers) as jobs:
        rows = list(
            jobs.map(
                inspect,
                [(e, media, timeline, args.notes) for e in items],
            )
        )
    report(rows)
    name = "continuity-before" if args.reference else "continuity"
    (root / (name + ".json")).write_text(
        json.dumps(rows, indent=2) + "\n", encoding="utf8"
    )
    if not args.reference:
        assert all(r["internalBlack"] == 0 and r["impulses"] == 0 for r in rows)
        assert all(r["isolated"] / r["pairs"] < 0.01 for r in rows)


if __name__ == "__main__":
    main()
