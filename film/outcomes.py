"""Master both possible consequences of each sealed flight, with stereo sound."""

from fractions import Fraction
import hashlib
import json
import os
import subprocess
import sys
from pathlib import Path
import av
import numpy as np
from scipy.io import wavfile

from edit_list import ending, studio
from audio_clock import normalize
from recordings import recording
from showers import Shower
from captions import captions
from soundtrack import consequence, SR

dest = Path("public/films")
work = studio / "endings"
work.mkdir(exist_ok=True)
cues = json.loads(Path("film/endings.json").read_text(encoding="utf8"))
ff = os.environ.get("FFMPEG", "ffmpeg")


def stamp(seconds):
    ms = round(seconds * 1000)
    return f"00:{ms // 60000:02d}:{ms // 1000 % 60:02d}.{ms % 1000:03d}"


def caption(path, speaker, words, voice, lead, home):
    rows = ["WEBVTT", ""]

    def cue(start, end, value):
        rows.extend([stamp(start) + " --> " + stamp(end), value, ""])

    if home:
        cue(2.6, lead - 0.08, "[Rain falls]")
    if path.stem == "end-05-clear":
        cue(0.11, lead - 0.04, "[Three notes]")
    # The recording starts with an exhale. Keep the verdict off the screen
    # until we have heard the catch and Elias actually starts the sentence.
    breath = path.stem == "end-04-clear"
    if breath:
        cue(lead, lead + 1.35, "[Elias exhales]")
    for a, b, words in captions(path.stem, speaker, words, len(voice), 39):
        start = 1.42 if breath and a == 0 else a / SR
        cue(lead + start, lead + b / SR, words)
    if home:
        cue(12.03, 13.94, "[Three notes]")
    path.write_text("\n".join(rows), encoding="utf8", newline="\n")
    return (len(rows) - 2) // 3


def mix(i, win):
    key, edit, lead, length = ending(i, "clear" if win else "hold")
    hz, v = wavfile.read(recording(key))
    assert hz == SR and len(v) / SR == length
    voice = v.astype(float) / 32768
    speaker = "Mira" if not win else "Lena" if i in (7, 10) else "Elias"
    body = cues[i - 1][1 if win else 2]
    music = consequence(i, win, edit, lead, voice)
    assert len(music) == edit[-1].stop * 1000
    wavfile.write(work / (key + ".wav"), SR, music)
    count = caption(work / (key + ".vtt"), speaker, body, voice, lead, win and i == 10)
    return key, edit, speaker, count, music


def picture(key, edit):
    with av.open(str(work / (key + ".picture.mp4")), "w") as out:
        v = out.add_stream("libx264", rate=24)
        v.width = 1920
        v.height = 1080
        v.pix_fmt = "yuv420p"
        v.options = {
            "preset": "medium",
            "crf": "18",
            "threads": "5",
            "x264-params": "colorprim=bt709:transfer=bt709:colormatrix=bt709:range=tv:keyint=36:vbv-maxrate=5300:vbv-bufsize=8000",
        }
        for shot in edit:
            shower = None
            if shot.source in (72, 73):
                shower = Shower(shot)
                with av.open(str(shot.path)) as raw:
                    shower.prepare(
                        f.to_ndarray(format="rgb24") for f in raw.decode(video=0)
                    )
            with av.open(str(shot.path)) as take:
                s = take.streams.video[0]
                assert (s.width, s.height, s.average_rate, s.frames) == (
                    1920,
                    1080,
                    24,
                    shot.frames,
                )
                for k, src in enumerate(take.decode(video=0)):
                    if shower:
                        pixels = shower.apply(src.to_ndarray(format="rgb24"), k)
                        src = av.VideoFrame.from_ndarray(pixels, format="rgb24")
                    frame = src.reformat(
                        format="yuv420p",
                        src_colorspace="ITU601",
                        dst_colorspace="ITU709",
                    )
                    frame.pts = k + shot.start
                    frame.time_base = Fraction(1, 24)
                    frame.pict_type = 0
                    for packet in v.encode(frame):
                        out.mux(packet)
                assert k + 1 == shot.frames
        for packet in v.encode():
            out.mux(packet)


def publish(key, edit, speaker, count, music):
    duration = edit[-1].stop / 24
    tmp = work / (key + ".mp4")
    subprocess.run(
        [
            ff,
            "-v",
            "error",
            "-y",
            "-i",
            work / (key + ".picture.mp4"),
            "-i",
            work / (key + ".wav"),
            "-c:v",
            "copy",
            "-af",
            normalize(2 * len(music), work / (key + ".wav"), ff),
            "-ar",
            "48000",
            "-c:a",
            "aac",
            "-b:a",
            "160k",
            "-t",
            str(duration),
            "-movflags",
            "+faststart",
            tmp,
        ],
        check=True,
    )
    # Publish a real poster also for paused and reduced-motion playback.
    jpg = tmp.with_suffix(".jpg")
    subprocess.run(
        [
            ff,
            "-v",
            "error",
            "-y",
            "-i",
            tmp,
            "-vf",
            "scale=1280:720:flags=lanczos",
            "-frames:v",
            "1",
            "-q:v",
            "2",
            "-update",
            "1",
            jpg,
        ],
        check=True,
    )
    with av.open(str(tmp)) as c:
        a = c.streams.audio[0]
        s = c.streams.video[0]
        assert (len(c.streams.audio), a.channels, a.rate, a.codec_context.name) == (
            1,
            2,
            48000,
            "aac",
        )
        assert (
            s.width,
            s.height,
            s.average_rate,
            s.frames,
            s.format.name,
            s.codec_context.name,
        ) == (1920, 1080, 24, edit[-1].stop, "yuv420p", "h264")
        assert (
            abs(c.duration / 1e6 - duration) < 0.05
            and abs(float(a.duration * a.time_base) - duration) < 0.05
        )
        assert duration <= 120
        for k, frame in enumerate(c.decode(video=0)):
            assert abs(frame.time - k / 24) < 1e-6
        assert k + 1 == edit[-1].stop
    check = subprocess.run(
        [
            ff,
            "-hide_banner",
            "-nostats",
            "-xerror",
            "-i",
            tmp,
            "-vn",
            "-filter:a",
            "loudnorm=I=-17:TP=-2:LRA=9:print_format=json",
            "-f",
            "null",
            "-",
        ],
        capture_output=True,
        check=True,
    ).stderr.decode("utf8", errors="replace")
    assert "yuv420p(tv, bt709" in check
    levels = json.loads(check[check.rindex("{") : check.rindex("}") + 1])
    assert -20 < float(levels["input_i"]) < -14 and float(levels["input_tp"]) < -0.9, (
        key,
        levels,
    )
    raw = subprocess.check_output(
        [
            ff,
            "-v",
            "error",
            "-xerror",
            "-i",
            tmp,
            "-vn",
            "-ar",
            "24000",
            "-ac",
            "1",
            "-f",
            "f32le",
            "pipe:1",
        ]
    )
    decoded = np.frombuffer(raw, dtype="<f4")
    assert len(music) == len(decoded), (key, len(music), len(decoded))
    steps = min(len(decoded), len(music))
    corr = float(np.corrcoef(decoded[:steps], music[:steps].mean(axis=1))[0, 1])
    assert corr > 0.94, (key, corr)
    hashes = {}
    for ext in ("mp4", "jpg", "vtt"):
        file = tmp.with_suffix("." + ext)
        hashes[ext] = hashlib.sha256(file.read_bytes()).hexdigest()
        file.replace(dest / file.name)
    print(key, duration, corr, levels["input_i"], flush=True)
    return dict(
        id=key,
        frames=edit[-1].stop,
        decodedSamples24k=len(decoded),
        seconds=round(duration, 3),
        speaker=speaker,
        cues=count,
        LUFS=float(levels["input_i"]),
        dBTP=float(levels["input_tp"]),
        audioCorrelation=round(corr, 4),
        hashes=hashes,
    )


if __name__ == "__main__":
    selected = [int(x) for x in sys.argv[1:] if x.isdigit()]
    records = []
    for i in selected or range(1, 11):
        for win in (False, True):
            row = mix(i, win)
            if "sound" in sys.argv:
                continue
            if "mux" not in sys.argv:
                picture(*row[:2])
            records.append(publish(*row))
    if len(records) == 20 and not selected:
        Path("film/outcome-checks.json").write_text(
            json.dumps(records, indent=2) + "\n"
        )
