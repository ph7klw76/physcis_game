"""Restore cockpit indicators on Dawn and blue displays at Control.

Track the instrument housing around the lamps, excluding their changing
light from registration. Only replace the lamps and spill, using the first
clean exposure of this same take. Nothing on the actor is sampled or changed.
"""

import numpy as np
from scipy.ndimage import map_coordinates
from scipy.signal import correlate


def peak(scores):
    """Subpixel maximum of a local three-point parabola on each axis."""
    y, x = np.unravel_index(scores.argmax(), scores.shape)
    if x == 0 or x == scores.shape[1] - 1 or y == 0 or y == scores.shape[0] - 1:
        raise ValueError("Panel moved beyond the tracking window")

    def offset(a, b, c):
        return 0.5 * (a - c) / min(-1e-6, a - 2 * b + c)

    return np.array(
        [y + offset(*scores[y - 1 : y + 2, x]), x + offset(*scores[y, x - 1 : x + 2])]
    )


class Indicators:
    clean = None

    def __init__(self, cloud=False, drop=0):
        self.cloud = cloud
        self.drop = drop

    def setup(self, frame):
        h, w, _ = frame.shape
        assert (h, w) == (608, 1088)
        self.margin = m = 8 if self.cloud else 26
        self.left = left = 9 if self.cloud else 34
        self.y, self.x = np.mgrid[320:480, left:218].astype(np.float32)
        top = 320 + self.drop
        self.patch = np.s_[top : top + 160, left:218]
        self.search = np.s_[top - m : top + 160 + m, left - m : 218 + m]
        self.clean = frame[self.search].astype(np.float32)
        self.radius = np.hypot(
            (self.x - 125) / 69, (self.y - 403 + 0.16 * (self.x - 125)) / 46
        )
        # Estimate translation by least squares on the surrounding metal.
        self.weight = np.clip(4 * (self.radius - 1.05), 0, 1)
        if self.cloud:
            # This lens sees sky reflections along the window. Track
            # the screw below the sill, clear of both the sky and the lamps.
            self.weight = ((self.x < 34) & (self.y > 377) & (self.y < 404)).astype(
                np.float32
            )
        target = frame[self.patch].mean(2, dtype=np.float32)
        self.template = target * self.weight

    def track(self, frame):
        source = frame[self.search].mean(2, dtype=np.float32)
        score = 2 * correlate(
            source, self.template, mode="valid", method="fft"
        ) - correlate(source * source, self.weight, mode="valid", method="fft")
        return peak(score) - self.margin

    def __call__(self, frame):
        if self.clean is None:
            self.setup(frame)
            return frame
        dy, dx = self.track(frame)
        y = self.y - dy
        x = self.x - dx
        radius = np.hypot((x - 125) / 82, (y - 403 + 0.16 * (x - 125)) / 58)
        if self.cloud:
            radius = np.hypot((x - 91) / 97, (y - 415 + 0.23 * (x - 91)) / 51)
        weight = np.clip((1 - radius) / 0.33, 0, 1)
        weight = weight**2 * (3 - 2 * weight)
        # Stay outside the nearer shoulder in the captain's close-up.
        guard = np.clip((183 - x - 0.68 * (y - 417)) / 17, 0, 1)
        if self.cloud:
            boundary = self.x + self.y
            guard = np.clip((539 - boundary) / 4, 0, 1)
            # Hold out the warm cloth as it moves in front of the
            # panel. Suppress the green fringe right up to its edge.
            patch = frame[self.patch].astype(np.float32)
            spill = np.clip((patch[..., 1] - patch[..., 0] + 7) / 12, 0, 1)
            spill *= np.clip((557 - boundary) / 5, 0, 1)
            guard = np.maximum(guard, spill)
            guard *= np.clip((self.x - self.left) / 16, 0, 1)
            # Extend the last pixels of dark metal in the first exposure,
            # never a copy of the original sleeve.
            extra = np.maximum(x + y - 537, 0) / 2
            x, y = x - extra, y - extra
        weight *= guard**2 * (3 - 2 * guard)
        mask = weight > 0
        coords = (y[mask] - 320 + self.margin, x[mask] - self.left + self.margin)
        region = frame[self.patch]
        for index in range(3):
            channel = region[..., index]
            value = map_coordinates(
                self.clean[..., index], coords, order=1, mode="nearest"
            )
            channel[mask] = np.rint(
                channel[mask] * (1 - weight[mask]) + value * weight[mask]
            ).astype(np.uint8)
        return frame


class Monitors:
    """Reduce rapid changes on the two distant blue displays at Control.

    The silhouette of the operator passes in front of the displays. Compute
    a normalized temporal convolution only over exposures where the display
    color is visible. Use the current exposure as the holdout for the
    operator so their moving wrist and head never leave a trail.
    """

    region = np.s_[252:442, :278]

    def __init__(self, frames):
        from scipy.ndimage import gaussian_filter1d

        stack = np.stack([frame[self.region].copy() for frame in frames]).astype("f")
        _, h, w, c = stack.shape
        assert (h, w, c) == (190, 278, 3)
        y, x = np.mgrid[:h, :w]
        edge = np.clip(np.minimum.reduce([w - 1 - x, h - 1 - y, y]) / 18, 0, 1)
        confidence = np.clip((stack[..., 2] - stack[..., 0] - 12) / 35, 0, 1)
        alpha = confidence**2 * (3 - 2 * confidence)

        def smooth(data):
            return gaussian_filter1d(data, 2.4, axis=0, mode="reflect")

        weight = smooth(alpha)
        blend = (edge[None] * alpha * np.minimum(1, weight * 2))[..., None].astype("f")
        avg = smooth(stack * alpha[..., None]) / np.maximum(weight[..., None], 1e-5)
        fixed = np.rint(stack + (avg - stack) * blend).clip(0, 255).astype("uint8")
        self.frames = iter(fixed)

    def __call__(self, frame):
        frame[self.region] = next(self.frames)
        return frame
