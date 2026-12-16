"""One measured timeline for audio, animation, chapters and captions."""

import json
import math
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt
from soundtrack import feature
from captions import captions
from recordings import recording

root = Path("../renders")
dist = Path("public/films")
dist.mkdir(exist_ok=True, parents=True)
sr = 24000
fps = 30


def stamp(t):
    ms = round(t * 1000)
    return f"00:{ms // 60000:02d}:{ms // 1000 % 60:02d}.{ms % 1000:03d}"


def mix(i, e):
    fn = f"last-light-{i:02}"
    head = 0
    voices = []
    events = []
    cap = "WEBVTT\n\n"
    srt = ""
    index = 0
    for beat, line in enumerate(e["lines"]):
        j = e["order"][beat]
        role = e["speakers"][beat]
        hz, v = wavfile.read(recording(f"{i:02}-{j}"))
        assert hz == sr
        v = v.astype(float) / 32768
        v *= 0.137 / np.sqrt((v * v).mean())
        if j == 0:
            v = sosfilt(
                butter(2, [180, 6100], fs=sr, btype="bandpass", output="sos"), v
            )
        if j == 6 and i != 10:
            v = sosfilt(
                butter(2, [220, 5600], fs=sr, btype="bandpass", output="sos"), v
            )
        if j == 7:
            v = 0.89 * v + 0.11 * np.pad(v[:-310], (310, 0))
        start = head + (30 if j == 0 else (48 if beat == 0 else 20) if j >= 6 else 11)
        end = math.ceil(start + len(v) / 800) + (53 if j == 5 else 29 if j >= 6 else 14)
        events.append(
            dict(
                id=fn + "-" + str(j),
                slot=j,
                role=role,
                start=head,
                end=end,
                voice=start,
                samples=len(v),
                text=line,
            )
        )
        voices.append((800 * start, v))
        if j == 6 and i in (0, 5, 7, 10):
            sound = {
                0: "Three notes",
                5: "Three soft taps",
                7: "Three broken notes",
                10: "Three notes",
            }[i]
            early = head - 14 if i == 0 else head
            cue = stamp(early / fps) + " --> " + stamp(start / fps - 0.035) + "\n"
            body = "[" + sound + "]\n\n"
            index += 1
            cap += cue + body
            srt += str(index) + "\n" + cue.replace(".", ",") + body
        for prev, stop, body in captions(f"{i:02}-{j}", role, line, len(v)):
            index += 1
            cue = (
                stamp(start / fps + prev / sr)
                + " --> "
                + stamp(start / fps + stop / sr)
                + "\n"
            )
            cap += cue + body + "\n\n"
            srt += str(index) + "\n" + cue.replace(".", ",") + body + "\n\n"
        head = end
    assert head <= 120 * fps
    master = feature(i, head * 800, voices, events)
    wavfile.write(root / (fn + ".wav"), sr, master)
    (dist / (fn + ".vtt")).write_text(
        cap.rstrip() + "\n", encoding="utf8", newline="\n"
    )
    (root / (fn + ".srt")).write_text(srt, encoding="utf8")
    labels = [
        e["phase"],
        e["incident"],
        e["x"],
        e["z"],
        "Prediction",
        e["goal"],
        "Meridian signal" if i in (0, 7, 9, 10) else "Recovered log",
        "Atlas diagnostics",
        "Flight decision",
    ]
    meta = ";FFMETADATA1\n"
    for a in events:
        label = labels[a["slot"]]
        a["chapter"] = label
        meta += f"[CHAPTER]\nTIMEBASE=1/30\nSTART={a['start']}\nEND={a['end']}\ntitle={label}\n"
    (root / (fn + ".meta")).write_text(meta, encoding="utf8")
    print(fn, head, round(head / 30, 2), flush=True)
    return dict(id=fn, title=e["title"], world=e["world"], frames=head, events=events)


episodes = json.loads(Path("film/story.json").read_text(encoding="utf8"))
Path("film/timeline.json").write_text(
    json.dumps(
        [mix(i, e) for i, e in enumerate(episodes)], indent=2, ensure_ascii=False
    )
    + "\n",
    encoding="utf8",
)
