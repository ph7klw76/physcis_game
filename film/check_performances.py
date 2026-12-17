"""Compare performances in the delivered MP4s with the underlying generated takes.
This checks for a stuck image, collapsed dynamics, off-by-one chapter or incorrect
take. It is not a perceptual score of naturalness or phoneme accuracy.
"""

import hashlib
import json
from pathlib import Path

import av
import numpy as np
from edit_list import framing, performance, studio

events = json.loads(Path("film/timeline.json").read_text(encoding="utf8"))


def luminance(frame, width, height):
    return frame.reformat(width, height, format="gray").to_ndarray().astype(np.float32)


def inspect(i, film):
    metrics = []
    key = film["id"]
    video = f"public/films/{key}.mp4"
    with open(video, "rb") as f:
        digest = hashlib.file_digest(f, "sha256").hexdigest()
    with av.open(video) as published:
        for chapter, ev in enumerate(film["events"], 1):
            j = ev["slot"]
            if j not in (0, 1, 5, 6):
                continue
            clip = studio / "acting" / f"take-{i:02}-{j}.mp4"
            with av.open(str(clip)) as take:
                head = ev["start"]
                samples = ev["samples"]
                _, visible = performance(i, j)
                assert take.streams.video[0].frames - (25 * visible + 29) // 30 in (
                    4,
                    5,
                )
                # Compare the speaking portion of the 25 Hz source against
                # the published 30 Hz result. Exclude handles and the cut.
                first = ev["voice"] - head + 3
                last = min(visible - 3, ev["voice"] - head + samples // 800 - 6)
                left, _, width, _, factor, cx, _ = framing(i, j)
                center = round((left + width / 2 + (0.5 - cx) * 1280 * factor) / 4)
                positions = list(range(first, last, 3))
                assert len(positions) > 14
                published.seek(round(head * 1e6 / 30))
                expected = {
                    round((head + p) / 30, 3): int((p * 25 + 15) // 30)
                    for p in positions
                }
                generated = {}
                for k, source in enumerate(take.decode(video=0)):
                    if k in expected.values():
                        # Map the actor's mouth region into final delivery space.
                        side = round(160 * factor)
                        small = luminance(source, 2 * side, round(180 * factor))
                        top = small.shape[0] // 2
                        generated[k] = small[top - 1 : top + 19, side - 20 : side + 20]
                    if k >= max(expected.values()):
                        break
                measured = []
                for rendered in published.decode(video=0):
                    t = round(rendered.time, 3)
                    if t in expected:
                        x = center
                        patch = luminance(rendered, 320, 180)[89:109, x - 20 : x + 20]
                        measured.append(patch)
                    if t >= max(expected):
                        break
                assert len(measured) == len(positions)
                predicted = np.array([generated[k] for k in expected.values()])
                measured = np.array(measured)

                def change(arr):
                    return np.abs(np.diff(arr, axis=0)).mean(axis=(1, 2))

                a, b = change(measured), change(predicted)
                corr = float(np.corrcoef(a, b)[0, 1])
                assert corr > 0.65 and float(a.mean()) > 1.0, (
                    key,
                    j,
                    corr,
                    float(a.mean()),
                )
                metrics.append(
                    {
                        "film": key,
                        "sha256": digest,
                        "chapter": chapter,
                        "samples": len(positions),
                        "motionCorrelation": round(corr, 4),
                        "meanMouthChange": round(float(a.mean()), 2),
                    }
                )
                print(
                    key,
                    j,
                    len(positions),
                    round(corr, 3),
                    round(float(a.mean()), 1),
                    flush=True,
                )
    assert len(metrics) == 4
    return metrics


if __name__ == "__main__":
    metrics = [r for i, film in enumerate(events) for r in inspect(i, film)]
    assert len(metrics) == 44
    Path("film/performances.json").write_text(
        json.dumps(metrics, indent=2) + "\n", encoding="utf8"
    )
