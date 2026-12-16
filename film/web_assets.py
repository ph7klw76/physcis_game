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
