"""Produce the negatives called for in the edit list. Run from the repo root."""

import gc
import json
import sys
import time
from dataclasses import dataclass
from pathlib import Path

from iss import install
from photography import Camera, action, index, mm, text, torch


@dataclass(frozen=True)
class CameraSetup:
    shot: int
    width: int
    height: int
    frames: int
    seed: int
    steps: int = 7
    power: float = 0.87
    shift: float = 6.2


def rolls():
    # Exposure duration belongs to the camera, not the eventual film edit.
    # Changes to a voice or cut must never change the latent dimensions.
    data = json.loads(Path("film/reels.json").read_text())
    return {
        name: CameraSetup(**entry)
        for name, entry in data.items()
        if not entry.get("archive")
    }


def record(keys):
    if (index.parent / "pause").exists():
        print("Pausing before first shot.", flush=True)
        return
    install(keys)
    setup = rolls()
    missing = {
        k: v
        for k, v in setup.items()
        if (not keys or k in keys or str(v.shot) in keys)
        and not (index / (k + ".mp4")).exists()
    }
    print(len(missing), "new shots", list(missing), flush=True)
    if not missing:
        return
    assert all(v.shot in action for v in missing.values())
    text(list(dict.fromkeys(v.shot for v in missing.values())))
    gc.collect()
    mm.soft_empty_cache()
    settings = None
    cam = None
    for name, v in missing.items():
        if (index.parent / "pause").exists():
            print("Pausing after a complete camera roll.", flush=True)
            return
        if settings != (v.power, v.shift):
            if settings:
                cam = None
                gc.collect()
                mm.unload_all_models()
                mm.soft_empty_cache()
            settings = v.power, v.shift
            cam = Camera(*settings)
        print(time.strftime("%Y-%m-%d %H.%M.%S"), name, flush=True)
        assert cam is not None
        cam.shoot(
            v.shot,
            index / (name + ".mp4"),
            v.width,
            v.height,
            v.frames,
            v.steps,
            1.0,
            v.seed,
            "euler",
        )
        gc.collect()
        mm.soft_empty_cache()


if __name__ == "__main__":
    with torch.inference_mode():
        record(sys.argv[1:])
