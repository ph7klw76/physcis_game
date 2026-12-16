"""Create an offline, illustrated review of all 31 releases from two sets of MP4s.

Usage from the project root, with 8a88a5e/public/films in a separate folder
    python film/comparison.py ../finish/baseline/films ../finish/Review.html
The two frames in a pair represent the same story beat, often at different
times or with completely new coverage. The timestamps refer to the matching
MP4, with no poster, title treatment or reconstruction substituted.
"""

import base64
import hashlib
import json
import sys
from pathlib import Path

import cv2

film = Path("film")


def read(key):
    return json.loads((film / (key + ".json")).read_text(encoding="utf8"))


# Director's cut time (seconds) and restored shot number. Negative numbers
# select a speaking performance, encoded as minus one minus the dialogue slot.
briefings = [
    ((4.17, 58), (14.8, 108)),
    ((6.17, 91), (50.87, 111)),
    ((8.47, 14), (18.37, 112)),
    ((22.3, 15), (55.83, 119)),
    ((16.6, 4), (29.37, 120)),
    ((6.33, 123), (59.3, 124)),
    ((7.13, 125), (58.8, 128)),
    ((9.33, 106), (19.6, 131)),
    ((24.53, 8), (59.8, 134)),
    ((14.1, 136), (57.67, 139)),
    ((1.77, -7), (60.23, 142)),
]
holds = [
    (48, 60),
    (49, 116),
    (50, 61),
    (51, 70),
    (52, 157),
    (53, 62),
    (54, 68),
    (55, 158),
    (56, 69),
    (57, 63),
]
clears = [
    (80, 152),
    (81, 153),
    (82, 143),
    (83, 171),
    (151, 40),
    (169, 41),
    (86, 42),
    (43, 170),
    (88, 150),
    (149, 74),
]
hold_notes = [
    "A different satellite appeared beside the planet. The cut to the bright reset lamp said little about the missed catch.",
    "One vehicle dominated the shot. Neither the common start nor the growing separation was easy to see.",
    "Two bright engines and a red switch obscured the reason to conserve the reserve.",
    "An exterior view of the whole station made the point of mechanical failure too small to see.",
    "The same ring and button as the previous missions gave the clock little dramatic importance.",
    "The planet filled the frame. The relative position of the scout and the pickup point was unclear.",
    "A generic space exterior gave a muted viewer little reason to suspect a broken radio link.",
    "A drifting spacecraft and the familiar cockpit reaction supplied no image of the missing signal.",
    "A distant, apparently working docking station offered little evidence that the passengers were stranded.",
    "Engines flew towards a station. The failed approach to Earth was hard to distinguish from docking.",
]
clear_notes = [
    "The tracked object changed from a red and white marker into a satellite with panels. Contact was mostly hidden.",
    "The fast engine shot returned from the briefing. The cockpit cut made the separation hard to judge.",
    "A fuel tank moving away from the ship could read as a failure even after a successful crossing.",
    "The ring in the wide view and the round door in the next shot gave no close view of the catch.",
    "The number of weights appeared to change. The lamps were already lit, ahead of the music.",
    "The glowing green wake could be mistaken for a plotted track. The same wake had appeared during the briefing.",
    "A laugh and a handset appeared late in the clip. The response had little time to register with the listener.",
    "A violet flare stayed lit as if a continuous beam had passed through. The single detection was hard to pick out.",
    "Arms and faces overlapped across an anonymous celebration. It was difficult to identify anyone from the waiting line.",
    "A sudden cut to the grass skipped the descent. The raised hand distorted in the rain, distracting from the reunion.",
]


def table():
    body = (film / "restoration-review.md").read_text(encoding="utf8")
    rows = [
        [s.strip() for s in line.split("|")[1:-1]]
        for line in body.splitlines()
        if line.startswith("| ")
    ]
    return [
        r for r in rows if len(r) == 3 and (r[0] == "Prologue" or r[0][0].isdigit())
    ]


def moments(shots, key, source):
    for s in shots[key]["shots"]:
        if (
            source >= 0
            and not s["roll"].startswith("cast-")
            and int(s["roll"].split("-")[-1]) == source
        ):
            fraction = 0.52
            if source == 43:
                return s["at"] + 11
            if source == 151:
                return s["at"] + 31
            if source in (56, 88):
                fraction = 0.83
            if source in (111, 128):
                fraction = 0.28
            return s["at"] + round(s["frames"] * fraction)
        if (
            source < 0
            and s["roll"].startswith("cast-")
            and s["shot"].endswith(f"-s{-1 - source}-0")
        ):
            return s["at"] + round(s["frames"] * 0.42)
    raise ValueError((key, source))


def capture(path, record, points):
    with path.open("rb") as f:
        assert hashlib.file_digest(f, "sha256").hexdigest() == record["sha256"], path
    cap = cv2.VideoCapture(str(path), cv2.CAP_FFMPEG, [cv2.CAP_PROP_N_THREADS, 2])
    assert cap.get(5) == record["hz"] and int(cap.get(7)) == record["frames"]
    frames = []
    for frame in points:
        assert cap.set(1, frame)
        good, image = cap.read()
        assert good and int(cap.get(1)) == frame + 1
        preview = cv2.resize(image, (1120, 630), interpolation=cv2.INTER_AREA)
        success, encoded = cv2.imencode(
            ".webp", preview, [cv2.IMWRITE_WEBP_QUALITY, 91]
        )
        assert success
        frames.append(
            {
                "seconds": round(frame / record["hz"], 2),
                "image": "data:image/webp;base64,"
                + base64.b64encode(encoded).decode("ascii"),
            }
        )
    cap.release()
    return {
        "frames": frames,
        "isolated": record["isolated"],
        "pairs": record["pairs"],
        "black": record["internalBlack"],
        "length": round(record["frames"] / record["hz"], 2),
    }


def review(baseline, destination):
    old = {v["id"]: v for v in read("continuity-before")}
    new = {v["id"]: v for v in read("continuity")}
    shots = {v["id"]: v for v in read("shot-checks")}
    notes = table()
    assert len(notes) == 21
    catalogue = []
    for i, t in enumerate(read("timeline")):
        for branch in range(3 if i else 1):
            if not branch:
                key = t["id"]
                start = [round(a * old[key]["hz"]) for a, _ in briefings[i]]
                fresh = [b for _, b in briefings[i]]
                issue, revision = notes[i][1:]
            else:
                key = f"end-{i:02}-" + ("hold" if branch == 1 else "clear")
                start = [round(f * old[key]["frames"]) for f in (0.17, 0.68)]
                if key == "end-08-clear":
                    start[0] = round(0.86 * old[key]["frames"])
                fresh = (holds if branch == 1 else clears)[i - 1]
                issue = (hold_notes if branch == 1 else clear_notes)[i - 1]
                revision = notes[10 + i][branch]
            assert new[key]["sha256"] == shots[key]["sha256"] != old[key]["sha256"]
            after = [moments(shots, key, v) for v in fresh]
            item = {
                "id": key,
                "title": t["title"],
                "world": i,
                "kind": ["Briefing" if i else "Opening", "On hold", "Cleared"][branch],
                "issue": issue,
                "revision": revision,
            }
            item["old"] = capture(baseline / (key + ".mp4"), old[key], start)
            item["new"] = capture(
                Path("public/films") / (key + ".mp4"), new[key], after
            )
            catalogue.append(item)
            print(key, start, after, flush=True)
    assert len({c["id"] for c in catalogue}) == 31
    template = (film / "comparison.html").read_text(encoding="utf8")
    data = json.dumps(catalogue, separators=(",", ":")).replace("</", "<\\/")
    anchor = "/*REVIEWS*/ []"
    assert template.count(anchor) == 1
    destination.write_text(template.replace(anchor, data), encoding="utf8")


if __name__ == "__main__":
    cv2.setNumThreads(2)
    review(Path(sys.argv[1]), Path(sys.argv[2]))
