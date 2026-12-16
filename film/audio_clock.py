"""Preserve the dynamics of the stereo mix and its exact sample clock."""

import json
import math
import subprocess


def normalize(samples, source, ff):
    """Measure the whole scene, then apply ONE constant gain in the encode.

    Dynamic level adjustment brought up the rain between lines in the last
    scene and dropped the last short block of ambience on some other cuts.
    A constant gain keeps intentional pauses and tails. Trim on the 48 kHz
    output clock and verify every decoded count in outcomes.py and verify.py.
    """
    assert samples > 0 and isinstance(samples, int)
    report = subprocess.run(
        [
            ff,
            "-hide_banner",
            "-nostats",
            "-xerror",
            "-i",
            source,
            "-vn",
            "-filter:a",
            "loudnorm=I=-18:TP=-2.5:LRA=9:print_format=json",
            "-f",
            "null",
            "-",
        ],
        capture_output=True,
        check=True,
    ).stderr.decode("utf8", errors="replace")
    levels = json.loads(report[report.rindex("{") : report.rindex("}") + 1])
    loudness, peak = float(levels["input_i"]), float(levels["input_tp"])
    assert math.isfinite(loudness) and math.isfinite(peak)
    gain = min(-18 - loudness, -2.5 - peak)
    return (
        f"volume={gain:.3f}dB:precision=float,aresample=48000,"
        f"atrim=end_sample={samples},asetpts=N/SR/TB"
    )
