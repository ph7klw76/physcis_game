"""Choose the same dry recording in the score, picture and subtitle passes."""

from pathlib import Path

voices = Path("film/voices")
generated = Path("../renders")


def recording(name: str):
    approved = voices / (name + ".wav")
    return approved if approved.is_file() else generated / (name + ".wav")
