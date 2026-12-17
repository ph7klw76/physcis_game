"""Decode all video and audio, compare chapter/caption and waveform times."""

import hashlib
import json
import os
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import av
import numpy as np
from scipy.io import wavfile

root = Path("../renders")
ff = os.environ.get("FFMPEG", "ffmpeg")


def verify(e):
    n = e["id"]
    media = Path("public/films") / (n + ".mp4")

    def run(args):
        return subprocess.run(
            [ff, "-hide_banner", "-nostats", "-xerror", "-i", str(media)] + args,
            check=True,
            capture_output=True,
        )

    with av.open(str(media)) as inp:
        v = inp.streams.video[0]
        a = inp.streams.audio[0]
        assert (
            v.width,
            v.height,
            v.average_rate,
            v.frames,
            v.format.name,
            v.codec_context.name,
            a.codec_context.name,
        ) == (1920, 1080, 30, e["frames"], "yuv420p", "h264", "aac")
        assert a.channels == 2 and a.rate == 48000
        duration = inp.duration / 1e6
        assert duration <= 120 and abs(duration - e["frames"] / 30) < 0.04
        assert (
            len(inp.streams.audio) == 1
            and abs(a.duration * a.time_base - duration) < 0.05
        )
    check = run(
        ["-filter:a", "loudnorm=I=-17:TP=-2:LRA=9:print_format=json", "-f", "null", "-"]
    ).stderr.decode("utf8", errors="replace")
    assert (
        "yuv420p(tv, bt709" in check
        and int(re.findall(r"frame=\s*(\d+)", check)[-1]) == e["frames"]
    )
    levels = json.loads(check[check.rindex("{") : check.rindex("}") + 1])
    assert -20 < float(levels["input_i"]) < -14 and float(levels["input_tp"]) < -0.9, (
        n,
        levels,
    )
    pts = re.findall(
        r"Chapter #0:\d+: start ([0-9.]+)", check.split("Stream mapping:")[0]
    )
    assert len(pts) == 9 and all(
        abs(float(x) - b["start"] / 30) < 0.001 and b["chapter"] in check
        for x, b in zip(pts, e["events"])
    )
    raw = media.with_suffix(".vtt").read_text(encoding="utf8")

    def seconds(mmss):
        return int(mmss[3:5]) * 60 + float(mmss[6:])

    cues = [
        (seconds(a), seconds(b)) for a, b in re.findall(r"([\d:.]+) --> ([\d:.]+)", raw)
    ]
    assert len(cues) >= 9 and all(
        0 <= x < y < duration and (not j or x >= cues[j - 1][1])
        for j, (x, y) in enumerate(cues)
    )
    words = " ".join(
        re.sub(
            r"WEBVTT|[\d:.]+ --> [\d:.]+|\[(Elias|Mira|Lena|Atlas|Three notes|Three soft taps|Three broken notes)\]",
            "",
            raw,
        ).split()
    )
    assert words == " ".join(b["text"] for b in e["events"])
    decoded = np.frombuffer(
        run(["-vn", "-ac", "1", "-ar", "24000", "-f", "f32le", "pipe:1"]).stdout,
        dtype="<f4",
    )
    _, master = wavfile.read(root / (n + ".wav"))
    assert master.ndim == 2 and master.shape[1] == 2
    assert len(master) == len(decoded) == e["frames"] * 800, (
        n,
        len(master),
        len(decoded),
    )
    master = master.astype(float).mean(axis=1)
    corr = []
    for ev in e["events"]:
        assert any(abs(ev["voice"] / 30 - x) < 0.001 for x, y in cues)
        assert any(
            abs((ev["voice"] * 800 + ev["samples"]) / 24000 - y) < 0.001
            for x, y in cues
        )
        t = ev["voice"] * 800 + 12000
        corr.append(
            round(
                float(np.corrcoef(decoded[t : t + 48000], master[t : t + 48000])[0, 1]),
                4,
            )
        )
    assert min(corr) > 0.93, corr
    record = dict(
        id=n,
        seconds=duration,
        frames=e["frames"],
        decodedSamples24k=len(decoded),
        chapters=len(pts),
        cues=len(cues),
        LUFS=float(levels["input_i"]),
        dBTP=float(levels["input_tp"]),
        audioCorrelation=corr,
        hashes={
            ext: hashlib.sha256(media.with_suffix("." + ext).read_bytes()).hexdigest()
            for ext in ["mp4", "vtt", "jpg"]
        },
    )
    print(n, duration, min(corr), levels["input_i"], flush=True)
    return record


data = json.loads(Path("film/timeline.json").read_text(encoding="utf8"))
if __name__ == "__main__":
    with ThreadPoolExecutor(2) as executor:
        rows = list(
            executor.map(
                verify,
                [data[int(x)] for x in sys.argv[1:]] if len(sys.argv) > 1 else data,
            )
        )
    if len(rows) == 11:
        Path("film/checks.json").write_text(json.dumps(rows, indent=2) + "\n")
