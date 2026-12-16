"""Edit mission consequences from the audio masters and camera rolls."""

import hashlib
import json
import math
import os
import subprocess
import time
from fractions import Fraction
from pathlib import Path

import av
import numpy as np
from scipy.io import wavfile

studio = Path("../renders")
dest = Path("public/films")
cues = json.loads(Path("film/endings.json").read_text(encoding="utf8"))
records = []
ff = os.environ.get("FFMPEG", "ffmpeg")
sr = 24000
for i, (title, win, hold) in enumerate(cues, 1):
    for branch, words in [("hold", hold), ("clear", win)]:
        cleared = branch == "clear"
        key = f"end-{i:02}-{branch}"
        hz, p = wavfile.read(studio / (key + ".wav"))
        assert hz == sr
        seconds = len(p) / sr
        ticks = math.ceil((seconds + 1.56) * 24)
        duration = ticks / 24
        lead = 0.71
        t = np.arange(ticks * 1000) / sr
        sig = np.zeros_like(t)
        voice = p.astype(float) / 32768
        sig[17040 : 17040 + len(p)] = voice
        for m, freq in enumerate(
            [110, 164.81, 220, 277.18] if cleared else [92.5, 138.59, 185, 196]
        ):
            sig += 0.022 * np.sin(t * 2 * np.pi * freq) * np.sin(t * math.pi / duration)
            ts = np.maximum(0, t - (0.025 + 0.20 * m if cleared else 0.04 + 0.31 * m))
            sig += (
                0.044
                * np.sin(ts * 2 * np.pi * freq * (4 if cleared else 2))
                * (1 - np.exp(-50 * ts))
                * np.exp(-3 * ts)
            )
        sig += (
            0.049
            * np.sin(2 * np.pi * (t * 35 + 24 * (1 - np.exp(-4 * t))))
            * np.exp(-2 * t)
        )
        wavfile.write(
            studio / (key + ".wav.mix"),
            sr,
            (np.clip(sig, -0.96, 0.96) * 32767).astype("int16"),
        )
        a = studio / (f"unit-{i + 24:02}.mp4" if cleared else f"track-{i:02}.mp4")
        b = studio / f"unit-{(i + 35 if cleared else 46 + i % 2):02}.mp4"
        deadline = time.time() + 480
        while not b.exists():
            if time.time() > deadline:
                raise FileNotFoundError(b)
            time.sleep(2)
        # The first cut revisits the physical situation. The second shows a
        # recovered beacon, survivors, or a crew member calling off the trial.
        split = round(ticks * (0.38 if cleared else 0.59))
        with av.open(str(studio / (key + ".picture.mp4")), "w") as out:
            s = out.add_stream("libx264", rate=24)
            s.width = 960
            s.height = 540
            s.pix_fmt = "yuv420p"
            s.options = {"preset": "veryfast", "crf": "18", "threads": "3"}
            for source, start, frames in [(a, 0, split), (b, split, ticks - split)]:
                with av.open(str(source)) as take:
                    stream = take.streams.video[0]
                    end = stream.frames - 1
                    seq = take.decode(video=0)
                    j = -1
                    for n in range(frames):
                        idx = round(n * end / (frames - 1))
                        while j < idx:
                            pic = next(seq)
                            j += 1
                        f = pic.reformat(960, 540, format="yuv420p")
                        f.pts = start + n
                        f.pict_type = 0
                        f.time_base = Fraction(1, 24)
                        for packet in s.encode(f):
                            out.mux(packet)
            for packet in s.encode():
                out.mux(packet)
        tmp = studio / (key + ".mix.mp4")
        subprocess.run(
            [
                ff,
                "-v",
                "error",
                "-y",
                "-i",
                studio / (key + ".picture.mp4"),
                "-i",
                studio / (key + ".wav.mix"),
                "-c:v",
                "copy",
                "-af",
                "loudnorm=I=-18:TP=-3.5:LRA=9",
                "-ar",
                "48000",
                "-c:a",
                "aac",
                "-b:a",
                "128k",
                "-t",
                str(duration),
                "-movflags",
                "+faststart",
                tmp,
            ],
            check=True,
        )
        speaker = "Mira" if not cleared else "Lena" if i in [7, 10] else "Elias"

        def stamp(t):
            return f"00:00:{t:06.3f}"

        vtt = dest / (key + ".vtt")
        vtt.write_text(
            f"WEBVTT\n\n{stamp(lead)} --> {stamp(lead + seconds)}\n[{speaker}] {words}\n",
            encoding="utf8",
            newline="\n",
        )
        with av.open(str(tmp)) as container:
            assert len(container.streams.audio) == 1
            assert abs(container.duration / 1e6 - duration) < 0.05
            assert sum(1 for _ in container.decode(video=0)) == ticks
        subprocess.run(
            [ff, "-v", "error", "-xerror", "-i", tmp, "-map", "0:a", "-f", "null", "-"],
            check=True,
        )
        video = dest / (key + ".mp4")
        tmp.replace(video)
        records.append(
            dict(
                id=key,
                frames=ticks,
                seconds=round(duration, 3),
                speaker=speaker,
                hashes={
                    f.suffix[1:]: hashlib.sha256(f.read_bytes()).hexdigest()
                    for f in (vtt, video)
                },
            )
        )
        print(key, ticks, flush=True)
Path("film/outcome-checks.json").write_text(
    json.dumps(records, indent=2) + "\n", encoding="utf8"
)
