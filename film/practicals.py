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


def emergency_light(pic, n):
    """Cut the three circuits in depth on Lena's line about the lights.

    The distant door lamp is on the emergency bus. Separate it from the
    two wall lamps by position and their reflected light by wavelength.
    Leave enough red bounce to see the bulkhead after the filament dies.
    """
    h, w = pic.shape[-2:]
    x = torch.arange(w, device=pic.device).float()[None] / w
    y = torch.arange(h, device=pic.device).float()[:, None] / h
    r, g, b = pic.chunk(3, 1)
    # A blue rotating source crosses the lens erratically on this plate.
    # Protect the warm practicals and their white, clipped cores.
    pic = torch.cat(
        (r, torch.minimum(g, r + 0.026), torch.minimum(b, 0.86 * g + 0.019)), 1
    )
    wall = smooth((n - 34) / 5)
    overhead = smooth((n - 46) / 4)
    tungsten = smooth((n - 57) / 9)
    # Keep the ceiling fixture and its spill until the second breaker.
    ceiling = ((0.22 - y) * 13).clamp(0, 1) * ((x - 0.46) * 8).clamp(0, 1)
    # The pool of warm light on the left includes the packing cases below it.
    practical = ((0.375 - x) * 7).clamp(0, 1)
    practical = practical.square() * (3 - 2 * practical)
    cut = wall + (overhead - wall) * ceiling
    cut = cut * (1 - practical) + tungsten * practical
    # A very small moving red telltale survives above the porthole.
    v = 0.369 - 0.012 * n / 131
    rr = ((x - 0.63) / 0.021) ** 2 + ((y - v) / 0.028) ** 2
    safe = 0.69 * (-0.8 * rr).exp() + 0.25 * (-0.037 * rr).exp()
    amber = pic.new_tensor([0.94, 0.73, 0.65])[None, :, None, None]
    # On the unlit wall, keep the red rim and dim the hot cores faster
    # than shadow detail. Tungsten cools briefly through orange.
    dark = pic * (0.51 / (1 + 3.25 * pic.clamp(0, 1))) * amber
    dark += pic.new_tensor([0.006, 0.010, 0.016])[None, :, None, None]
    dusk = torch.lerp(pic, dark, cut * (1 - safe))
    return (
        dusk * (1 - 2.9 * tungsten * (1 - tungsten) * practical * (1 - amber))
    ).clamp(0, 1)


def array_light(pic, n, wide=False):
    """The passenger lights lose power over the captain's question.

    Keep the room light on the glass. The cyan reflection on the rail and
    the white cores fall with their source. This is a brownout, distinct
    from the complete extinction of the final two bulbs in the hold.
    """
    r, g, b = pic.chunk(3, 1)
    h, w = pic.shape[-2:]
    x = torch.arange(w, device=pic.device).float()[None] / w
    y = torch.arange(h, device=pic.device).float()[:, None] / h
    cyan = ((torch.minimum(g, b) - r - 0.007) * 4.2).clamp(0, 1)
    band = ((0.159 - abs(y - 0.54)) * 12).clamp(0, 1)
    white = ((g - 0.52) * 3).clamp(0, 1) * band * ((x - 0.315) * 17).clamp(0, 1)
    if wide:
        white = (
            ((g - 0.59) * 3).clamp(0, 1)
            * ((x - 0.1) * 10).clamp(0, 1)
            * ((0.91 - x) * 10).clamp(0, 1)
        )
    mask = torch.maximum(cyan, white)
    # Far bulbs fade first. The front lamp briefly tries to recover.
    offset = 9 * (x - 0.45)
    fall = ((n + offset - 37) / 56).clamp(0, 1)
    fall = fall.square() * (3 - 2 * fall)
    amount = 0.67 * fall + 0.20 * math.exp(-(((n - 52) / 8) ** 2))
    if wide:
        # The roll call comes before the brownout. Let the lamps recover
        # their full light in a wave across the grid as the signal arrives.
        rise = ((n - 20 * x - 13 * y + 5) / 34).clamp(0, 1)
        amount = 0.49 * (1 - rise.square() * (3 - 2 * rise))
    floor = pic.new_tensor([0.037, 0.065, 0.077])[None, :, None, None]
    dark = 0.086 * pic + floor
    return torch.lerp(pic, dark, mask * amount).clamp(0, 1)


def receiver_light(pic, n):
    """Key the return light to the two fragments after 'the channel is…'.

    The break, the name and the second phrase are timed at 30 fps to
    Lena's dry recording. The lamp holds across ordinary syllable gaps.
    Only the glass and its own reflection on the enamel are affected.
    """
    opening = 1 - smooth((n + 0.4) / 4)
    name = smooth((n - 25) / 4) * (1 - smooth((n - 48) / 5))
    reply = smooth((n - 59) / 4) * (1 - smooth((n - 113) / 5))
    amount = 1 - (opening + name + reply)
    if amount == 0:
        return pic
    h, w = pic.shape[-2:]
    x = torch.arange(w, device=pic.device).float()[None] / w
    y = torch.arange(h, device=pic.device).float()[:, None] / h
    r, g, b = pic.chunk(3, 1)
    region = ((0.151 - abs(x - 0.47)) * 24).clamp(0, 1)
    region = region * ((y - 0.62) * 9).clamp(0, 1)
    red = ((r - torch.maximum(g, b) + 0.002) * 11).clamp(0, 1)
    # Retain the bright specular highlight and some transmission in the lens.
    glass = torch.cat([0.095 * r, 0.23 * g, 0.50 * b], 1)
    glass = (
        glass
        + 0.28 * torch.minimum(g, b)
        + pic.new_tensor([0.005, 0.015, 0.035])[None, :, None, None]
    )
    return torch.lerp(pic, glass, amount * red * region).clamp(0, 1)
