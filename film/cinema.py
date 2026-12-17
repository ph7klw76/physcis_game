"""Editable Cairo compositor for the nine chapters in each Last Light episode."""

import functools
import json
import os
import subprocess
import sys
import time
import wave
from math import cos, pi, sin
from pathlib import Path

import av
import cairo as ca
import numpy as np
from PIL import Image
from edit_list import chapter, framing
from camera_color import pixels as camera_pixels

root = Path("../renders")
out = Path("public/films")
episodes = json.loads(Path("film/story.json").read_text(encoding="utf8"))
timeline = json.loads(Path("film/timeline.json").read_text(encoding="utf8"))
sim = json.loads((root / "sweep.json").read_text(encoding="utf8"))
W, H = 1920, 1080
C = "72eaff"
G = "a5f9d9"
A = "f7bb76"
N = "07111f"
B = "15283e"
L = "b2cbe1"
white = "f7faff"
colors = [
    "ff7870",
    "ffd17a",
    "50eaff",
    "ffab5d",
    "ff756b",
    "e2aaff",
    "61ffbe",
    "a7acff",
    "d095ff",
    "81fff8",
    "ffdd9a",
]
questions = [
    "Which model survives?",
    "Does the ratio hold?",
    "Does speed matter?",
    "Which law fits at speed?",
    "Will the probe return?",
    "Can one period fit both?",
    "What changes sign?",
    "Do the speeds agree?",
    "Is the fraction possible?",
    "Sharp jump or crossover?",
    "Can one effect explain it?",
]
tips = [
    "Test where the forecasts split",
    "Double the separation again",
    "Compare equal pushes",
    "Save one faster run",
    "Check both sides of zero",
    "Compare the shift with noise",
    "Reverse the launch",
    "Track one wave crest",
    "Check the bounds from 0 to 1",
    "Look between your readings",
    "Reverse at a new radius",
]


def rgb(h):
    return tuple(int(h[i : i + 2], 16) / 255 for i in (0, 2, 4))


def ink(c, a=1):
    g.set_source_rgba(*rgb(c), max(0, min(a, 1)))


def box(x, y, w, h, c, a=1):
    ink(c, a)
    g.rectangle(x, y, w, h)
    g.fill()


def line(coords, c, w=1, a=1, fill=False):
    ink(c, a)
    g.set_line_width(w)
    g.move_to(*coords[0])
    for p in coords[1:]:
        g.line_to(*p)
    if fill:
        g.close_path()
        g.fill()
    else:
        g.stroke()


def circle(x, y, r, c, w=1, a=1, fill=False):
    ink(c, a)
    g.set_line_width(w)
    g.arc(x, y, max(r, 0.01), 0, 2 * pi)
    if fill:
        g.fill()
    else:
        g.stroke()


def text(s, x, y, size=22, c=white, bold=False, maxw=1130, alpha=1, mono=False):
    g.select_font_face(
        "Consolas" if mono else "Arial",
        ca.FONT_SLANT_NORMAL,
        ca.FONT_WEIGHT_BOLD if bold else ca.FONT_WEIGHT_NORMAL,
    )
    g.set_font_size(size)
    width = g.text_extents(s).x_advance
    if width > maxw:
        g.set_font_size(size * maxw / width)
    ink(c, alpha)
    g.move_to(x, y)
    g.show_text(s)


@functools.lru_cache(None)
def sweep(i, b):
    path = root / (root / f"monitor-{i}-{b}.txt").read_text()
    return path


def plot(i, t, u):
    data = sim[i - 1]
    ys = [p[2] for row in data["passes"] for p in row]
    lo, hi = min(ys), max(ys)
    text(data["y"][0] + "   " + data["y"][1], 696, 216, 23, C, True, 454)
    box(692, 240, 482, 235, N, 0.82)
    for n in range(5):
        y = 260 + n * 195 / 4
        line([(692, y), (1174, y)], C, 1, 0.23)
    text(f"{hi:.2g}", 622, 268, 23, L, True, 60, mono=True)
    text(f"{lo:.2g}", 622, 460, 23, L, True, 60, mono=True)
    text(f"{data['passes'][0][0][0]:g}", 693, 501, 22, L, True, 60, mono=True)
    text(f"{data['passes'][0][60][0]:g}", 1138, 501, 22, L, True, 55, mono=True)
    if lo < 0 < hi:
        zero = 455 + 195 * lo / (hi - lo)
        line([(692, zero), (1174, zero)], L, 1.6, 0.7)
        text("0", 1180, zero + 7, 21, L, True, mono=True)

    def marker(x, y, series):
        # Reuse both marker shapes in the legend for monochrome projectors.
        if series:
            box(x - 5, y - 5, 10, 10, A)
        else:
            circle(x, y, 5.8, C, 1, 1, True)

    for k, row in enumerate(data["passes"]):
        pts = [
            (
                706 + 452 * (x - row[0][0]) / (row[60][0] - row[0][0]),
                455 - 195 * (y - lo) / (hi - lo),
            )
            for x, z, y in row[:61]
        ]
        # Reveal the polyline continuously. A moving pen between two
        # existing samples does not add a new measured point.
        head = min(60, max(0, (u - 0.24 * k) * 96))
        n = int(head)
        visible = pts[: n + 1]
        if head > n:
            ax, ay = pts[n]
            bx, by = pts[n + 1]
            visible.append((ax + (bx - ax) * (head - n), ay + (by - ay) * (head - n)))
        line(visible, [C, A][k], 3.1)
        for x, y in pts[: n + 1 : 10]:
            marker(x, y, k)
        marker(706, 541 + 35 * k, k)
        text(
            f"{data['z'][0]}   {row[0][1]:g} {data['z'][1]}",
            727,
            549 + 35 * k,
            25,
            [C, A][k],
            True,
            465,
        )
    text(data["x"][0] + "   " + data["x"][1] + "   →", 771, 505, 22, L, True, 340)


def lab(i, b, t, u):
    data = sim[i - 1]
    idx = round(len(data["sweeps"][b]) * u)
    x, z, y = data["sweeps"][b][idx]
    text(
        "DEMO   /   " + ("SECOND PASS" if b else "FIRST PASS"),
        73,
        167,
        21,
        col,
        True,
        mono=True,
    )
    text(
        ("New fixed " + data["z"][0].lower())
        if b
        else ("Vary " + data["x"][0].lower()),
        70,
        234,
        48,
        white,
        True,
        392,
    )
    for r, (lbl, v) in enumerate(zip(["x", "z", "y"], [x, z, y])):
        label, unit = data[lbl]
        text(label, 75, 310 + r * 101, 26, L, True, 385)
        text(
            f"{v:.3g} " + unit,
            75,
            352 + r * 101,
            42,
            [C, A, G][r],
            True,
            357,
            mono=True,
        )
    box(480, 187, 734, 351, N, 0.84)
    for n in range(18):
        line([(500 + n * 40, 201), (500 + n * 40, 525)], C, 1, 0.11)
    for n in range(8):
        line([(494, 218 + n * 40), (1201, 218 + n * 40)], C, 1, 0.11)
    g.save()
    g.translate(499, 214)
    g.scale(2 / 3, 2 / 3)
    diagram = ca.ImageSurface.create_from_png(str(sweep(i, b) / f"{idx}.png"))
    g.set_source_surface(diagram)
    g.set_operator(ca.OPERATOR_ADD)
    g.paint()
    g.restore()
    text(
        [
            "Amber arrow   /   inward acceleration",
            "Blue   /   velocity      Amber   /   acceleration",
            "Blue   /   velocity      Amber   /   drag",
            "Amber arrow   /   radial force",
            "Release position   /   rest at center",
            "Blue   /   velocity      Amber   /   force",
            "Wave snapshots   /   equal elapsed time",
            "Wave amplitude    /    barrier in amber",
            "Mean spin   /   40 illustrative sites",
            "Blue   /   velocity      Amber   /   acceleration",
        ][i - 1],
        482,
        577,
        26,
        L,
        True,
        720,
    )


# The negative and dialogue have already been conformed at fractional
# source times. The editor consumes a different print frame for every tick.
@functools.lru_cache(5)
def still(name):
    return ca.ImageSurface.create_from_png(name)


class Reel:
    def __init__(self, i, j):
        self.shots = chapter(i, j)
        self.current = None
        self.stream = None
        if j == 7:
            event = next(a for a in tl["events"] if a["slot"] == 7)
            with wave.open(str(root / f"{i:02}-7.wav"), "rb") as src:
                samples = (
                    np.frombuffer(src.readframes(src.getnframes()), dtype="<i2").astype(
                        float
                    )
                    / 32768
                )
            pcm = np.zeros((event["end"] - event["start"]) * 800)
            start = (event["voice"] - event["start"]) * 800
            pcm[start : start + len(samples)] = samples
            self.volume = np.clip(
                np.sqrt(np.mean(pcm.reshape(-1, 800) ** 2, axis=1)) * 6, 0, 1
            )

    def close(self):
        if self.stream is not None:
            self.stream.close()

    def at(self, offset):
        if not self.current or offset >= self.current.stop:
            self.close()
            self.current = next(s for s in self.shots if s.start <= offset < s.stop)
            self.stream = av.open(str(self.current.path))
            v = self.stream.streams.video[0]
            assert (v.width, v.height, v.frames, v.average_rate) == (
                1920,
                1080,
                self.current.frames,
                30,
            )
            self.seq = self.stream.decode(video=0)
            self.idx = self.current.start - 1
        assert offset > self.idx
        while self.idx < offset:
            raw = next(self.seq)
            self.idx += 1
        data = camera_pixels(raw)
        self.pixels = data
        return ca.ImageSurface.create_for_data(
            data, ca.FORMAT_RGB24, raw.width, raw.height
        )


def fit(s, x, y, w, h, scale=1, cx=0.5, cy=0.5):
    sw, sh = s.get_width(), s.get_height()
    zoom = max(w / sw, h / sh) * scale
    g.save()
    g.rectangle(x, y, w, h)
    g.clip()
    g.translate(x + w / 2, y + h / 2)
    g.scale(zoom, zoom)
    g.translate(-cx * sw, -cy * sh)
    g.set_source_surface(s)
    g.get_source().set_filter(ca.FILTER_BILINEAR)
    g.paint()
    g.restore()


def shade(x0, y0, x1, y1, alpha=0.94):
    p = ca.LinearGradient(x0, y0, x1, y1)
    for stop, v in [(0, 1), (0.45, 0.78), (0.83, 0.18), (1, 0)]:
        p.add_color_stop_rgba(stop, *rgb("03090f"), alpha * v)
    g.set_source(p)
    g.paint()


def radio(t, x, y, s, live=True):
    box(x - 13, y - 28, 35 + min(490, len(s) * 12) + 9, 40, "040b10", 0.82)
    circle(x + 5, y - 7, 5, "ff7149" if live else G, 1, 0.86 + 0.12 * cos(t * 3), True)
    text(s, x + 23, y, 22, white, True, 490, mono=True)


def meter(x, y, count, fill):
    for k in range(count):
        box(x + k * 13, y, 9, 13, G if k < fill else "44505e", 0.95)


def sensor(i, t, level):
    shade(0, 0, 800, 0, 0.96)
    text("ATLAS", 69, 305, 66, white, True, 410)
    text(
        "FLIGHT COMPUTER    /    " + str(i).zfill(2),
        73,
        223,
        21,
        col,
        True,
        440,
        mono=True,
    )
    alert = [
        "EVACUATION",
        "TRACK LOST",
        "THRUST OVERRIDE",
        "FUEL WARNING",
        "DOCKING HOLD",
        "CLOCK MISMATCH",
        "NAVIGATION ERROR",
        "PACKET LOSS",
        "COUNTS DETECTED",
        "SIGNAL UNSTABLE",
        "ROUTE UNRESOLVED",
    ][i]
    text(alert, 74, 376, 36, col, True, 469)
    for k in range(61):
        height = 4 + level * (
            14 + 24 * abs(sin(t * 7 + k * 0.26) * cos(t * 2 - k * 1.46))
        )
        box(75 + 7 * k, 472 - height, 4, height * 2, col, 0.84)


def evidence(i, u, t):
    labels = [
        "MERIDIAN    /    LAST KNOWN CREW",
        "MARKER 01    /    LOST CONTACT",
        "SCOUT PAIR    /    IGNITION",
        "FORWARD CAMERA    /    LOW VISIBILITY",
        "RELAY    /    SIGNAL ACQUIRED",
        "RECORDER    /    CLOCK DRIFT",
        "PROBE    /    COURSE ERROR",
        "CONTACT    /    SIGNAL LOSS",
        "UPLINK    /    WEAK TRANSMISSION",
        "BEACON    /    RESTART",
        "AIRLOCK    /    40 RESCUED",
    ]
    shade(0, 720, 0, 335, 0.85)
    text(labels[i], 60, 486, 21, col, True, 820, mono=True)
    text(e["incident"], 57, 552, 51, white, True, 865)
    if i in (0, 9, 10):
        meter(60, 577, 40, 40 if i != 9 else int(40 * min(1, u * 1.6)))


def console():
    s = still("src/console.png")
    fit(s, 0, 0, 1280, 720)
    # Protect the narrow photographed metal bezel from the instrument overlay.
    g.translate(47, 54)
    g.scale(0.93, 0.85)


def briefing(i, j_now, u, t):
    text(
        f"UNIVERSE  {i:02}    /    " + e["world"].upper(),
        73,
        83,
        22,
        white,
        True,
        560,
        mono=True,
    )
    text(
        "SIMULATED EXAMPLE    /    SEPARATE SEED",
        692,
        83,
        23,
        col,
        True,
        520,
        mono=True,
    )
    box(73, 108, 1138, 1, L, 0.33)
    if j_now in [2, 3]:
        box(73, 108, 1138 * u, 2, col, 0.9)
    if j_now in [2, 3]:
        lab(i, j_now - 2, t, u)
    else:
        text("YOUR TEST", 74, 230, 22, col, True, mono=True)
        text(questions[i], 70, 308, 49, white, True, 509)
        text(tips[i], 73, 370, 29, L, False, 540)
        text("Predict   /   " + sim[i - 1]["y"][0], 74, 455, 30, G, True, 535)
        plot(i, t, u)


def training(j, u, t, take):
    k = j - 2
    text("DAWN    /    FLIGHT SCIENCE", 68, 84, 22, col, True, mono=True)
    box(68, 108, 1143, 1, L, 0.42)
    text(
        ["01    /    INVESTIGATE", "02    /    CONTROL", "03    /    CHALLENGE"][k],
        68,
        226,
        24,
        C,
        True,
        mono=True,
    )
    text(
        ["Ten crossings", "One change at a time", "Three forecasts"][k],
        66,
        307,
        60,
        white,
        True,
        533,
    )
    text(
        [
            "The laws change at each boundary.",
            "Repeat a reading. Save a test credit.",
            "Report uncertainty for each result.",
        ][k],
        68,
        368,
        28,
        white,
        False,
        533,
    )
    if j == 2:
        fit(take, 649, 151, 551, 332)
        text("RESCUE VESSEL    /    DAWN", 650, 527, 24, C, True, mono=True)
        for m in range(10):
            a = 1 if m <= u * 10 else 0.34
            text(f"{m + 1:02}", 70 + 52 * m, 464, 21, C, True, 40, a, True)
            box(70 + 52 * m, 485, 38, 6, C, a)
    elif j == 3:
        data = sim[0]
        idx = round(u * len(data["prologue"]))
        x, _, y = data["prologue"][idx]
        text("Example   /   Keep mass fixed", 68, 459, 27, G, True, 524)
        text("SOURCE MASS   /   2 kg", 652, 189, 24, C, True, 510, mono=True)
        g.save()
        g.translate(640, 202)
        g.scale(0.52, 0.52)
        diagram = ca.ImageSurface.create_from_png(str(sweep(1, 2) / f"{idx}.png"))
        g.set_source_surface(diagram)
        g.set_operator(ca.OPERATOR_ADD)
        g.paint()
        g.restore()
        text(f"{x:.2f} m     /     {y:.3g} m/s²", 653, 505, 30, G, True, 510, mono=True)
        text(
            "DEMONSTRATION    /    SEPARATE SEED", 653, 552, 19, C, True, 511, mono=True
        )
    else:
        text("Choose a test where models disagree.", 68, 456, 27, G, True, 537)
        for row, label in enumerate(["Model A", "Model B"]):
            y = 245 + row * 125
            text(label, 673, y, 24, [C, A][row], True)
            xx = 847 + row * 155 * min(1, u * 2.5)
            line([(xx - 42, y - 7), (xx + 42, y - 7)], [C, A][row], 4)
            circle(xx, y - 7, 9, [C, A][row], 1, 1, True)
        for k in range(3):
            box(668 + k * 180, 452, 160, 63, B)
            text(
                f"CASE  0{k + 1}",
                685 + k * 180,
                493,
                24,
                C if u * 4 > k else L,
                True,
                137,
                mono=True,
            )


def corner(q, width):
    # Keep the sunlight and the far side of the ship outside the title scrim.
    g.save()
    g.translate(82, 536)
    g.scale(width, 302)
    p = ca.RadialGradient(0, 0, 0, 0, 0, 1)
    for stop, alpha in ((0, 0.85), (0.38, 0.74), (0.64, 0.44), (0.89, 0.055), (1, 0)):
        p.add_color_stop_rgba(stop, *rgb("02080f"), q * alpha)
    g.set_source(p)
    g.paint()
    g.restore()


def title_card(q, portrait):
    if portrait:
        corner(q, 750)
    else:
        shade(0, 720, 0, 298, 0.87 * q)
    subtitle = (
        ("UNIVERSE   " + str(i).zfill(2) if i else "PROLOGUE")
        + "    /    "
        + e["phase"]
    )
    text(subtitle, 59, 445, 23, col, True, 430, q, True)
    text(e["title"], 54, 519, 67, white, True, 447 if portrait else 905, q)
    text(e["world"], 59, 569, 30, white, False, 495, q)
    box(60, 593, 171 * q, 3, col, q)


def lower_third(title, role, q):
    corner(q, 584)
    box(60, 468, 4, 83 * q, col, q)
    text(role, 83, 488, 22, col, True, 550, q, True)
    text(title, 80, 548, 51, white, True, 650, q)


def orders(q):
    shade(505, 0, 792, 0, 1)
    box(0, 0, 505, 720, "03090f")
    text(
        "FLIGHT ORDER    /    " + str(i or 1).zfill(2),
        61,
        146,
        24,
        col,
        True,
        mono=True,
    )
    text(e["goal"], 57, 224, 54, white, True, 511)
    box(61, 254, 148 * q, 3, col)
    if i:
        text("First test", 61, 328, 26, col, True)
        first_test = [
            "",
            "Double separation at fixed mass",
            "Compare speeds at fixed force",
            "Vary speed at fixed density",
            "Find opposite force signs at one gain",
            "Vary amplitude at fixed mass",
            "Reverse velocity at fixed charge",
            "Vary wavenumber at fixed tension",
            "Vary width at fixed energy",
            "Vary thermal energy at fixed bias",
            "Reverse velocity at fixed radius",
        ][i]
        text(first_test, 61, 375, 34, white, True, 517)
        text("Predict 3 values with uncertainty", 61, 459, 28, white, False, 508)
    else:
        text("Enter Universe 01   /   Altered Gravity", 61, 350, 31, white, True, 506)
        text("Hold mass fixed. Double the separation.", 61, 410, 27, L, False, 509)
    for k in range(10):
        box(61 + k * 46, 528, 36, 6, col if k < max(1, i) else "40536a")


def dateline(t, j, opener=False):
    # A log and a live transmission must not look interchangeable.
    if j == 6:
        kind = "DAWN   /   LENA" if i == 10 else "MERIDIAN   /   LENA"
        if i not in (0, 7, 9, 10):
            kind += "    /    LOG " + str(i + 14)
        radio(t, 66, 76, kind, i in (0, 7, 9, 10))
    elif j == 0:
        radio(
            t, 66, 76, "DAWN    /    " + ("CAPTAIN ELIAS" if opener else "FLIGHT DECK")
        )
    elif j == 1:
        radio(t, 66, 76, "RESCUE CONTROL")
    elif j == 7:
        radio(
            t,
            66,
            76,
            [
                "MERIDIAN    /    EVACUATE",
                "DAWN    /    HELMET 01",
                "THROTTLE    /    MANUAL",
                "DAWN    /    FORWARD",
                "CHANNEL    /    RELAY",
                "PERSONAL EFFECTS",
                "SCOUT    /    OPTICAL",
                "CONTROL    /    AUDIO",
                "UPLINK    /    RECEIVER",
                "BEACON    /    ARRAY",
                "DAWN    /    HOMEWARD",
            ][i],
        )


def draw(n, j, event, take):
    global g
    offset = n - event["start"]
    t = n / 30
    u = offset / (event["end"] - event["start"])
    frame = ca.ImageSurface(ca.FORMAT_RGB24, W, H)
    g = ca.Context(frame)
    g.scale(1.5, 1.5)
    image = take.at(offset) if take else None
    if j in (2, 3, 4):
        g.save()
        console()
        if i:
            briefing(i, j, u, t)
        else:
            training(j, u, t, image)
        g.restore()
    else:
        scene = take.current
        mode = scene.mode
        q = 1 - (1 - min(1, offset / 16)) ** 3
        if mode == "dialogue" or j == 5:
            fit(image, *framing(i, j))
        else:
            fit(image, 0, 0, 1280, 720)
        if j == 5:
            orders(q)
            if scene.source == 146:
                text("Earth from the ISS   /   NASA", 61, 582, 20, L, False, 414)
        elif mode in ("view", "dialogue"):
            opener = event["start"] == 0 and scene.start == 0
            dateline(t, j, opener)
            if scene.source == 18:
                box(53, 90, 364, 37, "040b10", 0.82)
                text(
                    "Aurora australis    /    NASA · ISS",
                    67,
                    116,
                    20,
                    white,
                    False,
                    340,
                )
            # Give the performance a quiet beat before the insert.
            q *= min(1.0, max(0.0, (scene.stop - offset - 9) / 16))
            if opener:
                title_card(q, mode == "dialogue")
            elif mode == "dialogue":
                if j == 6:
                    lower_third("Lena", "STATION SCIENTIST", q)
                elif j == 1:
                    lower_third("Dr. Mira Chen", "FLIGHT DIRECTOR", q)
                else:
                    lower_third("Elias", "CAPTAIN OF DAWN", q)
        elif mode == "incident":
            evidence(i, (offset - scene.start) / scene.frames, t)
        elif mode == "atlas":
            sensor(i, t, take.volume[offset])
    # No dip to black within a film. The original intro flashed on every cut.
    # The opening picture is already exposed when the browser becomes ready.
    if n >= tl["frames"] - 18:
        box(0, 0, 1280, 720, "000000", (n - tl["frames"] + 19) / 18)
    frame.flush()
    return frame


def background(i, j):
    return Reel(i, j) if chapter(i, j) else None


def encode(i, sample=False):
    name = tl["id"]
    base = root / name
    t0 = time.time()
    tmp = str(root / "preview.picture.mp4") if sample else str(base) + ".picture.mp4"
    movie = av.open(tmp, "w")
    stream = movie.add_stream("libx264", rate=30)
    stream.width = W
    stream.height = H
    stream.pix_fmt = "yuv420p"
    stream.options = {
        "preset": "veryfast",
        "crf": "18",
        "threads": "4",
        "x264-params": "colorprim=bt709:transfer=bt709:colormatrix=bt709:range=tv:keyint=45:vbv-maxrate=5300:vbv-bufsize=8000",
    }
    # The fine texture of the lamp panel and station competes with their
    # slow camera movements. Budget extra bits only within those two shots.
    if i == 9:
        zones = [
            f"{ev['start'] + shot.start},{ev['start'] + shot.stop - 1},q=24"
            for ev in tl["events"]
            for shot in chapter(i, ev["slot"])
            if shot.source in (21, 33)
        ]
        assert len(zones) == 2
        stream.options = {
            "preset": "veryfast",
            "crf": "21",
            "threads": "6",
            "x264-params": (
                "colorprim=bt709:transfer=bt709:colormatrix=bt709:range=tv:"
                "keyint=45:bframes=0:fast-pskip=0:vbv-maxrate=9600:"
                "vbv-bufsize=48000:zones=" + "/".join(zones)
            ),
        }
    for event in tl["events"]:
        j = event["slot"]
        bg = background(i, j)
        for n in range(event["start"], event["end"]):
            if sample and n >= 100:
                break
            frame = draw(n, j, event, bg)
            if n == 0 or sample and n == 63:
                frame.write_to_png(
                    str(root / "preview.png") if sample else str(base) + ".png"
                )
            pixels = np.ndarray((H, W, 4), np.uint8, buffer=frame.get_data())
            f = av.VideoFrame.from_ndarray(pixels, format="bgra").reformat(
                format="yuv420p", dst_colorspace="ITU709"
            )
            f.pts = n
            for pkt in stream.encode(f):
                movie.mux(pkt)
        if bg is not None:
            bg.close()
        print(name, "scene", j, round(time.time() - t0, 1), flush=True)
        if sample:
            break
    for pkt in stream.encode():
        movie.mux(pkt)
    movie.close()
    if sample:
        for event in tl["events"]:
            j = event["slot"]
            preview = background(i, j)
            draw(event["start"] + 65, j, event, preview).write_to_png(
                str(root / f"sample-{i}-{j}.png")
            )
            if preview is not None:
                preview.close()
    mux(name, sample)
    print(name, round(time.time() - t0, 1), "seconds", flush=True)


def mux(name, sample=False):
    from audio_clock import normalize

    base = root / name
    tmp = str(root / "preview.picture.mp4") if sample else str(base) + ".picture.mp4"
    dest = (root / "preview.mp4") if sample else (out / (name + ".mp4"))
    # Only expose completed MP4s. The scratch and project folders share a volume.
    ready = str(base) + ".ready.mp4"
    subprocess.run(
        [
            os.environ.get("FFMPEG", "ffmpeg"),
            "-v",
            "error",
            "-y",
            "-i",
            tmp,
            "-i",
            str(base) + ".wav",
            "-i",
            str(base) + ".meta",
            "-map",
            "0:v",
            "-map",
            "1:a",
            "-map_metadata",
            "2",
            "-map_chapters",
            "2",
            "-c:v",
            "copy",
            "-c:a",
            "aac",
            "-b:a",
            "160k",
            "-ar",
            "48000",
            "-af",
            normalize(
                (100 if sample else tl["frames"]) * 1600,
                str(base) + ".wav",
                os.environ.get("FFMPEG", "ffmpeg"),
            ),
            "-t",
            str((100 if sample else tl["frames"]) / 30),
            "-movflags",
            "+faststart",
            ready,
        ],
        check=True,
    )
    os.replace(ready, dest)
    if not sample:
        Image.open(str(base) + ".png").resize(
            (1280, 720), Image.Resampling.LANCZOS
        ).save(out / (name + ".jpg"), quality=90)
    print(name, dest.stat().st_size, flush=True)


if __name__ == "__main__":
    for arg in sys.argv[1:]:
        if not arg.isdigit():
            continue
        i = int(arg)
        e = episodes[i]
        tl = timeline[i]
        col = colors[i]
        if "mux" in sys.argv:
            mux(tl["id"])
        else:
            encode(i, "sample" in sys.argv)
