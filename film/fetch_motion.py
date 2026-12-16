"""Fetch only the two pinned safetensors for the optional offline motion studio."""

import hashlib
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sources = [
    (
        "Lightricks/LTX-Video",
        "8984fa25007f376c1a299016d0957a37a2f797bb",
        "ltxv-2b-0.9.8-distilled-fp8.safetensors",
        "d6d8fa8ed3a98346787c2503ac80fb5d7cebcf80e356b79a2ba361fbadf97e15",
    ),
    (
        "comfyanonymous/flux_text_encoders",
        "6af2a98e3f615bdfa612fbd85da93d1ed5f69ef5",
        "t5xxl_fp8_e4m3fn.safetensors",
        "7d330da4816157540d6bb7838bf63a0f02f573fc48ca4d8de34bb0cbfd514f09",
    ),
]


def fetch(row):
    repo, rev, name, digest = row
    path = Path("../renders") / name
    source = path if path.exists() else Path(str(path) + ".part")
    if not path.exists():
        url = f"https://huggingface.co/{repo}/resolve/{rev}/{name}?download=true"
        subprocess.run(
            [
                "curl",
                "-fsSL",
                "--retry",
                "3",
                "-C",
                "-",
                "-o",
                str(path) + ".part",
                url,
            ],
            check=True,
        )
    with source.open("rb") as f:
        if hashlib.file_digest(f, "sha256").hexdigest() != digest:
            raise ValueError(name)
    if source != path:
        source.replace(path)
    print("Verified", name, flush=True)


if __name__ == "__main__":
    with ThreadPoolExecutor(2) as pool:
        list(pool.map(fetch, sources))
