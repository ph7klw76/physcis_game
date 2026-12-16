"""Sunlit rain behind the landing close-ups.

Drops in each depth interval travel at terminal speed. Render projected
paths over a finite shutter interval with increasing blur away from focus.
Restrict replacement to a soft matte on the backlit side of each shot.
"""

import cv2
import numpy as np
from scipy.ndimage import gaussian_filter1d


def smooth(t):
    s = np.clip(t, 0, 1)
    return s * s * (3 - 2 * s)


class Shower:
    def __init__(self, shot):
        assert shot.source in (72, 73)
        self.elias = shot.source == 73
        rng = np.random.default_rng(991 + shot.source)
        self.w, self.h = 928, 1080
        self.layers = []
        # z in metres, circle of confusion in pixels. Six independent volumes,
        # a long lens and modest overcrank for a slightly slow-motion landing.
        for z, count, blur, power in [
            (1.78, 53, 0.78, 1.45),
            (1.90, 94, 1.13, 1.1),
            (2.14, 175, 1.68, 0.9),
            (2.56, 190, 2.35, 0.6),
            (3.06, 244, 3.15, 0.53),
            (3.80, 304, 4.2, 0.41),
        ]:
            dist = rng.uniform(0.94 * z, 1.06 * z, count)
            focal = 4480
            r = rng.uniform(0.36, 1.0, count)
            velocity = 3.05 + 4.48 * r
            speed = focal * velocity / (61 * dist)
            length = speed * rng.uniform(0.42, 0.60, count)
            dx = rng.normal(-0.063 if self.elias else 0.021, 0.011, count)
            x = rng.uniform(-200, self.w + 200, count)
            y = rng.uniform(0, self.h + 310, count)
            phase = rng.uniform(0, 2 * np.pi, count)
            level = r**2.3 * rng.uniform(0.25, 1.3, count) * power
            self.layers.append((blur, speed, length, dx, x, y, level, phase))
        self.y, self.x = np.ogrid[: self.h, : self.w]
        self.x = self.x.astype(np.float32)
        self.y = self.y.astype(np.float32)
        self.warm = np.array([1.19, 0.77, 0.42], np.float32)
        self.light = (0.72 + 0.61 * np.exp(-self.x / 443)) * (
            0.97 - 0.32 * self.y / self.h
        )

    def matte(self, n):
        if self.elias:
            # Leave a safety strip for the rim of the hair and shoulder.
            turn = smooth((n - 31) / 16)
            right = np.interp(
                np.arange(self.h, dtype=np.float32) * 188 / self.h,
                [
                    0,
                    20,
                    46,
                    64,
                    74,
                    81,
                    93,
                    103,
                    114,
                    119,
                    124,
                    130,
                    138,
                    146,
                    153,
                    168,
                ],
                np.array(
                    [
                        139,
                        137,
                        136,
                        135,
                        133,
                        117,
                        101,
                        91,
                        88,
                        81,
                        75,
                        66,
                        33,
                        15,
                        0,
                        -11,
                    ]
                )
                - np.array([19, 27, 30, 28, 23, 14, 12, 12, 9, 8, 10, 11, 8, 6, 5, 5])
                * turn,
            )
        else:
            right = np.interp(
                np.arange(self.h, dtype=np.float32) * 188 / self.h,
                [0, 21, 35, 52, 62, 83, 103, 114, 128, 151, 159, 176, 188],
                [159, 141, 129, 124, 113, 111, 112, 122, 125, 125, 122, 106, 102],
            )
        diff = right.astype(np.float32)[:, None] * 1920 / 334 - self.x
        alpha = smooth((diff + 16) / 85)
        # Feather in both directions across the sloping shoulder.
        if self.elias:
            blur = cv2.GaussianBlur(alpha[::4, ::4].copy(), (0, 0), 8)
            feather = cv2.resize(blur, (self.w, self.h))
            alpha = np.minimum(smooth((diff + 16) / 65), feather)
        # Keep the top of the rim light and the foreground clear as they move.
        return alpha * smooth((815 - self.x) / 65) * (0.91 if self.elias else 0.72)

    def rain(self, n):
        exposure = np.zeros((self.h, self.w), np.float32)
        for blur, speed, length, dx, x0, y0, level, phase in self.layers:
            drop = y0 + speed * n
            cycle = np.floor(drop / (self.h + 310))
            y = drop % (self.h + 310) - 155
            # Replenish the column offscreen. Never wrap a falling drop
            # into view from the side of the matte.
            x = (x0 + 200 + y * dx + cycle * 709.3) % (self.w + 400) - 200
            x += 4 * np.sin(0.16 * n + phase)
            glow = level * (
                0.89 + 0.16 * np.sin(phase + n * 0.37) + 0.08 * np.sin(x * 0.45 + phase)
            )
            a = np.zeros(exposure.shape, np.uint8)
            for X, Y, L, D, V in zip(x, y, length, dx, glow):
                if X < -8 or X > self.w + 8 or Y < -130 or Y > self.h + 125:
                    continue
                start = (round((X - D * L * 0.5) * 16), round((Y - L * 0.5) * 16))
                stop = (round((X + D * L * 0.5) * 16), round((Y + L * 0.5) * 16))
                cv2.line(
                    a, start, stop, float(V * 156), 1, lineType=cv2.LINE_AA, shift=4
                )
            exposure += (
                cv2.GaussianBlur(a.astype(np.float32), (0, 0), blur, sigmaY=blur * 1.65)
                * blur
                * (1.47 / 156)
            )
        return exposure * self.light * 1.9

    def background(self, rgb):
        low = cv2.resize(rgb[:, : self.w], (232, 270), interpolation=cv2.INTER_AREA)
        low = cv2.erode(low, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 3)))
        return cv2.GaussianBlur(low, (0, 0), 1.5).astype(np.float32)

    def prepare(self, frames):
        # A low percentile is robust to the bright drop streaks in camera.
        backdrop = np.stack([self.background(pic) for pic in frames])
        self.back = np.percentile(backdrop, 46, axis=0).astype(np.float32)
        self.slow = gaussian_filter1d(backdrop, sigma=3.25, axis=0)

    def apply(self, frame, n):
        mask = self.matte(n)
        light = self.rain(n)
        low = 0.64 * self.back + 0.36 * self.slow[n]
        bg = cv2.resize(low, (self.w, self.h), interpolation=cv2.INTER_CUBIC) / 255
        drops = light[..., None] * self.warm
        lit = bg + np.clip((1.15 - bg) * (1 - np.exp(-drops)), 0, 1)
        old = frame[:, : self.w]
        # The solar disc and the lens ghosts belong to the photography.
        if not self.elias:
            beam = smooth((self.x + self.y * 2 - 165) / 130)
            mask *= 0.08 + 0.92 * beam
        old[:] = np.clip(
            old + (lit * 255 - old) * mask[..., None] + 0.5, 0, 255
        ).astype(np.uint8)
        return frame
