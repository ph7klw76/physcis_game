"""Recreate the timing edits on the chosen dry takes, outside the release.

Speech recordings are committed separately. The edit file identifies the
performance, original dialogue, selected cue, pause trims and tempo changes.
Times are seconds from the start of each untrimmed take.
"""

import json
import os
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

base = Path("../finish")
save = base / "listening"
folder = base / "approved"
folder.mkdir(exist_ok=True)
decisions = json.loads(Path("film/voice-edits.json").read_text(encoding="utf8"))


def cut(name, source, edits=[], tempo=1.0):
    p = save / (source + ".wav")
    if not p.is_file():
        raise FileNotFoundError(p)
    sr = 24000
    with wave.open(str(p), "rb") as w:
        assert (w.getframerate(), w.getnchannels(), w.getsampwidth()) == (sr, 1, 2)
        v = np.frombuffer(w.readframes(w.getnframes()), "<i2").astype("f")
    if name == "end-10-clear":
        # Let the answer arrive over the watch, after the silent reaction.
        # The rain and score are continuous across this pause.
        pos = round(4.93 * sr)
        v[pos - 240 : pos] *= np.linspace(1, 0, 240)
        v[pos : pos + 240] *= np.linspace(0, 1, 240)
        v = np.insert(v, pos, np.zeros(round(1.13 * sr), dtype=v.dtype))
    if name == "07-6":
        # Match the pronunciation of the callsign to the opening take. The
        # exchange is broken up here so the insert sits between two breaths.
        with wave.open(str(save / "00-6-Sohee-1673.wav"), "rb") as donor:
            call = np.frombuffer(donor.readframes(round(1.04 * sr)), "<i2").astype("f")
        a = round(4.85 * sr)
        slip = v[a : a + len(call)]
        gain = min(1.24, np.linalg.norm(slip) / np.linalg.norm(call))
        fade = np.minimum(
            1, np.minimum(np.arange(len(call)), np.arange(len(call))[::-1]) / 168
        )
        slip[:] = slip * (1 - fade) + call * gain * fade
    for a, b in sorted(edits, reverse=True):
        aa, bb = round(a * sr), round(b * sr)
        assert 0 <= aa < bb <= len(v)
        if aa == 0:
            v = v[bb:]
        elif bb == len(v):
            v = v[:aa]
        else:
            n = 384
            assert aa >= n and bb + n <= len(v)
            t = np.linspace(0, 1, n, dtype="f")
            cross = v[aa - n : aa] * (1 - t) + v[bb : bb + n] * t
            v = np.concatenate((v[: aa - n], cross, v[bb + n :]))
    if tempo != 1.0:
        out = subprocess.run(
            [
                os.environ["FFMPEG"],
                "-v",
                "error",
                "-f",
                "f32le",
                "-ar",
                "24000",
                "-ac",
                "1",
                "-i",
                "-",
                "-af",
                f"atempo={tempo}",
                "-f",
                "f32le",
                "-",
            ],
            input=(v / 32768).astype("<f").tobytes(),
            check=True,
            stdout=subprocess.PIPE,
        ).stdout
        v = np.frombuffer(out, "<f") * 32768
    assert abs(v).max() < 32767, (name, abs(v).max())
    v[:84] *= np.linspace(0, 1, 84)
    v[-240:] *= np.linspace(1, 0, 240)
    with wave.open(str(folder / (name + ".wav")), "wb") as w:
        w.setparams((1, 2, sr, 0, "NONE", "NONE"))
        w.writeframes(np.rint(v).astype("<i2").tobytes())
    print(name, round(len(v) / sr, 2), flush=True)


if __name__ == "__main__":
    for name, params in decisions.items():
        if len(sys.argv) == 1 or name in sys.argv[1:]:
            cut(name, params["file"], params["trims"], params["tempo"])
