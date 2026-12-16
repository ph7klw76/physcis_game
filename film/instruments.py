"""Render the two laboratory instrument sweeps per world with Manim's Cairo camera."""

import json, math, sys, runpy, io, cmath, hashlib
from pathlib import Path
import numpy as np
from manim import Camera, VMobject, Circle, Rectangle, Polygon
from math import sin, cos, pi

path = Path("../renders")
# The project's Python reference is executable as a stdin program.
sys.stdin = io.StringIO("[]")
oracle = runpy.run_path("tests/oracle.py")["oracle"]
data = json.loads((path / "sweep.json").read_text(encoding="utf8"))
C = "#62deff"
G = "#93ffcd"
A = "#ffb776"
D = "#304965"
cam = Camera(
    pixel_width=1050,
    pixel_height=450,
    frame_width=14,
    frame_height=6,
    background_color="#000000",
)


def p(x, y):
    return np.array([x, y, 0.0])


def line(points, color=C, w=6):
    objects.append(
        VMobject(stroke_color=color, stroke_width=w).set_points_as_corners(
            [p(*v) for v in points]
        )
    )


def circle(x, y, r, c, fill=0):
    objects.append(
        Circle(radius=r, color=c, stroke_width=4, fill_opacity=fill).move_to(p(x, y))
    )


def arrow(x, y, dx, dy, c=A):
    if abs(dx) + abs(dy) < 0.025:
        return
    v = np.array([dx, dy])
    L = np.linalg.norm(v)
    n = v / L
    side = np.array([-n[1], n[0]])
    end = np.array([x, y]) + v
    a = end - min(0.24, 0.45 * L) * n
    line([(x, y), end], c, 8)
    objects.append(
        Polygon(
            *[p(*q) for q in (end, a + 0.11 * side, a - 0.11 * side)],
            color=c,
            fill_opacity=1,
        )
    )


def slab(width, energy, barrier, expected, t):
    # Solve the stationary wave at the actual energy. Equal wave numbers on
    # the two sides mean the transmitted flux fraction is |amplitude| squared.
    k = math.sqrt(energy)
    q = math.sqrt(barrier - energy)
    T = 1 / (math.cosh(q * width) + 0.5j * (q / k - k / q) * math.sinh(q * width))

    def inner(x):
        return T * (
            math.cosh(q * (x - width)) + 1j * k / q * math.sinh(q * (x - width))
        )

    R = inner(0) - 1
    assert abs(abs(T) ** 2 - expected) < 1e-9
    assert abs(abs(T) ** 2 + abs(R) ** 2 - 1) < 1e-9
    phase = cmath.exp(-1j * energy * t)
    half = 1.5 * width
    objects.append(
        Rectangle(
            width=2 * half, height=4.6, stroke_color=A, fill_color=A, fill_opacity=0.16
        ).move_to(p(0, 0))
    )
    line([(-6, 0), (6, 0)], D)
    segments = [
        (-6, -half, lambda s: cmath.exp(1j * k * s) + R * cmath.exp(-1j * k * s), C),
        (-half, half, inner, A),
        (half, 6, lambda s: T * cmath.exp(1j * k * (s - width)), G),
    ]
    for lo, hi, solution, colour in segments:
        line(
            [
                (u, 1.08 * (phase * solution((u + half) / 3)).real)
                for u in np.linspace(lo, hi, 80)
            ],
            colour,
            7,
        )


checked = 0
if not path.exists():
    raise FileNotFoundError(path)
for entry in data:
    i = entry["i"]
    param = entry["params"]
    requested = [int(s) for s in sys.argv[1:] if s.isdigit()]
    if requested and i + 1 not in requested:
        continue
    for x, z, wanted in sum(entry["passes"], []):
        assert abs(oracle(i, param, x, z) - wanted) < 2e-6 * max(1, abs(wanted))
    for b, rows in enumerate(entry["sweeps"] + ([entry["prologue"]] if not i else [])):
        key = hashlib.sha256(
            Path(__file__).read_bytes() + json.dumps(rows).encode()
        ).hexdigest()[:12]
        series = path / f"monitor-{i + 1}-{b}-{key}"
        series.mkdir(exist_ok=True)
        (path / f"monitor-{i + 1}-{b}.txt").write_text(series.name)
        distance = 0
        for j, (x, z, expected) in enumerate(rows):
            y = oracle(i, param, x, z)
            assert abs(y - expected) < 2e-6 * max(1, abs(y)), (i, j, y, expected)
            checked += 1
            distance += x / 30
            file = series / f"{j}.png"
            if file.exists() and "--refresh" not in sys.argv:
                continue
            objects = []
            t = j / 30
            if i in (0, 3, 9):
                c = -5
                pos = c + 2.25 * x
                circle(c, 0, 0.72 + 0.08 * abs(z), C, 0.2)
                circle(c, 0, 0.56, G, 0.45)
                for r in (1.3, 1.7, 2.2):
                    circle(c, 0, r, D)
                line([(c, -1.6), (pos, -1.6)], D)
                for v in [c, pos]:
                    line([(v, -1.42), (v, -1.78)], C)
                circle(pos, 0, 0.23, G, 1)
                arrow(
                    pos,
                    0,
                    (1 if i == 3 else -1)
                    * 1.95
                    * math.tanh(y * (2.1 if i == 3 else 0.4)),
                    0,
                )
                if i == 9:
                    arrow(pos, 0, 0, z * 0.8, C)
            if i in (1, 2, 5):
                pos = -1 if i != 5 else 0
                for k in range(8):
                    for l in range(5):
                        xx = -6.4 + ((k * 1.6 - 0.45 * distance) % 12.8)
                        circle(xx, l - 2, 0.037 * (z if i == 2 else 1), D, 1)
                circle(pos, 0, 0.4, C, 0.6)
                arrow(pos, 0, x * (0.7 if i != 5 else 1.5), 0, C)
                if i == 5:
                    arrow(pos, 0, 0, 2.5 * math.tanh(y * 0.5))
                elif i == 2:
                    arrow(pos, 0, -4 * math.tanh(y * 0.2), 0)
                else:
                    arrow(pos, 1.12, 4 * math.tanh(y * 0.5), 0)
            if i == 4:
                # Release positions of two separate trials, rather than a sinusoidal approximation.
                for sign in (-1, 1):
                    line([(sign * x, -1.4), (sign * x, 1.4)], D)
                line([(-6, -1.4), (-6, 1.4)], G)
                line(
                    [
                        (
                            -6 + (x + 5.55) * k / 40,
                            0.45 * (1 if k % 2 else -1) if 0 < k < 40 else 0,
                        )
                        for k in range(41)
                    ]
                )
                circle(x, 0, 0.4 * z**0.33, A, 1)
                arrow(x, -1.8, -x, 0, G)
            if i == 6:
                # Snapshot at 0.7 s for each k. Compare at fixed phase origin.
                line([(-6, 0), (6, 0)], D)
                line(
                    [(u, 1.6 * sin(x * u - 0.7 * y)) for u in np.linspace(-6, 6, 120)],
                    C,
                    8,
                )
                for n in range(-4, 4):
                    u = (0.7 * y + pi / 2 + 2 * pi * n) / x
                    if abs(u) < 6:
                        circle(u, 1.6, 0.11, A, 1)
            if i == 7:
                slab(x, z, 3 + 1.5 * param[0], y, t)
            if i == 8:
                for k in range(40):
                    xx = (k % 10) * 1.2 - 5.4
                    yy = k // 10 * 1.33 - 2
                    d = 1 if (k * 17) % 40 < round(20 * (1 + y)) else -1
                    arrow(xx, yy - d * 0.38, 0, d * 0.76, G if d == 1 else A)
            cam.reset().capture_mobjects(objects)
            cam.get_image().convert("RGB").save(file, compress_level=1)
        print(i, b, checked, flush=True)
print(
    "Verified",
    checked,
    "instrument readings and",
    122 * sum(1 for e in data if not requested or e["i"] + 1 in requested),
    "plotted samples",
)
