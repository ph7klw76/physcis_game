"""Synchronize the filament lamps and optical counter with their audio cues."""

import math

import torch


def lamp_time(n):
    # Camera and music run at 24 fps. Slow gently after the mechanism catches.
    return 32.7 + 1.589 * n / (1.0 + 0.02265 * n)


def smooth(x):
    x = max(0, min(1, x))
    return x * x * (3 - 2 * x)


def lamp_cue(pic, n):
    h, w = pic.shape[-2:]
    x = torch.arange(w, device=pic.device).float()[None] / w
    y = torch.arange(h, device=pic.device).float()[:, None] / h
    warm = pic.new_tensor([1, 0.49, 0.085])[None, :, None, None]
    for k, (u, v) in enumerate(((0.177, 0.321), (0.501, 0.347), (0.824, 0.346))):
        onset = 24 * (0.11 + 0.52 * k)
        up = smooth((n - onset + 0.5) / 2.4)
        r = ((x - u) / 0.077) ** 2 + ((y - v) / 0.161) ** 2
        bulb = (-0.48 * r.square()).exp()
        halo = (-0.60 * r).exp()
        # Preserve reflections on the rims. Control only the bright filament
        # and the corresponding internal reflection in this piece of glass.
        pic = pic * (1 - (1 - up) * 0.87 * bulb)
        glow = (0.12 if k < 2 else 0.67) * up + 0.38 * math.exp(
            -(((n - onset - 1.7) / 2.1) ** 2)
        )
        texture = (0.60 + 0.48 * pic[:, 0:1]).clamp(0.65, 1)
        pic = pic + (1 - pic).clamp_min(0) * warm * halo * glow * texture
    return pic.clamp(0, 1)


def counter_cue(pic, n):
    """One detection. Use the plate's own glass flare and bench reflection.

    Mask by chroma except for a soft pool at the overexposed white core.
    Keep a little violet spill in the highlights even at rest.
    """
    h, w = pic.shape[-2:]
    x = torch.arange(w, device=pic.device).float()[None] / w
    y = torch.arange(h, device=pic.device).float()[:, None] / h
    _r, g, b = pic.chunk(3, 1)
    color = ((b - g - 0.033) * 3.9).clamp(0, 1)
    # The last receiver tracks slightly upward as the camera approaches it.
    cy = 0.526 - 0.086 * smooth(n / 86)
    rr = ((x - 0.784) / 0.047) ** 2 + ((y - cy) / 0.085) ** 2
    core = torch.exp(-1.4 * rr.square())
    pool = torch.exp(-0.8 * rr)
    mask = torch.maximum(core, color)
    tint = pic.new_tensor([0.046, 0.033, 0.059])[None, :, None, None]
    resting = (pic - tint) * (0.115 - 0.10 * pool) + tint
    up = smooth((n - 6.4) / 3.2) * math.exp(-(max(0, (n - 11) / 8.5) ** 1.32))
    return torch.lerp(pic, resting, mask * (1 - up)).clamp(0, 1)


def grid_cue(pic, n):
    """Drop the last two lamps, then let the room light die back naturally."""
    h, w = pic.shape[-2:]
    x = torch.arange(w, device=pic.device).float()[None] / w
    y = torch.arange(h, device=pic.device).float()[:, None] / h
    r, g, _b = pic.chunk(3, 1)
    cool = ((g - r - 0.015) * 6).clamp(0, 1)
    fall = smooth((n - 12) / 5)
    last = smooth((n - 21) / 5)
    off = fall + (last - fall) * ((x - 0.82) / 0.04).clamp(0, 1)
    for u, v in ((0.785, 0.64), (0.905, 0.693)):
        rr = ((x - u) / 0.036) ** 2 + ((y - v) / 0.072) ** 2
        cool = torch.maximum(cool, torch.exp(-0.9 * rr.square()))
    tint = pic.new_tensor([0.077, 0.053, 0.045])[None, :, None, None]
    rim = (0.047 * pic + tint) * (0.45 + 0.55 * smooth((63 - n) / 21))
    return torch.lerp(pic, rim, off * cool * ((y - 0.36) * 12).clamp(0, 1)).clamp(0, 1)


def rain_light(pic, target):
    """Steady the backlight behind real motion in the rain.

    Meter a rectangle clear of both faces. Apply one soft feathered exposure
    correction only on that side. Do not average the drops across frames.
    """
    h, w = pic.shape[-2:]
    x = torch.arange(w, device=pic.device).float()[None] / w
    y = torch.arange(h, device=pic.device).float()[:, None] / h
    sample = pic[:, :, h // 18 : h // 2 : 4, w // 38 : round(0.307 * w) : 4]
    luma = (sample.mean((2, 3)) * sample.new_tensor([0.299, 0.587, 0.114])).sum()
    gain = ((target / 255) / luma.clamp_min(0.1)).clamp(0.73, 1.4)
    edge = ((0.422 - x) / 0.14).clamp(0, 1)
    fall = ((0.825 - y) / 0.29).clamp(0, 1)
    weight = edge.square() * (3 - 2 * edge) * fall.square() * (3 - 2 * fall)
    return (pic * (1 + 0.94 * (gain - 1) * weight)).clamp(0, 1)
