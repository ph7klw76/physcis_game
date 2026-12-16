"""Headless GPU flight unit. Meshes, materials and terrain are generated locally."""

import functools
import math
from math import cos, pi, sin
from pathlib import Path

import cairo as ca
import moderngl as gl
import numpy as np
from PIL import Image

W, H = 1920, 1080


def rot(a, b=0, c=0):
    return (
        np.array([[cos(c), -sin(c), 0], [sin(c), cos(c), 0], [0, 0, 1]])
        @ np.array([[cos(b), 0, sin(b)], [0, 1, 0], [-sin(b), 0, cos(b)]])
        @ np.array([[1, 0, 0], [0, cos(a), -sin(a)], [0, sin(a), cos(a)]])
    )


def noise():
    rng = np.random.default_rng(4782)
    size = 2048
    layers = np.zeros((size, size, 3), "f")
    for k in range(3, 12):
        n = 2**k
        data = rng.integers(0, 256, (n, n, 3), "uint8")
        pad = 2 * size // n
        layer = Image.fromarray(
            np.pad(data, ((2, 2), (2, 2), (0, 0)), mode="wrap")
        ).resize((size + 2 * pad,) * 2, Image.Resampling.BICUBIC)
        layers += (np.asarray(layer)[pad:-pad, pad:-pad].astype("f") - 128) * 0.76 ** (
            k - 3
        )
    return np.clip(128 + layers * 0.38, 0, 255).astype("uint8").tobytes()


# Local longitudinal axis is +X. Chamfered frames and cylindrical sections
# use flat face normals to catch the key light as they roll past the lens.
@functools.lru_cache(None)
def primitive(n):
    verts = []

    def face(a, b, c):
        normal = np.cross(b - a, c - a)
        for p in (a, b, c):
            verts.append([*p, *normal])

    r = 0.5 / math.cos(pi / n)
    rim = [
        np.array([-0.5, r * cos((2 * k + 1) * pi / n), r * sin((2 * k + 1) * pi / n)])
        for k in range(n)
    ]
    step = np.array([1.0, 0, 0])
    for k, b in enumerate(rim):
        a = rim[k - 1]
        face(a, b, b + step)
        face(a, b + step, a + step)
        face(np.array([-0.5, 0, 0]), b, a)
        face(np.array([0.5, 0, 0]), a + step, b + step)
    return np.array(verts)


def build(kind):
    rng = np.random.default_rng(113)
    parts = []

    def block(p, size, mat=0, n=4, R=np.eye(3)):
        data = primitive(n)
        pos = data[:, :3] * size @ R.T + p
        normals = (data[:, 3:] / size) @ R.T
        normals /= np.linalg.norm(normals, axis=1)[:, None]
        parts.append(np.column_stack([pos, normals, np.full(len(data), mat)]))

    def radiator(x, y, z, span, length, R):
        block((x, y, z), (length, 0.028, span), 1, 4, R)
        for k in range(7):
            p = R @ [0, 0, (k - 3) * span / 7] + [x, y, z]
            block(p, (length * 0.97, 0.04, span / 7 * 0.95), 5, 4, R)
        for k in [-1, 0, 1]:
            block(
                R @ [k * length * 0.49, 0, 0] + [x, y, z], (0.023, 0.052, span), 0, 4, R
            )

    if kind == "dawn":
        block((0, 0, 0), (4.6, 0.53, 0.53), 1, 8)
        # Docking spine, pressure hulls, bow observatory and running lamps.
        for x, l, r, m in [
            (-2, 0.9, 0.91, 1),
            (-1.76, 0.26, 1, 2),
            (-1.36, 0.47, 0.85, 0),
            (0.82, 0.27, 0.93, 1),
            (1.31, 0.72, 0.95, 0),
            (1.58, 0.17, 0.98, 2),
            (1.9, 0.43, 0.84, 0),
            (2.18, 0.19, 0.7, 1),
            (2.33, 0.16, 0.53, 0),
            (2.43, 0.08, 0.34, 1),
        ]:
            block((x, 0, 0), (l, r, r), m, 12)
        block((1.65, 0.32, 0), (1.15, 0.35, 0.65), 0, 8)
        block((1.76, 0.49, 0), (0.84, 0.16, 0.56), 1, 8)
        block((1.66, 0.58, 0), (0.79, 0.07, 0.54), 0, 8)
        for side in (-1, 1):
            for k in range(8):
                block((1.51 + k * 0.077, 0.502, 0.28 * side), (0.052, 0.048, 0.016), 4)
            for k in range(4):
                x = -0.98 + 0.49 * k
                block((x, 0.02, 0.44 * side), (0.45, 0.75, 0.49), 0, 8)
                block(
                    (x, 0.02, 0.44 * side),
                    (0.076, 0.77, 0.5),
                    2 if k in (0, 3) else 1,
                    8,
                )
                block((x, 0.04, 0.69 * side), (0.32, 0.18, 0.055), 1)
                for h in range(3):
                    block(
                        (x - 0.106 + 0.11 * h, 0.06, 0.718 * side),
                        (0.063, 0.061, 0.01),
                        3,
                    )
            block((-1.42, 0, 0.82 * side), (0.69, 0.34, 1.43), 1)
            block((-1.45, 0.23, 0.89 * side), (0.41, 0.17, 1.18), 0)
            z = 1.22 * side
            for x, l, r, m in [
                (-1.64, 1.62, 0.61, 0),
                (-1.21, 0.19, 0.64, 2),
                (-0.85, 0.28, 0.5, 1),
                (-0.66, 0.11, 0.35, 0),
                (-2.33, 0.38, 0.72, 1),
                (-2.54, 0.14, 0.62, 0),
                (-2.7, 0.25, 0.54, 1),
                (-2.83, 0.03, 0.43, 3),
            ]:
                block((x, 0, z), (l, r, r), m, 12)
            for k in range(11):
                block((-2.71 + k * 0.05, 0, z), (0.022, 0.59, 0.59), 6, 12)
            for k in range(18):
                R = rot(2 * pi * k / 18)
                block(
                    R @ [0, 0.326, 0] + [-1.78, 0, z],
                    (0.62, 0.043, 0.06),
                    1 if k % 4 else 6,
                    4,
                    R,
                )
            block((-0.05, -0.38, 0.91 * side), (0.1, 0.12, 1.57), 1)
            radiator(-0.06, -0.38, 1.29 * side, 1.06, 1.54, rot(-0.21 * side))
            block((0.69, -0.48, 1.79 * side), (0.07, 0.08, 0.08), 4)
        for k in range(220):
            a = rng.integers(12) * pi / 6
            R = rot(a)
            x, r = [(-1.98, 0.46), (1.28, 0.48), (0.825, 0.47), (-1.36, 0.43)][k % 4]
            block(
                R @ [rng.uniform(-0.107, 0.107), r, rng.uniform(-0.085, 0.085)]
                + [x, 0, 0],
                (rng.uniform(0.025, 0.125), rng.uniform(0.01, 0.054), 0.026),
                int(rng.choice([0, 1, 6])),
                4,
                R,
            )
        for k in range(156):
            a = rng.integers(12) * pi / 6 + pi / 12
            R = rot(a)
            x = rng.uniform(-1.22, 0.74)
            block(
                R @ [0, 0.316, 0] + [x, 0, 0],
                (rng.uniform(0.07, 0.32), rng.uniform(0.08, 0.19), 0.092),
                int(rng.choice([0, 1, 6])),
                4,
                R,
            )
        for x, h in [(1.27, 0.81), (-1.29, 1.05), (-1.41, 0.83)]:
            block((x, h * 0.5, 0), (0.023, h, 0.023), 0)
            block((x, h, 0), (0.05, 0.039, 0.05), 4)
    else:
        station = kind == "meridian"
        block((0, 0, 0), (2.8, 0.46, 0.46), 1, 12)
        for x in np.arange(-1.4, 1.42, 0.22):
            block((x, 0, 0), (0.16, 0.64, 0.64), 0 if abs(x) > 0.22 else 2, 12)
        for side in (-1, 1):
            block((side * 1.43, 0, 0), (0.11, 0.52, 0.52), 1, 16)
            block((side * 1.5, 0, 0), (0.04, 0.28, 0.28), 3, 16)
        if station:
            for k in range(48):
                R = rot(2 * pi * k / 48)

                def ring(x, r, sz, mat):
                    block(R @ [x, r, 0], sz, mat, 4, R)

                if k % 4 == 0:
                    ring(0, 1, (0.13, 1.58, 0.14), 1)
                    ring(0, 1.41, (0.23, 0.62, 0.19), 0)
                ring(0, 1.84, (0.46, 0.31, 0.245), 1)
                ring(0, 1.92, (0.59, 0.28, 0.236), 2 if k % 6 == 0 else 0)
                ring(0, 2.08, (0.38, 0.095, 0.19), 6)
                for s in (-1, 1):
                    ring(0.31 * s, 1.92, (0.04, 0.078, 0.17), 4 if k % 3 else 3)
                    ring(0.17 * s, 1.55, (0.043, 0.043, 0.205), 0)
                    if k % 6 == 0:
                        ring(0.61 * s, 1.9, (0.65, 0.14, 0.18), 1)
                    if k % 2 == 0:
                        ring(0.65 * s, 1.88, (0.62, 0.027, 0.248), 5)
        else:
            for k in range(4):
                R = rot(k * pi / 2)
                block(R @ [0, 0, 1], (0.079, 0.08, 1.78), 1, 4, R)
                radiator(0, *(R @ [0, 0, 1.43])[1:], 1.86, 1.05, R)
            for k in range(4):
                block(
                    (1.34 + 0.085 * k, 0, 0),
                    (0.081, 1.22 - 0.18 * k, 1.22 - 0.18 * k),
                    0,
                    32,
                )
            block((1.82, 0, 0), (0.61, 0.04, 0.04), 1)
            block((2.13, 0, 0), (0.15, 0.11, 0.11), 4)
    return np.concatenate(parts).astype("f")


quad = """#version 330
out vec2 xy;
void main(){
 xy=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
 gl_Position=vec4(xy,0.,1.);
}"""
plate = """#version 330
uniform sampler2D sky;
uniform vec2 pan;
in vec2 xy;
out vec4 color;
void main(){
 vec2 p=xy*vec2(.395,-.395)+.5+pan;
 vec3 c=texture(sky,p).rgb;
 color=vec4(c.bgr*(1.-.22*dot(xy,xy)),1.);
}"""
vertex = """#version 330
in vec3 point,norm;
in float surface;
uniform mat3 rotation,shadow;
uniform vec3 center;
uniform float pass;
out vec3 local,normal,eye;
out vec4 proj;
flat out int mat;
void main(){
 local=point;
 vec3 p=rotation*point;
 proj=vec4(shadow*p*.32,1.);
 normal=rotation*norm;
 eye=p+center;
 float z=-eye.z;
 mat=int(surface);
 gl_Position=pass>0.?proj:vec4(1.38*eye.x,-2.45*eye.y,1.004*z-.80,z);
}"""


def unit(x):
    return x / np.linalg.norm(x)


def matrix(m):
    return np.array(m.T, dtype="f").tobytes()


class Flight:
    def __init__(self):
        c = self.ctx = gl.create_standalone_context(require=330)
        self.frame = c.simple_framebuffer((W, H), components=4)
        self.dst = bytearray(W * H * 4)
        self.depth = c.depth_texture((1024, 1024))
        self.map = c.framebuffer(depth_attachment=self.depth)
        self.mapTex = c.texture((2440, 1372), 3)
        self.orbit = c.framebuffer(self.mapTex)
        self.geology = c.texture((2048, 2048), 3, noise())
        self.geology.build_mipmaps()

        def program(f, v=quad):
            return c.program(
                vertex_shader=v,
                fragment_shader=Path("film/" + f + ".frag").read_text()
                if f in ["orbit", "hull"]
                else f,
            )

        self.scene = program("orbit")
        self.sky = c.vertex_array(self.scene, [])
        self.screen = program(plate)
        self.show = c.vertex_array(self.screen, [])
        self.shader = program("hull", vertex)
        self.mesh = {
            name: c.vertex_array(
                self.shader,
                [(c.buffer(build(name)), "3f 3f 1f", "point", "norm", "surface")],
            )
            for name in ("dawn", "meridian", "scout")
        }
        self.shader["depth"] = 1
        self.screen["sky"] = 2
        self.geology.use(0)
        self.depth.use(1)
        self.mapTex.use(2)

    def setup(self, i, j):
        self.i = i
        self.j = j
        self.orbit.use()
        self.ctx.disable(gl.DEPTH_TEST)
        a = [2.26, 2.62, 1.32, 1.96, 2.91, 2.14, 1.12, 2.58, 1.98, 2.37, 2.48][
            i
        ] - 0.46 * (j % 3)
        self.sun = unit(np.array([cos(a), sin(a), [-0.155, 0.18, -0.42][(i + j) % 3]]))
        tint = [
            "ec2a1b",
            "245ef2",
            "00cdf3",
            "e08326",
            "ea3729",
            "b975c8",
            "00e69a",
            "3d3ab1",
            "9a24eb",
            "12dcde",
            "ffc974",
        ][i]
        tint = tuple(v / 255 for v in bytes.fromhex(tint))
        r = [0.86, 0.47, 1.09, 0.69, 0.39, 1.4, 0.58, 0.97, 0.34, 0.73, 1.15][i]
        if j == 1:
            r = 0.42 if r > 0.7 else 1.1
        if j == 5:
            r = 0.29 + i * 0.019
        x = [0.52, 0.69, -0.49, 0.84, 0.46, 0.27, (-0.4 + 0.1 * (i % 9))][j]
        y = [0.18, 0.12, -0.29, 0.08, 0.21, 0.27, 0.08][j] - r
        if r < 0.61:
            y = -0.16
        if j == 1:
            x = -0.53
        for name, val in dict(
            tint=tint,
            light=tuple(self.sun),
            center=(x, y),
            seed=(0.137 * i + 0.034 * j, 0.315 * i + 0.06 * j),
            radius=r,
            tilt=0.13 * (i % 5 - 2) + 0.18,
            rings=float(i in (1, 4, 6, 8, 10) or j == 5),
        ).items():
            self.scene[name].value = val
        self.sky.render(vertices=3)
        self.shader["light"].value = tuple(self.sun)
        self.shader["tint"].value = tint
        right = unit(np.cross([0, 0, 1], self.sun))
        self.shader["shadow"].write(
            matrix(np.array([right, np.cross(right, self.sun), -self.sun]))
        )

    def model(self, kind, x, y, z, R):
        if kind == "dawn" and R[2, 0] < -0.44 and self.i != 3:
            for s in (-1, 1):
                X, Y, Z = R @ [-2.86, 0, 1.22 * s] + [x * z / 1.38, y * z / 2.45, -z]
                self.glows.append(
                    (640 * (1 - 1.38 * X / Z), 360 * (1 + 2.45 * Y / Z), -620 / Z)
                )
        self.map.use()
        self.map.clear()
        self.shader["rotation"].write(matrix(R))
        self.shader["center"].value = (x * z / 1.38, y * z / 2.45, -z)
        self.shader["pass"].value = 1
        self.mesh[kind].render()
        self.frame.use()
        self.shader["pass"].value = 0
        self.mesh[kind].render()

    def render(self, u):
        self.glows = []
        i = self.i
        j = self.j
        self.ctx.disable(gl.DEPTH_TEST)
        self.frame.use()
        self.frame.clear()
        self.screen["pan"].value = (
            (u - 0.5) * (0.12 if j % 2 else -0.078),
            0.035 * sin(u * 2 + i),
        )
        self.show.render(vertices=3)
        self.ctx.enable(gl.DEPTH_TEST)
        roll = 0.1 * (i % 6) - 0.23
        if j == 6:
            # Flight unit. Different tracking rigs for the eleven incidents.
            if i == 0:
                self.model(
                    "meridian",
                    -0.27 + 0.34 * u,
                    -0.05,
                    4.2 + 4 * u,
                    rot(0.24 + u, 0.69 + 0.58 * u, -0.24),
                )
                self.model(
                    "dawn",
                    0.87 - 1.2 * u,
                    0.47 - 0.8 * u,
                    2.4 + 21 * u,
                    rot(0.7, 1.86, -0.7),
                )
            elif i == 1:
                self.model(
                    "scout",
                    0.38 - 0.7 * u,
                    0.45 - 1.2 * u * u,
                    8.0 - 3 * u,
                    rot(0.12 + 1.7 * u, 1.2 - u, -0.27 - u),
                )
            elif i == 2:
                for m in (0, 1):
                    self.model(
                        "scout",
                        -0.5 + 0.24 * m + (0.46 + 1.05 * m) * u * u,
                        0.39 - 0.7 * m,
                        5.0 + 5 * m + 1.7 * u,
                        rot(0.32 + 0.5 * u, 0.85 + 0.11 * m, 0.05),
                    )
            elif i == 3:
                self.model(
                    "dawn",
                    -0.51 + 1.03 * (1 - (1 - u) ** 2),
                    -0.12 + 0.2 * u,
                    4.2 + 5 * u,
                    rot(0.61 - 0.3 * u, 0.5 + 1.1 * u, 0.1),
                )
            elif i == 4:
                self.model(
                    "meridian",
                    0.39 - 0.18 * u,
                    0.04,
                    10 - 4 * u,
                    rot(0.46 * u, 1.05 + 0.4 * u, -0.11),
                )
                self.model(
                    "dawn",
                    -0.74 + 0.16 * sin(u * pi),
                    -0.21,
                    5.7 + 4 * u,
                    rot(0.15, 0.98 - 0.62 * u, 0.44),
                )
            elif i == 5:
                self.model(
                    "meridian",
                    -0.21 + 0.38 * u,
                    -0.1,
                    3.1 + 1.3 * u,
                    rot(0.65 + 1.5 * u, 1.12 + 0.13 * sin(pi * u), 0.21),
                )
            elif i == 6:
                self.model(
                    "scout",
                    -0.65 + 1.13 * u,
                    -0.25 + 1.15 * u * u,
                    5 + 8 * u,
                    rot(-0.25 + u, 1.15, 0.19 + u),
                )
            elif i == 7:
                self.model(
                    "meridian",
                    0.25 - 0.47 * u,
                    0.0,
                    6.4,
                    rot(0.6 * u, 1.1 + 0.98 * u, -0.24),
                )
            elif i == 8:
                self.model(
                    "scout",
                    0.67 - u,
                    -0.04,
                    4.05 + 2 * u,
                    rot(0.2 * u, 2.56 + 0.61 * u, -0.11),
                )
            elif i == 9:
                self.model(
                    "meridian",
                    0.54 - 0.68 * u,
                    0.15 - 0.38 * u,
                    8.0 - 3 * u,
                    rot(u, 0.16 + 1.25 * u, 0.25),
                )
                self.model(
                    "dawn",
                    -0.68 + 0.46 * u,
                    -0.38 + 0.42 * u,
                    3.1 + 6 * u,
                    rot(0.12, 0.88 + 0.91 * u, 0.65),
                )
            else:
                self.model(
                    "dawn",
                    -0.12 + 0.64 * u,
                    -0.05 + 0.34 * u,
                    3.65 + 17 * u * u,
                    rot(0.38, 0.77 + 0.72 * u, 0.28),
                )
        elif j == 0:
            ang = [
                -0.52,
                0.65,
                -0.91,
                -0.74,
                0.61,
                0.24,
                -0.89,
                0.88,
                -0.4,
                0.38,
                -1.05,
            ][i]
            self.model(
                "dawn",
                0.04 + 0.47 * u,
                0.12 + roll * (u - 0.5),
                [4.6 + 4.3 * u, 9 - 4.5 * u, 5.4 + 1.8 * u][i % 3],
                rot(0.35 + 0.34 * u + roll, ang + 0.43 * (u - 0.45), roll + 0.17 * u),
            )
        elif j == 1:
            dest = "meridian" if i in (0, 4, 5, 7, 9, 10) else "scout"
            self.model(
                dest,
                0.35 - 0.29 * u,
                0.07,
                [8.0 - 3.0 * u, 4.6 + 3.5 * u, 6.0 - 1.4 * u][i % 3],
                rot(0.44 * u + i, 0.74 + u * 0.66, 0.3 + roll),
            )
            if i in (2, 6):
                self.model(
                    "scout",
                    -0.85 + 0.53 * u,
                    -0.6 + 0.44 * u,
                    14 + u * 6,
                    rot(0.3 + u, 0.4 + u, 0.3),
                )
        elif j == 5:
            self.model(
                "dawn",
                0.42 + 0.17 * u,
                0.07 + 0.25 * u,
                5.1 + 12 * u,
                rot(0.32 + 0.34 * u, 1.03 + 0.34 * u, 0.29 + roll),
            )
        elif j == 2:
            self.model("dawn", 0.47, 0.09, 8.0 - 3 * u, rot(0.2, 0.98 - 0.7 * u, 0.2))
        elif j == 3:
            self.model("scout", 0.42, 0.18, 5 + 5 * u, rot(1.5 * u, 1.36, 0.43))
        else:
            self.model("meridian", 0.42, 0.1, 9 - 3.2 * u, rot(0.83 * u, 1.11, -0.1))
        self.frame.read_into(self.dst, components=4)
        return ca.ImageSurface.create_for_data(self.dst, ca.FORMAT_RGB24, W, H)
