"""Import two genuine orbital shots. No learned upscaling or frame synthesis.

Run from the repository root. The two cut extracts are included in film/orbit.
Use --extract SOURCE_DIRECTORY to re-cut from NASA's original UHD downloads.
Pass --take NAME for a single extract. Only consecutive camera frames, in order.
"""

import argparse
import hashlib
import os
import shutil
import subprocess
from fractions import Fraction
from pathlib import Path

studio = Path("../finish")
negatives = Path("film/orbit")

# Each insert uses the source cadence conformed to a 30 fps projection speed.
# No frame synthesis is applied to either archive negative.
clips = {
    "iss-018": dict(
        url="https://assets.science.nasa.gov/content/dam/science/cds/svs/a030000/a031200/a031281/ISS067_20220817_aurora_2160p25.mp4",
        sha256="fa080ede4119cae342dae5c041e43fc78c7b9f2d4dcc5adeafc264949049d0de",
        rate=Fraction(25),
        start=593,
        count=147,
        filters="crop=2688:1512:436:222",
    ),
    "iss-146": dict(
        url="https://assets.science.nasa.gov/content/dam/science/cds/svs/a030000/a030700/a030771/ISS_View_of_Planet_Earth_2160p.mp4",
        sha256="2a1a22185d14ca07176e6c2d071874ab5a091d4687ebd502316161136f560362",
        rate=Fraction(24000, 1001),
        start=571,
        count=89,
        filters="vflip,hflip,crop=3296:1854:272:152",
    ),
}


def sha256(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def extract(name, source_dir, output):
    data = clips[name]
    original = source_dir / Path(data["url"]).name
    if not original.exists():
        raise FileNotFoundError(f"Expected {original}. Download {data['url']}")
    if sha256(original) != data["sha256"]:
        raise ValueError("The flight footage differs from the specified NASA master.")
    output.parent.mkdir(parents=True, exist_ok=True)
    dst = output.with_suffix(".tmp.mp4")
    # Seek a fraction of a millisecond before the requested exposure.
    t = float(data["start"] / data["rate"]) - 0.0001
    filters = (
        data["filters"] + ",scale=1920:1080:flags=lanczos,setsar=1,settb=1/30,setpts=N"
    )
    subprocess.run(
        [
            os.environ.get("FFMPEG", "ffmpeg"),
            "-v",
            "error",
            "-y",
            "-xerror",
            "-ss",
            f"{t:.6f}",
            "-threads",
            "3",
            "-i",
            original,
            "-an",
            "-vf",
            filters,
            "-frames:v",
            str(data["count"]),
            "-fps_mode",
            "cfr",
            "-r",
            "30",
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            "12",
            "-threads",
            "4",
            "-pix_fmt",
            "yuv420p",
            "-map_metadata",
            "-1",
            "-metadata",
            "comment=Orbital photography courtesy NASA / ISS. See film/README.md.",
            "-movflags",
            "+faststart",
            dst,
        ],
        check=True,
    )
    dst.replace(output)
    print(name, sha256(output))


def verify(name, source_dir):
    """Compare every HD exposure with the corresponding decoded UHD frame."""
    import cv2
    import numpy as np

    d = clips[name]
    src = cv2.VideoCapture(str(source_dir / Path(d["url"]).name))
    out = cv2.VideoCapture(str(negatives / (name + ".mp4")))
    try:
        assert src.isOpened() and out.isOpened()
        assert (
            out.get(cv2.CAP_PROP_FPS) == 30
            and out.get(cv2.CAP_PROP_FRAME_COUNT) == d["count"]
        )
        assert src.set(cv2.CAP_PROP_POS_FRAMES, d["start"])
        w, h, x, y = map(int, d["filters"].split("crop=")[-1].split(":"))

        def small(image):
            return cv2.resize(
                cv2.cvtColor(image, cv2.COLOR_BGR2GRAY),
                (240, 135),
                interpolation=cv2.INTER_AREA,
            ).astype(np.float32)

        scores = []
        for j in range(d["count"]):
            ok1, shot = src.read()
            ok2, hd = out.read()
            assert ok1 and ok2
            if d["filters"].startswith("vflip,hflip"):
                shot = cv2.flip(shot, -1)
            target = small(shot[y : y + h, x : x + w])
            actual = small(hd)
            now = np.abs(actual - target).mean()
            if j:
                # The difference should be smaller than the difference
                # that would result from a dropped or repeated frame.
                assert now < np.abs(actual - previous).mean(), (name, j, now)
            previous = target
            scores.append(np.corrcoef(target.ravel(), actual.ravel())[0, 1])
        assert not out.grab()
        print(name, len(scores), "source matches. Lowest", min(scores))
        assert min(scores) > 0.99
    finally:
        src.release()
        out.release()

    verify_color(name)


def verify_color(name):
    """Cross-check the compositor input against a separate FFmpeg decode."""
    import av
    from camera_color import pixels

    path = negatives / (name + ".mp4")
    cmd = [
        os.environ.get("FFMPEG", "ffmpeg"),
        "-v",
        "error",
        "-threads",
        "2",
        "-i",
        str(path),
        "-vf",
        "scale=in_color_matrix=auto:flags=bilinear",
        "-pix_fmt",
        "bgra",
        "-threads",
        "2",
        "-f",
        "hash",
        "-hash",
        "sha256",
        "pipe:1",
    ]
    expected = (
        subprocess.run(
            cmd,
            stdout=subprocess.PIPE,
            check=True,
        )
        .stdout.decode()
        .strip()
    )
    digest = hashlib.sha256()
    with av.open(str(path)) as source:
        source.streams.video[0].thread_count = 2
        for frame in source.decode(video=0):
            digest.update(pixels(frame).tobytes())
    assert expected == "SHA256=" + digest.hexdigest(), (
        name,
        expected,
        digest.hexdigest(),
    )
    print(name, "camera color conversion matched FFmpeg", digest.hexdigest())


def install(names=()):
    folder = studio / "wan"
    folder.mkdir(exist_ok=True, parents=True)
    for key in clips:
        if names and key not in names and str(int(key[-3:])) not in names:
            continue
        src = negatives / (key + ".mp4")
        dest = folder / src.name
        if not dest.exists() or sha256(dest) != sha256(src):
            shutil.copyfile(src, dest)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--extract", type=Path)
    parser.add_argument("--verify", type=Path)
    parser.add_argument("--take", choices=clips)
    args = parser.parse_args()
    names = [args.take] if args.take else list(clips)
    if args.extract:
        for name in names:
            extract(name, args.extract, negatives / (name + ".mp4"))
    if args.verify:
        for name in names:
            verify(name, args.verify)
    install(names)
