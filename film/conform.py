"""Finish a single uncut image sequence, never blending across an edit.

24 fps camera plates follow their editorial in/out marks. 25 fps dialogue
follows the recorded voice with no stretch. RIFE interpolates the exact
fractional source time. Apply only a fraction of a neural super-resolution
pass, keeping the low frequencies and natural skin tone of the negative.
"""

import hashlib
import json
import shutil
import sys
import time
from pathlib import Path

import av
import torch
import torch.nn.functional as F
from edit_list import negative, shots, studio
from exposure import resample
from fetch_restoration import folder, models, verify_interpolator

from practicals import (
    lamp_time,
    lamp_cue,
    counter_cue,
    grid_cue,
    rain_light,
    emergency_light,
    array_light,
    receiver_light,
)

torch.set_num_threads(4)
sys.path.insert(0, str(Path("../ComfyUI").resolve()))


def weight(n):
    return folder / Path(models[n][2]).name


def camera():
    from safetensors.torch import load_file

    sys.path.insert(0, str(verify_interpolator().resolve().parent))
    from ifnet import IFNet, detect_rife_config

    d = load_file(str(weight(0)), device="cpu")
    interpolator = IFNet(*detect_rife_config(d), operations=torch.nn)
    interpolator.load_state_dict(d, strict=True)
    return interpolator.eval().cuda().half()


def restore():
    from spandrel import ModelLoader

    d = torch.load(weight(5), map_location="cpu", weights_only=True)["params_ema"]
    net = ModelLoader().load_from_state_dict(d).eval().half().to("cuda")
    assert net.scale == 2
    # Both restoration and input use NHWC storage. Avoid hidden per-layer copies.
    net.model.to(memory_format=torch.channels_last)
    return net


def rgb(frame, repair=None):
    pixels = frame.to_ndarray(format="rgb24")
    if repair:
        pixels = repair(pixels)
    x = torch.from_numpy(pixels)
    return (
        x.to("cuda", non_blocking=True)
        .permute(2, 0, 1)[None]
        .contiguous()
        .half()
        .div_(255)
    )


def stamp(v):
    return (
        (v[0].clamp(0, 1) * 255 + 0.5)
        .byte()
        .permute(1, 2, 0)
        .contiguous()
        .cpu()
        .numpy()
    )


def inbetweens(movie, times, rife, omit=(), repair=None):
    def prepare(frame):
        return F.pad(
            rgb(frame, repair),
            (0, -frame.width % 64, 0, -frame.height % 64),
            mode="replicate",
        )

    stream = movie.streams.video[0].cctx
    images = resample(movie.decode(video=0), times, prepare, rife, omit)
    for value in images:
        yield value[:, :, : stream.height, : stream.width]


def resize(rgb, size):
    return F.interpolate(rgb, size=size, mode="bicubic", align_corners=False)


def develop(pic, net, strength):
    h, w = pic.shape[-2:]
    shape = (2 * h, 2 * w)
    base = resize(pic.float(), shape)
    if net and strength > 0:
        enhanced = net(pic.contiguous(memory_format=torch.channels_last)).float()
        # Suppress low-frequency hue/value shifts and clamp high-contrast
        # changes. This keeps fine detail without repainting eyes and teeth.
        delta = enhanced - base
        lo = F.avg_pool2d(delta, kernel_size=8, stride=8)
        residual = (delta - resize(lo, shape)).clamp(-0.115, 0.115)
        base = base + strength * residual
    h2, w2 = shape
    height = min(h2, w2 * 9 // 16)
    width = min(w2, h2 * 16 // 9)
    top = (h2 - height) // 2
    left = (w2 - width) // 2
    base = base[:, :, top : top + height, left : left + width]
    if (height, width) != (1080, 1920):
        base = resize(base, (1080, 1920))
    return base


def grade(base):
    # Gentle toe, rolled highlights, restrained chroma, and a faint optical
    # bloom confined to sources of light. No synthetic noise or camera shake.
    r, g, b = base.chunk(3, 1)
    y = 0.2126 * r + 0.7152 * g + 0.0722 * b
    bright = (base - 0.61).clamp_min(0).square()
    glow = F.avg_pool2d(bright, kernel_size=8, stride=8)
    glow = F.avg_pool2d(
        glow, kernel_size=7, stride=1, padding=3, count_include_pad=False
    )
    lifted = 0.94 * base + 0.06 * y + 0.012 - 0.034 * (base - 0.57).clamp_min(0)
    lifted += 0.14 * resize(glow, (1080, 1920))
    return lifted - 0.08 * (lifted - 0.8).clamp_min(0)


# Optical reframing per shot in 1080p coordinates. The last number is
# the count of 16x9 blocks, so the scale always preserves proportions.
# The clock needs room above the lamps. Keep the right edge of the set,
# where an observer briefly walks into the shot, outside the composition.
windows = {
    131: [756, 0, 63],  # Stay on his eyes while we hear the decision in voice-over.
    138: [82, 197, 97],  # Keep the focus on the copper windings.
    136: [1, 34, 112],  # Keep the out-of-focus observer outside the gate.
    134: [8, 86, 104],  # Isolate the observer from the light at the right edge.
    0: [8, 10, 113],
    40: [16, 0, 107],
}


def reframe(pic, window):
    if not window:
        return pic
    x, y, size = window
    width, height = size * 16, size * 9
    assert 0 <= x <= 1920 - width and 0 <= y <= 1080 - height
    return resize(pic[:, :, y : y + height, x : x + width], (1080, 1920))


def encode(
    movie,
    path,
    fps,
    times,
    rife,
    net,
    strength,
    proof=False,
    window=None,
    treatment=None,
    omit=(),
):
    path.parent.mkdir(exist_ok=True, parents=True)
    tmp = path.with_suffix(".tmp.mp4")
    start = time.time()
    with av.open(str(tmp), "w") as out:
        v = out.add_stream("libx264", rate=fps)
        c = v.cctx
        c.width = 1920
        c.height = 1080
        c.pix_fmt = "yuv444p"
        c.options = {
            "preset": "veryfast",
            "crf": "10",
            "threads": "4",
            "x264-params": "keyint=30",
        }
        repair = None
        if treatment in ("steady-panel", "cloud-panel", "low-panel"):
            from indicators import Indicators

            repair = Indicators(
                cloud=treatment == "cloud-panel",
                drop=41 if treatment == "low-panel" else 0,
            )
        if treatment == "control-displays":
            from indicators import Monitors

            assert not omit
            with av.open(movie.name) as plate:
                repair = Monitors(
                    f.to_ndarray(format="rgb24") for f in plate.decode(video=0)
                )
        for n, pic in enumerate(inbetweens(movie, times, rife, omit, repair)):
            if proof and n == 2:
                from PIL import Image

                for key, mix in [("base", 0), ("print", strength), ("high", 0.75)]:
                    v0 = develop(pic, net, mix)
                    Image.fromarray(stamp(grade(v0))).save(
                        path.with_name(path.stem + "-" + key + ".png")
                    )
            developed = reframe(develop(pic, net, strength), window)
            if treatment == "three-notes":
                developed = lamp_cue(developed, n)
            if treatment == "reserve":
                developed = developed.flip(-1)
            if treatment in ("dimming", "forty"):
                developed = array_light(developed, n, treatment == "forty")
            if treatment == "radio":
                developed = receiver_light(developed, n)
            if treatment == "blackout":
                developed = emergency_light(developed, n)
            if treatment == "single-pulse":
                developed = counter_cue(developed, n)
            if treatment == "passengers":
                developed = grid_cue(developed, n)
            if treatment in ("rain-elias", "rain-lena"):
                developed = rain_light(
                    developed, 86 if treatment == "rain-elias" else 119
                )
            y = stamp(grade(developed))
            f = av.VideoFrame.from_ndarray(y, format="rgb24")
            f.pts = n
            for p in v.encode(f):
                out.mux(p)
        assert n + 1 == len(times)
        for p in v.encode():
            out.mux(p)
    tmp.replace(path)
    print(
        "Printed",
        path.name,
        len(times),
        round(time.time() - start, 2),
        "s",
        round(torch.cuda.max_memory_allocated() / 2**20),
        "MiB",
        flush=True,
    )


def audition(rife, net):
    for src, mix in [
        ("wan/b-060", 0.14),
        ("wan/b-072", 0.13),
        ("audition/take-00-1", 0.26),
        ("wan/b-076", 0.27),
    ]:
        path = studio / (src + ".mp4")
        if not path.exists():
            continue
        with av.open(str(path)) as movie:
            v = movie.streams.video[0]
            times = [k * float(v.average_rate) / 30 + 11 for k in range(22)]
            encode(
                movie, studio / "proofs" / path.name, 30, times, rife, net, mix, True
            )


people = {
    172,
    170,
    156,
    157,
    158,
    0,
    10,
    12,
    13,
    15,
    19,
    22,
    23,
    36,
    37,
    42,
    *range(60, 75),
    88,
    116,
    124,
    126,
    131,
    132,
    134,
    137,
    139,
    140,
    141,
    143,
    147,
    150,
}
weather = {3, 18, 27, 59, 72, 73, 74, 75, 118, 148, 149}
# Exact source in/out marks recorded in 24p camera frames, inclusive.
# Positive frame positions are 0-based. -1 denotes the final source frame.
marks = {
    114: (6, 47),
    104: (1, 35),
    21: (2, 72),
    106: (21, 62),
    77: (1, 53),
    96: (2, 66),
    91: (2, 61),
    138: (3, 55),
    20: (1, 61),
    99: (5, 59),
    129: (1, 49),
    135: (2, 45),
    137: (2, 42),
    4: (2, 50),
    112: (46, 71),
    118: (2, 38),
    120: (1, 59),
    122: (24, 56),
    0: (2, 53),
    35: (23, 90),
    108: (4, 55),
    110: (2, 36),
    58: (2, 42),
    167: (2, 69),
    165: (26, 83),
    166: (2, 69),
    164: (23, 65),
    170: (5, 91),
    61: (1, 62),
    116: (2, 69),
    73: (8, 66),
    62: (7, 71),
    156: (1, 82),
    40: (1, 62),
    51: (1, 58),
    50: (38, 75),
    158: (2, 54),
    143: (31, 71),
    # Approach, detail, wide. Keep the approach at normal speed, and leave
    # the close view while the red lamp is still firmly on the housing.
    48: (8, 52),
    155: (8, 62),
    72: (15, 51),
    80: (2, 36),
    154: (2, 23),
}


# Single-exposure defects identified in consecutive frames, not edit cuts.
reject = {
    "take-09-0": [
        84
    ],  # Single reflection by the port before sunlight reaches the cabin.
    "take-06-5": [47],  # Broad blue flash during a blink at Control.
    17: [43],  # Specular flash on the watch glass.
    27: [59],  # Bright red flash across one panel.
    95: [49, 50, 51, 52, 53],  # A stray line of blue light on one coil.
    120: [30, 31, 32, 46],  # Bright spot on the tip of the catch.
    24: [36, 37, 78],  # Isolated red streaks across the rotating ring.
    167: [35],  # Cyan reflection on the mounting bracket.
    168: [32],  # Brief light at lower left.
    166: [48],  # A bright streak on the outer edge of the prism bench.
    55: [
        30,
        31,
        38,
        39,
        40,
        41,
    ],  # A stray colored reflection next to the dark detector.
    73: [17, 22, 24, 26],  # Low sun breaks through, abruptly bending the rain at 17.
    156: [
        27,
        28,
        56,
        57,
    ],  # Brief white streak across a cheek and a bright cyan patch above the hair.
    158: [30, 31, 32],  # Brief intruding edge below the foreground chin.
    170: [
        53,
        78,
        79,
    ],  # A white flare behind the ear and a pink spot above the shoulder.
}


def mix_for(shot):
    k = shot.source
    if k in (54, 106):
        return 0.19  # Keep moving speaker mesh from aliasing.
    if k in weather:
        return 0.26
    if k in people:
        return 0.36
    if isinstance(k, str):
        return 0.4
    return 0.53


def positions(shot, total):
    if shot.mode == "dialogue":
        values = [k * 25 / 30 for k in range(shot.frames)]
    elif shot.source == 151:
        assert shot.hz == 24 and shot.frames == 70
        values = [lamp_time(k) for k in range(shot.frames)]
    else:
        start, last = marks.get(shot.source, (1, -2))
        if last < 0:
            last += total
        assert 0 <= start < last < total, (shot, start, last)
        values = [
            start + k * (last - start) / (shot.frames - 1) for k in range(shot.frames)
        ]
    assert len(values) == shot.frames and max(values) <= total - 1
    return values


def expose(shot, rife, net):
    path = negative(shot)
    with path.open("rb") as f:
        fingerprint = hashlib.file_digest(f, "sha256").hexdigest()
    with av.open(str(path)) as movie:
        stream = movie.streams.video[0]
        if path.stem.startswith("iss-"):
            # Each native exposure in these consecutive ISS sequences
            # plays exactly once. Use the prepared unaltered plate here.
            assert (
                stream.frames,
                stream.average_rate,
                stream.width,
                stream.height,
            ) == (shot.frames, shot.hz, 1920, 1080)
            shot.path.parent.mkdir(exist_ok=True, parents=True)
            shutil.copyfile(path, shot.path)
            metadata = dict(
                process=2,
                negative=path.name,
                sha256=fingerprint,
                start=0,
                end=shot.frames - 1,
                duration=shot.frames,
                rate=shot.hz,
                treatment="NASA / ISS",
            )
            shot.path.with_suffix(".json").write_text(
                json.dumps(metadata, indent=2) + "\n"
            )
            return
        assert stream.average_rate == (25 if shot.mode == "dialogue" else 24)
        times = positions(shot, stream.frames)
        mix = mix_for(shot)
        info = dict(
            process=2,
            negative=path.name,
            sha256=fingerprint,
            start=times[0],
            end=times[-1],
            duration=len(times),
            rate=shot.hz,
            mix=mix,
        )
        omit = reject.get(shot.source, [])
        if omit:
            assert all(times[0] < index < times[-1] for index in omit)
            info["omitted"] = omit
        window = windows.get(shot.source)
        if window:
            info["window"] = window
        treatment = {
            "take-10-6": "steady-panel",
            "take-00-0": "steady-panel",
            "take-01-0": "low-panel",
            "take-06-1": "control-displays",
            "take-03-0": "cloud-panel",
            117: "reserve",  # Put the red sector at the low end of the dial.
            136: "dimming",
            21: "forty",
            106: "radio",
            108: "blackout",
            151: "three-notes",
            43: "single-pulse",
            56: "passengers",
            73: "rain-elias",
            72: "rain-lena",
        }.get(shot.source)
        if treatment:
            info["treatment"] = treatment
        if rife == "flow":
            info["process"] = "optical-flow"
        cache = shot.path.with_suffix(".json")
        if (
            shot.path.exists()
            and cache.is_file()
            and json.loads(cache.read_text()) == info
        ):
            return
        encoder = encode
        if rife == "flow":
            from flow import finish

            encoder = finish
        encoder(
            movie,
            shot.path,
            shot.hz,
            times,
            rife,
            net,
            mix,
            window=window,
            treatment=treatment,
            omit=omit,
        )
        cache.write_text(json.dumps(info, indent=2) + "\n")


def conform(rife, net, keys):
    main = list(shots())
    wanted = [
        s
        for s in main
        if not keys or any(s.name.startswith(k) or str(s.source) == k for k in keys)
    ]
    assert wanted, keys
    for s in wanted:
        if (studio / "pause").is_file():
            print("Pause requested.", flush=True)
            return
        expose(s, rife, net)


if __name__ == "__main__":
    with torch.inference_mode():
        rife = camera()
        print("Loaded RIFE", flush=True)
        net = restore()
        print("Loaded Real-ESRGAN", flush=True)
        if "audition" in sys.argv:
            audition(rife, net)
        else:
            conform(rife, net, sys.argv[1:])
