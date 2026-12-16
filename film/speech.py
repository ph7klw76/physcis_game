"""Run with local Kokoro ONNX v1.0 weights. No external speech service."""

import hashlib
import json
import os
import sys
import wave
from importlib.metadata import version
from pathlib import Path

import numpy as np
import onnxruntime as ort
from kokoro_onnx import Kokoro

base = Path(os.environ["KOKORO_DIR"])
out = Path("../renders")
out.mkdir(exist_ok=True)
for f, digest in [
    (
        "kokoro-v1.0.onnx",
        "beb0d1848dee9a49da392cc3df26958d46cfa35d321edf434f52949153f0df3a",
    ),
    (
        "voices-v1.0.bin",
        "bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d",
    ),
]:
    assert hashlib.sha256((base / f).read_bytes()).hexdigest() == digest
opts = ort.SessionOptions()
opts.intra_op_num_threads = 4
opts.inter_op_num_threads = 1
opts.log_severity_level = 3
k = Kokoro.from_session(
    ort.InferenceSession(
        str(base / "kokoro-v1.0.onnx"),
        sess_options=opts,
        providers=["CPUExecutionProvider"],
    ),
    str(base / "voices-v1.0.bin"),
)
print(version("kokoro-onnx"), ort.__version__, flush=True)


def speak(text, voice, stem):
    # Approved dramatic performances have their own measured production clock.
    if (Path("film/voices") / (stem + ".wav")).is_file():
        return
    spoken = (
        text.replace("Dr.", "Doctor").replace("±", "plus or minus").replace("AI", "A I")
    )
    # The default diphthong in "measurement noise" sounded like "nice".
    # Keep the printed text intact and correct only the one recorded word.
    exact = stem == "08-3"
    if exact:
        ipa = k.tokenizer.phonemize(spoken, "en-us")
        assert "nˈɔɪz" in ipa
        spoken = ipa.replace("nˈɔɪz", "nˈoɪz")
    key = hashlib.sha256(
        (spoken + voice + "0.96" + version("kokoro-onnx") + ort.__version__).encode()
    ).hexdigest()
    filename = out / (stem + ".wav")
    stamp = out / (stem + ".sha256")
    if filename.exists() and stamp.exists() and stamp.read_text() == key:
        return
    x, sr = k.create(spoken, voice=voice, speed=0.96, lang="en-us", is_phonemes=exact)
    assert sr == 24000 and len(x) > sr and np.isfinite(x).all()
    x = x / max(np.abs(x).max() / 0.87, np.mean(x * x) ** 0.5 / 0.115)
    with wave.open(str(filename), "wb") as w:
        w.setparams((1, 2, sr, 0, "NONE", "NONE"))
        w.writeframes((x * 32767).astype("<i2").tobytes())
    stamp.write_text(key)
    print(stem, round(len(x) / sr, 2), flush=True)


if "endings" in sys.argv:
    for i, (title, win, hold) in enumerate(
        json.loads(Path("film/endings.json").read_text(encoding="utf8")), 1
    ):
        speak(win, "af_sarah" if i in [7, 10] else "am_michael", f"end-{i:02}-clear")
        speak(hold, "af_heart", f"end-{i:02}-hold")
elif "sample" in sys.argv:
    for voice in ["af_bella", "af_sarah", "af_kore", "am_onyx", "am_echo", "am_fenrir"]:
        speak(
            "Elias. Can you hear me? Check the acceleration. We have one chance to get this right.",
            voice,
            "trial-" + voice,
        )
else:
    for i, ep in enumerate(
        json.loads(Path("film/story.json").read_text(encoding="utf8"))
    ):
        for j, t in enumerate(ep["lines"]):
            slot = ep["order"][j]
            role = ep["speakers"][j]
            speak(
                t,
                {
                    "Elias": "am_michael",
                    "Mira": "af_heart",
                    "Lena": "af_sarah",
                    "Atlas": "am_onyx",
                }[role],
                f"{i:02}-{slot}",
            )
