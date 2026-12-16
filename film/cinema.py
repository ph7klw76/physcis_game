"""Editable Cairo compositor for the nine chapters in each Last Light episode."""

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


def plot(i, t, u):
    data = sim[i - 1]
    ys = [p[2] for row in data["passes"] for p in row]
    lo, hi = min(ys), max(ys)
    text(data["y"][0] + "   " + data["y"][1], 696, 216, 23, C, True, 454)
    box(692, 240, 482, 235, N, 0.82)
    for n in range(5):
        line([(692, 240 + n * 58), (1174, 240 + n * 58)], C, 1, 0.28)
    text(f"{hi:.2g}", 628, 268, 18, L, True, 60, mono=True)
    text(f"{lo:.2g}", 628, 460, 18, L, True, 60, mono=True)
    text(f"{data['passes'][0][0][0]:g}", 693, 501, 18, L, True, 60, mono=True)
    text(f"{data['passes'][0][60][0]:g}", 1138, 501, 18, L, True, 55, mono=True)
    if lo < 0 < hi:
        zero = 455 + 195 * lo / (hi - lo)
        line([(692, zero), (1174, zero)], L, 1.6, 0.7)
        text("0", 664, zero + 5, 16, L)
    for k, row in enumerate(data["passes"]):
        pts = [
            (
                706 + 452 * (x - row[0][0]) / (row[60][0] - row[0][0]),
                455 - 195 * (y - lo) / (hi - lo),
            )
            for x, z, y in row[:61]
        ]
        n = int(min(60, max(0, (u - 0.24 * k) * 96)))
        line(pts[: n + 1], [C, A][k], 3)
        for x, y in pts[: n + 1 : 10]:
            circle(x, y, 5, [C, A][k], 1, 1, True)
        text(
            f"{data['z'][0]}   {row[0][1]:g} {data['z'][1]}",
            697,
            549 + 32 * k,
            22,
            [C, A][k],
            True,
            478,
        )
    text(data["x"][0] + "   " + data["x"][1] + "   →", 755, 505, 21, L, True, 345)


def lab(i, b, t, u):
    data = sim[i - 1]
    idx = int(120 * u) % 120
    x, z, y = data["passes"][b][idx]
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
        text(label, 75, 310 + r * 101, 21, L, True, 355)
        text(
            f"{v:.3g} " + unit,
            75,
            352 + r * 101,
            38,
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
    diagram = ca.ImageSurface.create_from_png(str(root / f"rig-{i}-{b}-{idx}.png"))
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
            "Incoming and transmitted amplitudes",
            "Mean spin   /   40 illustrative sites",
            "Blue   /   velocity      Amber   /   acceleration",
        ][i - 1],
        482,
        577,
        22,
        L,
        True,
        720,
    )


# Camera takes are generated at 25 fps in perform.py. The message clock,
# chapters, science and delivery format use the same 30 fps time base.
import functools


@functools.lru_cache(5)
def still(name):
    return ca.ImageSurface.create_from_png(name)


class Take:
    def __init__(self, i, j):
        self.stream = av.open(str(root / f"take-{i:02}-{j}.mp4"))
        self.seq = self.stream.decode(video=0)
        self.n = -1
        self.total = self.stream.streams.video[0].frames

    def at(self, offset):
        target = min(self.total - 1, (offset * 25 + 15) // 30)
        while self.n < target:
            raw = next(self.seq)
            self.n += 1
        if not hasattr(self, "surf") or self.key != target:
            rgba = raw.to_ndarray(format="bgra")
            self.surf = ca.ImageSurface.create_for_data(
                rgba, ca.FORMAT_RGB24, raw.width, raw.height
            )
            self.key = target
        return self.surf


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


def archive(k, x, y, w, h):
    plate = still(f"film/cast/archive-{k // 4}.png")
    sw = plate.get_width() // 2
    sh = plate.get_height() // 2
    # Isolate a single frame in the fictional flight recorder contact sheet.
    g.save()
    g.rectangle(x, y, w, h)
    g.clip()
    z = max(w / (sw - 20), h / (sh - 20))
    g.translate(x + w / 2, y + h / 2)
    g.scale(z, z)
    g.set_source_surface(plate, -sw * (k % 2 + 0.5), -sh * ((k % 4) // 2 + 0.5))
    g.paint()
    g.restore()


def shade(x0, y0, x1, y1, alpha=0.94):
    p = ca.LinearGradient(x0, y0, x1, y1)
    for stop, v in [(0, 1), (0.45, 0.78), (0.83, 0.18), (1, 0)]:
        p.add_color_stop_rgba(stop, *rgb("03090f"), alpha * v)
    g.set_source(p)
    g.paint()


def radio(t, x, y, s, live=True):
    box(x - 13, y - 25, 30 + len(s) * 12 + 25, 36, "040b10", 0.85)
    circle(x + 5, y - 7, 5, "ff7149" if live else G, 1, 0.86 + 0.12 * cos(t * 3), True)
    text(s, x + 23, y, 19, white, True, 440, mono=True)


def meter(x, y, count, fill):
    for k in range(count):
        box(x + k * 13, y, 9, 13, G if k < fill else "44505e", 0.95)


class Camera:
    def __init__(self, name):
        self.stream = av.open(str(root / (name + ".mp4")))
        self.total = self.stream.streams.video[0].frames
        self.seq = self.stream.decode(video=0)
        self.index = -1

    def at(self, fraction):
        target = min(self.total - 1, max(0, round((self.total - 1) * fraction)))
        if target != self.index:
            assert target > self.index
            while self.index < target:
                f = next(self.seq)
                self.index += 1
            rgba = f.to_ndarray(format="bgra")
            self.surf = ca.ImageSurface.create_for_data(
                rgba, ca.FORMAT_RGB24, f.width, f.height
            )
        return self.surf


def flare(x, y, r, c, a):
    p = ca.RadialGradient(x, y, 0, x, y, r)
    for d, b in [(0, 1), (0.18, 0.47), (0.62, 0.09), (1, 0)]:
        p.add_color_stop_rgba(d, *rgb(c), a * b)
    g.set_source(p)
    g.rectangle(x - r, y - r, r * 2, r * 2)
    g.fill()


def sensor(i, t, level, unit, progress):
    fit(unit.at(progress), 0, 0, 1280, 720)
    shade(0, 0, 779, 0, 0.96)
    g.save()
    g.set_operator(ca.OPERATOR_ADD)
    flare(728, 310, 420, col, 0.045 + 0.155 * level)
    g.restore()
    text("ATLAS", 69, 301, 78, white, True, 460)
    text(
        "FLIGHT COMPUTER    /    " + str(i).zfill(2),
        74,
        202,
        23,
        col,
        True,
        480,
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


def second_unit(j, u, t, take, offset):
    if j == 7:
        length = len(take.volume)
        cut = min(0.58, 3.85 * 30 / length)
        at_start = i in (0, 1, 3, 5, 7, 9, 10)
        v = u if at_start else u - (1 - cut)
        if 0 <= v < cut:
            fit(take.at(v / cut), 0, 0, 1280, 720)
            shade(0, 0, 0, 127, 0.6)
            radio(
                t,
                67,
                99,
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
        else:
            sensor(
                i,
                t,
                take.volume[offset],
                take.unit,
                ((u - cut) if at_start else u) / (1 - cut),
            )
    elif j == 8:
        split = min(0.69, 4.55 * 30 / (len(take.clock)))
        first = i in (0, 2, 4, 7, 9)
        v = u if first else u - (1 - split)
        if 0 <= v < split:
            fit(take.unit.at(v / split), 0, 0, 1280, 720)
            return
        d = ((u - split) if first else u) / (1 - split)
        fit(still("src/console.png"), 0, 0, 1280, 720)
        fit(take.at(d), 83, 94, 1114, 514)
        shade(0, 620, 0, 427, 0.88)
        for a in range(13):
            box(110 + 85 * a, 148, 1, 388, C, 0.14)
        for a in range(6):
            box(110, 148 + a * 75, 1020, 1, C, 0.14)
        radio(t, 126, 152, "ATLAS    /    FLIGHT SIMULATION", False)
        g.save()
        g.translate(58, -24)
        text(
            [
                "Ten crossings",
                "Last known position",
                "Twin launch",
                "Engines offline",
                "Docking approach",
                "Synchronisation",
                "Starboard drift",
                "Listening post",
                "Pulse test",
                "Final approach",
                "Return corridor",
            ][i],
            61,
            583,
            40,
            white,
            True,
            790,
            min(1, u * 7, 6 * (1 - u)),
        )
        box(62, 603, 154 * min(1, u * 6), 3, col, 0.85)
        g.restore()


def evidence(i, u, t, film):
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
    fit(film.at(u), 0, 0, 1280, 720)
    shade(0, 720, 0, 385)
    radio(t, 70, 101, "FEED   /   " + str(i).zfill(2), False)
    text(labels[i], 61, 539, 24, col, True, 890, mono=True)
    text(e["incident"], 59, 597, 48, white, True, 877)
    for a, b in [(0, 0), (1, 0), (0, 1), (1, 1)]:
        x = 36 + 1208 * a
        y = 64 + 585 * b
        line(
            [(x + 25 * (1 - 2 * a), y), (x, y), (x, y + 19 * (1 - 2 * b))],
            white,
            1.4,
            0.65,
        )
    box(39, 74 + 565 * u, 1202, 2, C, 0.065)
    if i in [0, 9, 10]:
        meter(688, 565, 40, 40 if i != 9 else int(40 * min(1, u * 1.45)))
    if i in [5, 7]:
        for k in range(108):
            h = 2 + abs(24 * sin(k * 1.5 + t * 5)) * max(0, sin(k * 0.16 - t * 4))
            box(780 + 3 * k, 561 - h, 2, h * 2, col, 0.87)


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
        744,
        83,
        21,
        col,
        True,
        470,
        mono=True,
    )
    box(73, 108, 1138, 1, L, 0.33)
    if j_now in [2, 3]:
        lab(i, j_now - 2, t, u)
    else:
        text("YOUR TEST", 74, 230, 22, col, True, mono=True)
        text(questions[i], 70, 308, 49, white, True, 550)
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
        fit(take.at(u), 649, 151, 551, 332)
        text("RESCUE VESSEL    /    DAWN", 650, 527, 24, C, True, mono=True)
        for m in range(10):
            a = 1 if m <= u * 10 else 0.34
            text(f"{m + 1:02}", 70 + 52 * m, 464, 21, C, True, 40, a, True)
            box(70 + 52 * m, 485, 38, 6, C, a)
    elif j == 3:
        data = sim[0]
        idx = int(120 * u) % 120
        x, _, y = data["passes"][0][idx]
        text("Example   /   Keep mass fixed", 68, 459, 27, G, True, 524)
        text("SOURCE MASS   /   2 kg", 652, 189, 24, C, True, 510, mono=True)
        g.save()
        g.translate(640, 202)
        g.scale(0.52, 0.52)
        diagram = ca.ImageSurface.create_from_png(str(root / f"rig-1-0-{idx}.png"))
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


def draw(n, j, event, take):
    global g
    offset = n - event["start"]
    dt = offset / 30
    t = n / 30
    u = offset / (event["end"] - event["start"])
    q = 1 - (1 - min(1, dt * 1.3)) ** 3
    frame = ca.ImageSurface(ca.FORMAT_RGB24, W, H)
    g = ca.Context(frame)
    g.scale(1.5, 1.5)
    if j in (0, 1, 5, 6, 7, 8):
        if j in (7, 8):
            second_unit(j, u, t, take, offset)
        if j in (0, 1, 5, 6):
            feed = take.at(offset)
        if j == 6:
            fit(feed, 0, 0, 1280, 720)
            shade(0, 720, 0, 375, 0.89)
            shade(0, 0, 0, 153, 0.45)
            radio(
                t,
                67,
                99,
                "MERIDIAN   /   "
                + ("LIVE" if i in (0, 7, 9, 10) else "LOG " + str(i).zfill(2)),
                i in (0, 7, 9, 10),
            )
            text("Lena", 58, 553, 57, white, True, 504, q)
            text("STATION SCIENTIST", 62, 600, 22, col, True, 490, q, True)
            for k in range(5):
                h = (k + 1) * 6
                box(
                    1140 + k * 12, 602 - h, 8, h, col if k < (2 if i == 7 else 4) else L
                )
        if j == 0:
            # Cut from the captain to the incident at the end of his call.
            split = [
                0.624,
                0.633,
                0.68,
                0.64,
                0.67,
                0.6,
                0.637,
                0.59,
                0.68,
                0.616,
                0.53,
            ][i]
            if u < split:
                fit(feed, 0, 0, 1280, 720, 1 + 0.017 * (i % 3))
                shade(0, 720, 0, 329, 0.88)
                shade(0, 0, 0, 189, 0.57)
                radio(t, 67, 99, "DAWN   /   CAPTAIN ELIAS")
                text(
                    ("UNIVERSE   " + str(i).zfill(2) if i else "PROLOGUE")
                    + "    /    "
                    + e["phase"],
                    58,
                    465,
                    21,
                    col,
                    True,
                    610,
                    q,
                    True,
                )
                text(e["title"], 54, 535, 64, white, True, 867, q)
                text(e["world"], 58, 580, 28, white, False, 697, q)
                box(59, 602, 210 * q, 3, col)
            else:
                evidence(i, (u - split) / (1 - split), t, take.unit)
            if abs(u - split) < 0.011:
                box(0, 0, 1280, 720, L, 0.1)
        if j == 1:
            fit(feed, 0, 0, 1280, 720, 1 + 0.018 * (i % 4))
            shade(0, 720, 0, 353, 0.9)
            shade(0, 0, 0, 192, 0.5)
            radio(t, 67, 99, "RESCUE CONTROL")
            text("FLIGHT DIRECTOR", 57, 500, 21, C, True, 500, q, True)
            text("Dr. Mira Chen", 54, 552, 48, white, True, 590, q)
            box(58, 573, 187 * q, 3, col)
            for k in range(5):
                h = 6 + k * 6
                box(
                    1151 + k * 11,
                    105 - h,
                    7,
                    h,
                    G if k < 4 or i not in (3, 7, 8) else L,
                )
        if j == 5:
            fit(feed, 520, 0, 760, 720, 1)
            shade(0, 0, 759, 0, 1)
            box(0, 0, 525, 720, "060e17")
            g.save()
            g.rectangle(525, 0, 155, 720)
            g.clip()
            shade(525, 0, 680, 0, 1)
            g.restore()
            text(
                "FLIGHT ORDER    /    " + str(i or 1).zfill(2),
                61,
                155,
                24,
                col,
                True,
                mono=True,
            )
            text(e["goal"], 57, 233, 54, white, True, 519)
            box(61, 264, 148 * q, 3, col)
            if i:
                text("First test", 61, 326, 24, col, True)
                text(
                    [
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
                    ][i],
                    61,
                    373,
                    34,
                    white,
                    True,
                    525,
                )
                text(
                    "Predict 3 values with uncertainty", 61, 457, 27, white, False, 515
                )
            else:
                text(
                    "Enter Universe 01   /   Altered Gravity",
                    61,
                    350,
                    31,
                    white,
                    True,
                    508,
                )
                text(
                    "Hold mass fixed. Double the separation.",
                    61,
                    410,
                    27,
                    L,
                    False,
                    522,
                )
            for k in range(10):
                box(61 + k * 46, 522, 36, 6, col if k < max(1, i) else "40536a")
        box(0, 0, 1280, 38, "020509")
        box(0, 665, 1280, 55, "020509")
    else:
        g.save()
        console()
        if i:
            briefing(i, j, u, t)
        else:
            training(j, u, t, take)
        g.restore()
    if j in (0, 1, 6):
        # A moving, indirect wash from the flight deck's practical lights.
        g.save()
        g.rectangle(0, 38, 1280, 627)
        g.clip()
        g.set_operator(ca.OPERATOR_ADD)
        flare(
            40 + 160 * sin(0.9 * t + i),
            475 - 163 * cos(t),
            670,
            col,
            0.12 + 0.05 * cos(t * 3),
        )
        flare(1250, 191 + 100 * sin(t), 493, col, 0.107 + 0.066 * sin(t * 2.5 + i))
        g.restore()
    if dt < 0.18:
        box(0, 0, 1280, 720, "000000", (1 - dt / 0.18) ** 2)
    if n > tl["frames"] - 25:
        box(0, 0, 1280, 720, "000000", (n - tl["frames"] + 25) / 25)
    frame.flush()
    return frame


def background(i, j):
    if i == 0 and j == 2:
        return Camera("unit-11")
    if j in (0, 1, 5, 6):
        take = Take(i, j)
        if j == 0:
            take.unit = Camera(f"unit-{i:02}")
        return take
    if j == 7:
        take = Camera(f"unit-{12 + i:02}")
        event = next(a for a in tl["events"] if a["slot"] == 7)
        with wave.open(str(root / f"{i:02}-7.wav"), "rb") as src:
            pcm = (
                np.frombuffer(src.readframes(src.getnframes()), dtype="<i2").astype(
                    float
                )
                / 32768
            )
        data = np.zeros((event["end"] - event["start"]) * 800)
        start = 800 * (event["voice"] - event["start"])
        data[start : start + len(pcm)] = pcm
        take.unit = Camera("unit-35" if i % 3 != 1 else "unit-23")
        take.volume = np.clip(
            np.sqrt(np.mean(data.reshape(-1, 800) ** 2, axis=1)) * 6, 0, 1
        )
        return take
    if j == 8:
        take = Camera(f"track-{i:02}")
        take.unit = Camera(f"unit-{24 + i:02}")
        event = next(a for a in tl["events"] if a["slot"] == 8)
        take.clock = range(event["end"] - event["start"])
        return take
    return None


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
        "crf": "19",
        "threads": "5",
        "x264-params": "colorprim=bt709:transfer=bt709:colormatrix=bt709:range=tv:keyint=60:vbv-maxrate=5300:vbv-bufsize=8700",
    }
    for event in tl["events"]:
        j = event["slot"]
        bg = background(i, j)
        for n in range(event["start"], event["end"]):
            if sample and n >= 100:
                break
            frame = draw(n, j, event, bg)
            if (
                n == next(ev["start"] + 55 for ev in tl["events"] if ev["slot"] == 7)
                or sample
                and n == 63
            ):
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
            bg.stream.close()
            if hasattr(bg, "unit"):
                bg.unit.stream.close()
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
                preview.stream.close()
                if hasattr(preview, "unit"):
                    preview.unit.stream.close()
    mux(name, sample)
    print(name, round(time.time() - t0, 1), "seconds", flush=True)


def mux(name, sample=False):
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
            "loudnorm=I=-18:TP=-3.5:LRA=9",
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
            (960, 540), Image.Resampling.LANCZOS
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
