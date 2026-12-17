"""Measure visible state changes in the delivered films against the cue sheet.

Use the final 16:9 screen, away from titles and captions. The meter tracks
the light in a patch, not a single pixel or an uncompressed source frame.
This checks the image. Audio timing is checked separately in verify.py
and by the ending exporter.
"""

import sys
import wave
from pathlib import Path

import cv2
import numpy as np
from edit_list import chapter, ending, timeline
from recordings import recording


def images(name, start, count):
    path = Path("public/films") / (name + ".mp4")
    movie = cv2.VideoCapture(str(path))
    try:
        assert movie.isOpened(), path
        if start:
            assert movie.set(cv2.CAP_PROP_POS_FRAMES, start)
        for index in range(count):
            ok, frame = movie.read()
            assert ok, (path, start + index)
            assert frame.shape[:2] == (1080, 1920)
            yield frame
    finally:
        movie.release()


def meter(name, start, count, centers, plane, radius=0.018):
    levels = []
    for frame in images(name, start, count):
        h, w = frame.shape[:2]
        size = round(radius * w)
        patches = []
        for cx, cy in centers:
            x, y = round(cx * w), round(cy * h)
            roi = frame[y - size : y + size, x - size : x + size, plane]
            patches.append(roi.mean())
        levels.append(patches)
    return np.array(levels).T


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


def engines(frame):
    """Count blue exhaust cores above the horizon. Do not assume two ROIs."""
    small = cv2.resize(frame, (960, 540), interpolation=cv2.INTER_AREA)
    b, g, _ = cv2.split(small[:368].astype(np.float32))
    # Suppress the green aurora, faint stars and the blue reflections
    # on the hulls without using the predicted trajectories.
    signal = np.minimum(b - 122, b - g - 18)
    bright = (cv2.GaussianBlur(signal, (3, 3), 0.7) > 0).astype("uint8")
    _, _, stats, centers = cv2.connectedComponentsWithStats(bright)
    pts = centers[1:][stats[1:, cv2.CC_STAT_AREA] >= 24]
    return pts[np.argsort(pts[:, 0])]


def formation():
    key, shots, _, _ = ending(2, "clear")
    for shot in shots:
        tracks = []
        for n, frame in enumerate(images(key, shot.start, shot.frames)):
            positions = engines(frame)
            assert len(positions) == 2, (key, shot.name, n, positions)
            tracks.append(positions)
        tracks = np.stack(tracks)
        closest = np.min(tracks[:, 1, 0] - tracks[:, 0, 0])
        jump = np.max(np.linalg.norm(np.diff(tracks, axis=0), axis=2))
        print(
            shot.name,
            "two engine cores in",
            shot.frames,
            "frames. Closest",
            round(closest, 1),
            "largest step",
            round(jump, 1),
        )
        assert closest > 120 and jump < 14, (shot.name, closest, jump)


def ring(frame):
    """Check for a single full, narrow green band inside the glass."""
    # Inspect the complete optical instrument, excluding the text panel.
    small = cv2.resize(frame, (960, 540), interpolation=cv2.INTER_AREA)
    b, g, r = cv2.split(small[:, 400:].astype(np.float32))
    y, x = np.nonzero(g - np.maximum(b, r) > 23)
    if len(x) < 400:
        return False
    pts = np.column_stack((x, y)).astype(np.float32)
    (cx, cy), _, _ = cv2.fitEllipse(pts)
    distance = np.hypot(x - cx, y - cy)
    radius = np.median(distance)
    if not (67 < radius < 85 and 236 < cx < 302 and 190 < cy < 278):
        return False
    # Allow a slightly brighter, wider spot at the source. A streak or a
    # second ring violates the radial bound. Missing arcs fail coverage.
    if np.mean(np.abs(distance - radius) > 11) > 0.01:
        return False
    counts, _ = np.histogram(np.arctan2(y - cy, x - cx), bins=24, range=(-np.pi, np.pi))
    return bool(counts.min() >= 3)


def field():
    event = next(e for e in timeline[6]["events"] if e["slot"] == 5)
    insert = next(s for s in chapter(6, 5) if s.source == 97)
    start = event["start"] + insert.start
    assert start + insert.frames == timeline[6]["frames"]
    # The closing fade attenuates the green band below the detector's
    # color threshold. Check geometry at full exposure and independently
    # verify the complete fade, including its final black frame.
    full = insert.frames - 18
    fade = []
    for n, frame in enumerate(images("last-light-06", start, insert.frames)):
        if n < full:
            assert ring(frame), ("field apparatus", n)
        if n >= full - 1:
            fade.append(float(frame.mean()))
    assert len(fade) == 19 and fade[0] > 10 and fade[-1] < 0.5, fade
    assert np.all(np.diff(fade) < 0), fade
    print(
        "Continuous circular trace in", full, "full exposures and clean 18-frame fade"
    )


def endings():
    formation()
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


def call():
    """Check both bright intervals against the unscored radio recording."""
    event = next(e for e in timeline[7]["events"] if e["slot"] == 6)
    insert = next(s for s in chapter(7, 6) if s.source == 106)
    with wave.open(str(recording("07-6")), "rb") as f:
        assert (f.getframerate(), f.getnchannels(), f.getsampwidth()) == (24000, 1, 2)
        offset = (event["start"] + insert.start - event["voice"]) * 800
        f.setpos(offset)
        samples = np.frombuffer(f.readframes(800 * insert.frames), "<i2").astype(float)
    a = np.zeros(800 * insert.frames)
    a[: len(samples)] = samples
    audible = (np.mean(a.reshape(-1, 800) ** 2, axis=1) > 160**2).astype("uint8")
    # Bridge a short unvoiced consonant, keeping the break before the question.
    active = cv2.morphologyEx(
        audible[:, None], cv2.MORPH_CLOSE, np.ones((5, 1), "uint8")
    )[:, 0]
    (light,) = meter(
        "last-light-07",
        event["start"] + insert.start,
        insert.frames,
        [(0.495, 0.862)],
        2,
        0.026,
    )
    bright = light > 0.5 * (light.max() + light.min())
    assert light.max() - light.min() > 90, (light.min(), light.max())

    # The insert begins on the tail of the previous word, during lamp decay.
    def changes(signal):
        return np.flatnonzero(signal[8:] != signal[7:-1]) + 8

    sound, lamp = changes(active), changes(bright)
    print("receiver voice", sound.tolist(), "light", lamp.tolist())
    assert len(sound) == len(lamp) == 4 and np.max(np.abs(sound - lamp)) <= 3
    assert not bright[7] and not bright[-1]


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
    wide = next(s for s in chapter(9, 6) if s.source == 21)
    event = next(e for e in timeline[9]["events"] if e["slot"] == 6)
    for index, pic in enumerate(
        images("last-light-09", event["start"] + wide.start, wide.frames)
    ):
        points = lamps(pic)
        assert len(points) == 40, (index, len(points))
        # A missing lamp must not be balanced by another row with nine.
        rows = points[np.argsort(points[:, 1])].reshape(5, 8, 2)
        assert np.max(np.ptp(rows[:, :, 1], axis=1)) < 24, index
        assert np.min(np.diff(np.sort(rows[:, :, 0], axis=1), axis=1)) > 27, index
    print("forty lamps in each of", wide.frames, "frames")


if __name__ == "__main__":
    endings()
    if "--endings" not in sys.argv:
        corridor()
        field()
        call()
        passengers()
