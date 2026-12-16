"""Recover moving skin and stubble detail from the same camera exposure.

Use only luminance detail at the scale of pores. The performed image retains
all colors, features, mouth shape, teeth and expression. Flow is estimated in
both directions and the effect fades on uncertain or occluded pixels.
"""

import cv2
import numpy as np

OUTER = [
    61,
    185,
    40,
    39,
    37,
    0,
    267,
    269,
    270,
    409,
    291,
    375,
    321,
    405,
    314,
    17,
    84,
    181,
    91,
    146,
]


def lips(session, frame, origin):
    h, w = frame.shape[:2]
    side = round(0.84 * h)
    left = (w - side) // 2
    roi = cv2.resize(
        frame[:side, left : left + side], (256, 256), interpolation=cv2.INTER_AREA
    )
    tensor = roi.astype(np.float32) / 255.0
    (mesh,) = session.run(["Identity"], {"input": tensor[None]})
    pts = mesh.reshape(-1, 3)[OUTER, :2] * (side / 256) + (np.array((left, 0)) - origin)
    return cv2.convexHull(np.rint(pts).astype("int32"))


def align(a, b):
    velocity = cv2.calcOpticalFlowFarneback(a, b, None, 0.5, 3, 23, 3, 5, 1.2, 0)
    return cv2.GaussianBlur(velocity, (0, 0), 2.0)


def transfer(camera, take, alpha, session, amount=0.97):
    """Add detail in place within the existing feather mask. Inputs are RGB."""
    x, y, w, h = cv2.boundingRect((alpha > 0.005).astype("uint8"))
    x -= 16
    y -= 16
    w += 32
    h += 32
    assert x >= 0 and y >= 0 and x + w <= take.shape[1] and y + h <= take.shape[0]
    window = np.s_[y : y + h, x : x + w]
    a = cv2.cvtColor(take[window], cv2.COLOR_RGB2GRAY)
    b = cv2.cvtColor(camera[window], cv2.COLOR_RGB2GRAY)

    # Reserve the whole mouth and a soft margin around both lip contours.
    def outside(image):
        allowed = np.ones(a.shape, "uint8")
        hull = lips(session, image, (x, y))
        left, top, width, height = cv2.boundingRect(hull)
        # Only use a plausible pose inside the designated cast region.
        # In case of doubt keep the whole original performance.
        if not (
            40 < width < 180
            and 5 < height < 110
            and left >= 0
            and top >= 0
            and top + height <= h
            and left + width <= w
        ):
            return np.zeros(a.shape, dtype="f")
        cv2.fillConvexPoly(allowed, hull, 0)
        dist = cv2.distanceTransform(allowed, cv2.DIST_L2, 5)
        return np.clip((dist - 4) / 11.0, 0.0, 1.0)

    forward = align(a, b)
    back = align(b, a)
    grid = np.indices((h, w), dtype="f")[::-1].transpose(1, 2, 0) + forward

    def sample(v):
        return cv2.remap(v, grid, None, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)

    allowed = outside(take) * sample(outside(camera))
    # Use subpixel cycle consistency and local low-frequency agreement.
    error = np.square(forward + sample(back)).sum(-1)

    def low(v):
        return cv2.GaussianBlur(v, (0, 0), 1.35)

    ref = sample(b.astype("f"))
    target = a.astype("f")
    delta = low(ref - target)
    weight = allowed / (1 + error / 4.0 + np.square(delta / 16))
    mix = np.minimum(allowed, low(weight)) * np.clip(alpha[window] * 1.4, 0, 1)
    detail = ((ref - target) - delta).clip(-18, 18)
    take[window] = (
        np.rint(take[window] + (amount * detail * mix)[:, :, None])
        .clip(0, 255)
        .astype("uint8")
    )
