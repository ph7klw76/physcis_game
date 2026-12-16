"""Verify pinned model data in a sibling directory. No downloaded code is executed."""

import hashlib
import json
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

folder = Path("../finish/models")
folder.mkdir(parents=True, exist_ok=True)
models = json.loads(Path("film/restoration-models.json").read_text())


def fetch(row, output=None):
    repo, rev, rel, digest = row
    file = folder / Path(rel).name if output is None else output
    file.parent.mkdir(parents=True, exist_ok=True)
    url = (
        f"https://huggingface.co/{repo}/resolve/{rev}/{rel}?download=true"
        if repo != "github"
        else rev
    )
    source = file if file.exists() else file.with_suffix(".part")
    if source != file:
        subprocess.run(
            ["curl", "-fsSL", "--retry", "4", "-C", "-", "-o", str(source), url],
            check=True,
        )
    with source.open("rb") as f:
        if hashlib.file_digest(f, "sha256").hexdigest() != digest:
            raise ValueError(file)
    if source != file:
        source.replace(file)
    print("Verified", file, flush=True)


# ComfyUI's newer interpolation module can run on the same torch installation.
# Verify its exact text before it is imported by the offline conform pass.
ifnet_path = folder.parent / "ifnet.py"
ifnet_digest = "854b808a425d01a82df2395cb925d7a5dab86669c62485f95fb790736ced11a3"


def verify_interpolator(download=False):
    if not ifnet_path.exists() and download:
        data = subprocess.check_output(
            [
                "curl",
                "-fsSL",
                "--retry",
                "4",
                "https://raw.githubusercontent.com/Comfy-Org/ComfyUI/c5296d65ddca51fbef3d1dc226f47e720ab8a110/comfy_extras/frame_interpolation_models/ifnet.py",
            ]
        )
    else:
        data = ifnet_path.read_bytes()
    data = data.replace(b"\r\n", b"\n")
    if hashlib.sha256(data).hexdigest() != ifnet_digest:
        raise ValueError("Interpolation module does not match the reviewed revision")
    if not ifnet_path.exists():
        ifnet_path.write_bytes(data)
    return ifnet_path


def speech(align=False):
    if align:
        repo = "facebook/wav2vec2-base-960h"
        revision = "22aad52d435eb6dbaf354bdad9b0da84ce7d6156"
        pins = json.loads(Path("film/alignment-pins.json").read_text())
        root = folder.parent / "align"
    else:
        repo = "Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice"
        revision = "0c0e3051f131929182e2c023b9537f8b1c68adfe"
        pins = json.loads(Path("film/voice-pins.json").read_text())
        root = folder.parent / "voice"
    for rel, digest in pins.items():
        assert (root / rel).resolve().is_relative_to(root.resolve())
        fetch([repo, revision, rel, digest], root / rel)


if __name__ == "__main__":
    if "--voices" in sys.argv or "--align" in sys.argv:
        speech("--align" in sys.argv)
        sys.exit(0)
    verify_interpolator(download=True)
    with ThreadPoolExecutor(2) as pool:
        list(
            pool.map(
                fetch,
                [models[int(a)] for a in sys.argv[1:]] if len(sys.argv) > 1 else models,
            )
        )
