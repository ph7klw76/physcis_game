"""Encode lightweight copies of the source plates for the website."""

import os
import subprocess
from pathlib import Path

for source in [Path("src/console.png"), *Path("film/cast").glob("archive-*.png")]:
    subprocess.run(
        [
            os.environ.get("FFMPEG", "ffmpeg"),
            "-v",
            "error",
            "-y",
            "-i",
            source,
            "-frames:v",
            "1",
            "-c:v",
            "libwebp",
            "-quality",
            "86",
            "-compression_level",
            "6",
            Path("src") / (source.stem + ".webp"),
        ],
        check=True,
    )


# Use one full-frame crop per entry. Atlas cards never fetch entire motion masters.
def encode_still(src, index, path):
    x = index % 2
    y = (index // 2) % 2
    subprocess.run(
        [
            os.environ.get("FFMPEG", "ffmpeg"),
            "-v",
            "error",
            "-y",
            "-i",
            src,
            "-vf",
            f"crop=trunc(iw/2)-14:trunc(ih/2)-14:{x}*trunc(iw/2)+7:{y}*trunc(ih/2)+7",
            "-frames:v",
            "1",
            "-c:v",
            "libwebp",
            "-quality",
            "87",
            "-compression_level",
            "5",
            path,
        ],
        check=True,
    )


for i, unit in enumerate(
    [
        "exterior",
        "exterior",
        "unit",
        "unit",
        "unit",
        "exterior",
        "exterior",
        "unit",
        "exterior",
        "exterior",
    ],
    1,
):
    encode_still(
        Path("film/cast") / f"{unit}-{i // 4}.png", i, Path("src") / f"case-{i}.webp"
    )
for n in range(4):
    encode_still("film/cast/lab.png", n, Path("src") / f"lab-{n}.webp")
