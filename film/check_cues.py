"""Measure visible state changes in the delivered films against the cue sheet.

Use the final 16:9 screen, away from titles and captions. The meter tracks
the light in a patch, not a single pixel or an uncompressed source frame.
This checks the image. Audio timing is checked separately in verify.py
and by the ending exporter.
"""

import sys
from pathlib import Path

import cv2
import numpy as np
from edit_list import chapter, timeline


def meter(name, start, count, centers, plane, radius=0.018):
    path = Path("public/films") / (name + ".mp4")
    movie = cv2.VideoCapture(str(path))
    try:
        assert movie.isOpened(), path
        if start:
            assert movie.set(cv2.CAP_PROP_POS_FRAMES, start)
        levels = []
        for index in range(count):
            ok, frame = movie.read()
            assert ok, (path, start + index)
            h, w = frame.shape[:2]
            assert (w, h) == (1920, 1080)
            size = round(radius * w)
            patches = []
            for cx, cy in centers:
                x, y = round(cx * w), round(cy * h)
                roi = frame[y - size : y + size, x - size : x + size, plane]
                patches.append(roi.mean())
            levels.append(patches)
        return np.array(levels).T
    finally:
        movie.release()


def edges(name, tracks, frames, sign, minimum, tolerance=3):
    """Find the steepest rise or fall across three exposures per lamp."""
    assert len(tracks) == len(frames)
    out = []
    for line, expected in zip(tracks, frames):
        d = (line[3:] - line[:-3]) * sign
        index = int(d.argmax())
        edge = index + 1.5
        out.append(edge)
        assert abs(edge - expected) <= tolerance and d[index] >= minimum, (
            name,
            edge,
            expected,
            d[index],
        )
    print(name, "transition frames", out)


def endings():
    clock = meter(
        "end-05-clear", 0, 51, [(0.175, 0.33), (0.50, 0.34), (0.816, 0.35)], 1
    )
    edges("clock", clock, [24 * (0.11 + i * 0.52) for i in range(3)], 1, 22)
    # A detector can stay lit for multiple exposures. Require a single
    # distinct bright interval, with the reflected light back down by the end.
    (pulse,) = meter("end-08-clear", 0, 54, [(0.782, 0.52)], 0, 0.022)
    edges("receiver", [pulse], [24 * 0.38], 1, 50)
    half = (pulse.max() + pulse.min()) / 2
    lit = np.where(pulse >= half)[0]
    assert len(lit) > 2 and lit[0] > 3 and lit[-1] < 24 and np.diff(lit).max() == 1, lit
    print("receiver bright interval", int(lit[0]), int(lit[-1]))
    grid = meter("end-09-hold", 0, 39, [(0.785, 0.64), (0.908, 0.693)], 1)
    edges("passengers", grid, [24 * 0.55, 24 * 0.93], -1, 38)


def corridor():
    event = next(e for e in timeline[0]["events"] if e["slot"] == 6)
    insert = next(s for s in chapter(0, 6) if s.source == 108)
    tracks = meter(
        "last-light-00",
        event["start"] + insert.start,
        insert.frames,
        [(0.5, 0.242), (0.643, 0.054), (0.138, 0.40), (0.631, 0.365)],
        2,
    )
    edges("corridor", tracks[:3], [35, 47, 58], -1, 27, 5)
    # A fourth emergency light at the door remains visible after the line.
    assert tracks[3, -20:].mean() > 2.0 * tracks[2, -20:].mean(), tracks[:, -20:].mean(
        1
    )


def lamps(frame):
    """Find distinct blue-green lamps using the color of the emitted light.

    The panel can move in the picture. Do not impose forty sampling
    positions, as this would miss an extra lamp or count a reflection.
    """
    small = cv2.resize(frame, (960, 540), interpolation=cv2.INTER_AREA)
    b, g, r = cv2.split(small.astype(np.float32))
    energy = np.minimum(g, b) - 0.67 * r
    energy = cv2.GaussianBlur(energy, (15, 15), 3)
    bright = ((energy > max(50, np.percentile(energy, 99.9) * 0.54)) * 255).astype(
        "uint8"
    )
    _, _, stats, centers = cv2.connectedComponentsWithStats(bright)
    return np.array(
        [
            xy
            for xy, (_, _, w, h, area) in zip(centers[1:], stats[1:])
            if area > 72 and w > 8 and h > 6
        ]
    )


def passengers():
    event = next(e for e in timeline[9]["events"] if e["slot"] == 0)
    close = next(s for s in chapter(9, 0) if s.source == 136)
    (energy,) = meter(
        "last-light-09",
        event["start"] + close.start,
        close.frames,
        [(0.45, 0.56)],
        1,
        0.038,
    )
    first, last = energy[:24].mean(), energy[-24:].mean()
    print("front lamp, green channel", round(first, 1), round(last, 1))
    assert 0.22 * first < last < 0.70 * first
    wide = next(s for s in chapter(9, 7) if s.source == 21)
    event = next(e for e in timeline[9]["events"] if e["slot"] == 7)
    movie = cv2.VideoCapture("public/films/last-light-09.mp4")
    try:
        assert movie.set(cv2.CAP_PROP_POS_FRAMES, event["start"] + wide.start)
        for index in range(wide.frames):
            ok, pic = movie.read()
            assert ok
            points = lamps(pic)
            assert len(points) == 40, (index, len(points))
            # Assess spacing as well as count. A row with one lamp
            # missing must not be balanced by another row with nine.
            rows = points[np.argsort(points[:, 1])].reshape(5, 8, 2)
            assert np.max(np.ptp(rows[:, :, 1], axis=1)) < 24, index
            assert np.min(np.diff(np.sort(rows[:, :, 0], axis=1), axis=1)) > 27, index
        print("forty lamps in each of", wide.frames, "frames")
    finally:
        movie.release()


if __name__ == "__main__":
    endings()
    if "--endings" not in sys.argv:
        corridor()
        passengers()
