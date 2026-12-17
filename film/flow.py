"""CPU alternative for finishing short camera shots during performance rendering.

Estimate motion on a reduced luminance pyramid, then sample both originals at
the destination time. Decode and interpolate only within one shot. The same
rejected exposures, edit clock and practical light masks apply in both paths.
"""

import time
import cv2
import numpy as np
import torch
import av
from exposure import resample
from practicals import emergency_light, array_light, receiver_light
from indicators import Indicators, Monitors


def finish(
    movie, path, fps, times, rife, net, strength, window=None, treatment=None, omit=()
):
    if treatment not in (
        None,
        "steady-panel",
        "cloud-panel",
        "low-panel",
        "control-displays",
        "reserve",
        "blackout",
        "radio",
        "dimming",
        "forty",
    ):
        raise ValueError(f"{treatment} needs the RIFE finishing pass")
    t = time.time()
    path.parent.mkdir(exist_ok=True, parents=True)
    tmp = path.with_suffix(".tmp.mp4")
    repair = None
    if treatment in ("steady-panel", "cloud-panel", "low-panel"):
        repair = Indicators(
            cloud=treatment == "cloud-panel", drop=41 if treatment == "low-panel" else 0
        )
    elif treatment == "control-displays":
        assert not omit
        with av.open(movie.name) as src:
            repair = Monitors(f.to_ndarray(format="rgb24") for f in src.decode(video=0))
    stream = movie.streams.video[0]
    stream.thread_count = 2
    w, h = stream.width, stream.height
    dh = min(w * 9 // 16, h)
    dw = min(h * 16 // 9, w)
    if window:
        dx, dy, size = window
        x = (w - dw) // 2 + round(dx * dw / 1920)
        y = (h - dh) // 2 + round(dy * dh / 1080)
        dw, dh = round(dw * size / 120), round(dh * size / 120)
    else:
        x = (w - dw) // 2
        y = (h - dh) // 2
    gx, gy = np.meshgrid(np.arange(w, dtype="f"), np.arange(h, dtype="f"))
    grid = cv2.merge((gx, gy))

    def prepare(f):
        v = f.to_ndarray(format="rgb24")
        if repair is not None:
            v = repair(v)
        small = cv2.cvtColor(
            cv2.resize(v, (256, 144), interpolation=cv2.INTER_AREA), cv2.COLOR_RGB2GRAY
        )
        return v, small

    def blend(a, b, timestep):
        z = timestep
        flow = cv2.calcOpticalFlowFarneback(a[1], b[1], None, 0.5, 3, 13, 2, 5, 1.2, 0)
        flow[..., 0] *= w / 256
        flow[..., 1] *= h / 144
        motion = cv2.resize(flow, (w, h))
        aa = cv2.remap(
            a[0],
            cv2.addWeighted(grid, 1, motion, -z, 0),
            None,
            cv2.INTER_LINEAR,
            borderMode=cv2.BORDER_REPLICATE,
        )
        bb = cv2.remap(
            b[0],
            cv2.addWeighted(grid, 1, motion, 1 - z, 0),
            None,
            cv2.INTER_LINEAR,
            borderMode=cv2.BORDER_REPLICATE,
        )
        return cv2.addWeighted(aa, 1 - z, bb, z, 0), None

    values = np.arange(256, dtype="f") / 255
    curve = (
        values
        + 0.012
        - 0.034 * np.maximum(0, values - 0.57)
        - 0.08 * np.maximum(0, values - 0.8)
    )
    lut = np.clip(np.rint(curve * 255), 0, 255).astype("uint8")
    with av.open(str(tmp), "w") as out:
        st = out.add_stream("libx264", rate=fps)
        st.width = 1920
        st.height = 1080
        st.pix_fmt = "yuv444p"
        st.options = {
            "crf": "12",
            "preset": "ultrafast",
            "threads": "2",
            "x264-params": "keyint=30",
        }
        for n, (a, _) in enumerate(
            resample(movie.decode(video=0), times, prepare, blend, omit)
        ):
            pic = a[y : y + dh, x : x + dw]
            lo = cv2.GaussianBlur(pic, (5, 5), 0.95)
            pic = cv2.addWeighted(pic, 1 + strength * 0.64, lo, -strength * 0.64, 0)
            if treatment == "reserve":
                pic = cv2.flip(pic, 1)
            if treatment in ("dimming", "forty", "radio", "blackout"):
                rgb = torch.from_numpy(pic).permute(2, 0, 1)[None].float() / 255
                if treatment == "radio":
                    rgb = receiver_light(rgb, n)
                elif treatment == "blackout":
                    rgb = emergency_light(rgb, n)
                else:
                    rgb = array_light(rgb, n, treatment == "forty")
                pic = (rgb[0].permute(1, 2, 0) * 255 + 0.5).byte().contiguous().numpy()
            pic = cv2.resize(
                cv2.LUT(pic, lut), (1920, 1080), interpolation=cv2.INTER_CUBIC
            )
            f = av.VideoFrame.from_ndarray(pic, format="rgb24")
            f.pts = n
            for p in st.encode(f):
                out.mux(p)
        assert n + 1 == len(times)
        for p in st.encode():
            out.mux(p)
    tmp.replace(path)
    print("Developed", path.stem, round(time.time() - t, 2), flush=True)


def main():
    import sys
    from edit_list import shots, negative
    from conform import expose
    from concurrent.futures import ThreadPoolExecutor

    cv2.setNumThreads(1)
    torch.set_num_threads(1)
    allshots = list(shots())

    def chosen(s):
        return any(s.name.startswith(k) for k in sys.argv[1:])

    todo = [s for s in allshots if chosen(s)]
    if not todo:
        raise SystemExit("Select camera prefixes, e.g. python film/flow.py ep01")

    def run(s):
        expose(s, "flow", None)

    with ThreadPoolExecutor(2) as workers:
        while todo:
            ready = [s for s in todo if negative(s).exists()]
            if not ready:
                if "--wait" not in sys.argv:
                    raise FileNotFoundError(negative(todo[0]))
                print("Awaiting", todo[0].name, len(todo), flush=True)
                time.sleep(5)
                continue
            ready = ready[:2]
            list(workers.map(run, ready))
            for s in ready:
                todo.remove(s)
    print("Complete", flush=True)


if __name__ == "__main__":
    main()
