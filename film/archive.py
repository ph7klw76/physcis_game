"""Assemble a portable screening room and verify all delivery bytes.

Run node film/export.mjs first. No machine paths, generated voice stems,
assessment records, or browser histories belong in the student package.
"""

import json
import re
import shutil
import sys
from hashlib import sha256
from pathlib import Path
from zipfile import ZIP_STORED, ZipFile

project = Path("film")
delivery = Path("../finish/portable")
source = Path("public")
archive = (
    Path(sys.argv[1])
    if len(sys.argv) > 1
    else Path("../finish/Last-Light-Restored.zip")
)


def load(name):
    return json.loads((project / (name + ".json")).read_text(encoding="utf8"))


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def write(path, body):
    path.write_text(body, encoding="utf8", newline="\n")
    return path


def subtitles(path):
    vtt = path.read_text(encoding="utf8").strip().split("\n\n")
    assert vtt.pop(0) == "WEBVTT"
    blocks = []
    for i, cue in enumerate(vtt, 1):
        interval, text = cue.split("\n", 1)
        assert re.fullmatch(
            r"\d\d:\d\d:\d\d\.\d{3} --> \d\d:\d\d:\d\d\.\d{3}", interval
        )
        assert text.strip()
        blocks.append(f"{i}\n" + interval.replace(".", ",") + "\n" + text + "\n")
    return write(path.with_suffix(".srt"), "\n".join(blocks) + "\n")


def portable():
    assert (delivery / "screening.html").is_file(), "Run node film/export.mjs first."
    (delivery / "films").mkdir(exist_ok=True)
    include = [delivery / "screening.html"]
    for item in ["orbit.svg", "NOTICE.txt"]:
        include.append(shutil.copyfile(source / item, delivery / item))
    records = load("checks") + load("outcome-checks")
    assert len({r["id"] for r in records}) == 31
    for record in records:
        assert set(record["hashes"]) == {"mp4", "vtt", "jpg"}
        for ext, hash in record["hashes"].items():
            name = record["id"] + "." + ext
            master = source / "films" / name
            assert digest(master) == hash, name
            path = shutil.copyfile(master, delivery / "films" / name)
            assert digest(path) == hash
            include.append(path)
            if ext == "vtt":
                include.append(subtitles(path))

    guide = """LAST LIGHT    /    The Unknown Universe
Restored edition     •     11 films and 20 possible endings

Extract the entire ZIP. Open screening.html in a current desktop browser.
Start with Last Light. Click a title for a briefing, or choose On hold or
Cleared for the two possible consequences. Use the CC control for English
captions. There is a transcript under every film. In the briefings, choose
a chapter time to jump directly to the experiment or orders.

Play next automatically offers three viewing orders. All 31 films plays
both endings. Story follows the rescue and skips the unsuccessful attempts.
Opening & briefings leaves out the outcomes.
The collection includes spoilers. It works without an internet connection.
Back to game opens the online labs, which are separate from this player.
No grades or student accounts are stored in this edition.

For a projector or media player, use the files in the films folder. Each
MP4 has an English SRT, a WebVTT caption file and a matching JPEG. If two
subtitle tracks appear, enable only one.

The cast and voice performances are synthetic. The films include two real
orbital views, courtesy of NASA and the ISS crew. See the aurora time-lapse
in 06 and the final Earth view in 10. Sources and editing details are at
https://github.com/ph7klw76/physcis_game/blob/main/film/README.md#orbital-photography

The simulated demonstrations use the game physics. The story images are dramatizations and do not supply test data.

Flight order
"""
    for i, film in enumerate(load("timeline")):
        guide += f"  {film['id']}.mp4   {film['title']}\n"
        if i:
            guide += f"      end-{i:02}-hold.mp4    end-{i:02}-clear.mp4\n"
    guide += """
Online labs     https://ph7klw76.github.io/physcis_game/
Production      https://github.com/ph7klw76/physcis_game/tree/main/film
Review          https://github.com/ph7klw76/physcis_game/blob/main/film/restoration-review.md
"""
    include.append(write(delivery / "READ ME.txt", guide))
    include.append(
        write(
            delivery / "SHA256SUMS.txt",
            "".join(
                digest(p) + "  " + p.relative_to(delivery).as_posix() + "\n"
                for p in sorted(include)
            ),
        )
    )
    assert len(include) == 129
    archive.parent.mkdir(exist_ok=True, parents=True)
    with ZipFile(archive, "w", compression=ZIP_STORED) as out:
        for p in sorted(include):
            out.write(p, p.relative_to(delivery).as_posix())
    with ZipFile(archive) as checked:
        assert checked.testzip() is None
        assert len(set(checked.namelist())) == len(include)
        for path in include:
            name = path.relative_to(delivery).as_posix()
            assert sha256(checked.read(name)).hexdigest() == digest(path)
    print(
        archive, archive.stat().st_size, digest(archive), len(include), "files checked"
    )


if __name__ == "__main__":
    portable()
