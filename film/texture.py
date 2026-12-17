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


LIDS = [
    33,
    7,
    163,
    144,
    145,
    153,
    154,
    155,
    133,
    173,
    157,
    158,
    159,
    160,
    161,
    246,
    362,
    382,
    381,
    380,
    374,
    373,
    390,
    249,
    263,
    466,
    388,
    387,
    386,
    385,
    384,
    398,
]


def camera_transform(w, h):
    scale = 0.985 * h / 512
    return np.array(
        [
            [scale, 0, 0.503 * w - 256 * scale],
            [0, scale, 0.39 * h - 256 * scale],
            [0, 0, 1],
        ],
        np.float32,
    )


def base_matte():
    yy, xx = np.mgrid[:512, :512]
    radius = np.hypot((xx - 255) / 138, (yy - 332) / 121)
    weight = np.clip((1 - radius) / 0.47, 0, 1)
    return (weight**2 * (3 - 2 * weight)).astype(np.float32)


def landmarks_rgb(session, frame):
    h, w = frame.shape[:2]
    side = round(0.84 * h)
    left = (w - side) // 2
    roi = cv2.resize(
        frame[:side, left : left + side], (256, 256), interpolation=cv2.INTER_AREA
    )
    tensor = roi.astype(np.float32) / 255.0
    (mesh,) = session.run(["Identity"], {"input": tensor[None]})
    return mesh.reshape(-1, 3)[:, :2] * (side / 256) + np.float32((left, 0))


def lips(session, frame, origin):
    pts = landmarks_rgb(session, frame)[OUTER] - origin
    return cv2.convexHull(np.rint(pts).astype("int32"))


def speech_matte(base, poses, crop_to_plate):
    """Cover all of the speaker's mouth even through a turn.

    Construct one stable matte for the whole take. Leave the reference
    matte unchanged when its solid center already covers every lip contour.
    Extend only at risk of a visible seam. No tracking noise is transferred
    to the visible boundary.
    """
    plate_to_crop = cv2.invertAffineTransform(crop_to_plate[:2])
    points = np.vstack(poses).astype("float32").reshape(-1, 1, 2)
    corners = cv2.transform(points, plate_to_crop).reshape(-1, 2)
    h, w = base.shape
    assert np.isfinite(corners).all()
    points = np.rint(corners).astype("int32")
    x, y = points.T
    if x.min() < 60 or x.max() >= w - 60 or y.min() < 60 or y.max() >= h - 60:
        raise ValueError("Lip contour outside the safe crop. Check the camera take.")
    if base[y, x].min() >= 0.999:
        return base
    # Keep the full expression just beyond the original mouth and allow
    # extra room below for the jaw. Feather toward the source in the cheeks.
    support = cv2.convexHull(np.vstack((points, points + np.int32([0, 10]))))
    exterior = np.ones(base.shape, "uint8")
    cv2.fillConvexPoly(exterior, support, 0)
    distance = cv2.distanceTransform(exterior, cv2.DIST_L2, 5)
    t = np.clip((49 - distance) / 40, 0, 1)
    return np.maximum(base, t * t * (3 - 2 * t))


def take_matte(poses, transform):
    """A static envelope around the mouth and below the lowest eyelid.

    The source pose can change sharply during a sideways glance. Compute
    limits over every visible exposure, including blinks and downward looks.
    Bound the dimensions in the same 512 square used in the volumetric model.
    """
    mouth = poses[:, OUTER, :]
    eyes = poses[:, LIDS, :]
    out = speech_matte(base_matte(), mouth, transform)
    inverse = cv2.invertAffineTransform(transform[:2])

    def heights(points):
        return cv2.transform(points.astype("float32").reshape(-1, 1, 2), inverse)[
            :, 0, 1
        ]

    ceiling = float(heights(eyes).max()) + 4
    lip = float(heights(mouth).min()) - 5
    if lip - ceiling < 12:
        raise ValueError(
            "Head movement too large for a static matte. Check the camera take."
        )
    y = np.arange(512, dtype="float32")[:, None]
    t = np.clip((y - ceiling) / min(48, lip - ceiling), 0, 1)
    return np.ascontiguousarray(out * t * t * (3 - 2 * t), dtype="float32")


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
