"""Frame-accurate edit decisions. Every camera cut has an independent timebase.

Shot IDs index photography.action. Off-screen dialogue and all teaching graphics
continue against the original measured recording clock.
"""

from pathlib import Path
import json
import math
import wave
from dataclasses import dataclass
from recordings import recording

studio = Path("../finish")
timeline = json.loads(Path("film/timeline.json").read_text(encoding="utf8"))

# Enter the family memory on the first word of "We lost her station".
memory_frame = 763

# First shot length in 30p frames. Retain each speaker across their first phrase.
first = {
    0: [136, 121, 137, 132, 139, 135, 134, 132, 137, 126, 121],
    1: [127, 104, 139, 127, 135, 136, 138, 140, 134, 139, 137],
    6: [122, 114, 123, 135, 132, 135, 127, 135, 131, 130, 130],
    5: [134, 139, 138, 129, 140, 135, 136, 138, 136, 132, 140],
}


def performance(i, j):
    k = {(0, 0): 100, (0, 1): 101, (0, 6): 102, (10, 6): 103}.get(
        (i, j), 200 + 10 * i + j
    )
    return f"cast-{k}", first[j][i]


@dataclass(frozen=True)
class Shot:
    name: str
    source: int | str
    frames: int
    start: int
    hz: int
    mode: str

    @property
    def path(self):
        return studio / "prints" / (self.name + ".mp4")

    @property
    def stop(self):
        return self.start + self.frames


def splits(name, rate, decisions):
    edit = []
    pos = 0
    for index, (k, duration, kind) in enumerate(decisions):
        assert duration >= 30, (name, decisions)
        edit.append(Shot(f"{name}-{index}", k, duration, pos, rate, kind))
        pos += duration
    return edit


# Every insert is motivated by the line playing across the cut. These aren't
# answers to any of the student's unseen cases.
incidents = [0, 91, 26, 3, 4, 5, 125, 7, 8, 136, 10]
log = [108, 109, 113, 117, 120, 123, 126, 106, 132, 21, 140]
dispatch = [65, 110, 114, 118, 121, 76, 127, 130, 133, 138, 34]
instrument = [25, 92, 93, 94, 95, 96, 97, 98, 99, 104, 105]
decision = [
    (24, 23),
    (111, 144),
    (115, 64),
    (119, 27),
    (122, 28),
    (77, 17),
    (128, 129),
    (131, 31),
    (134, 135),
    (139, 33),
    (142, 141),
]
sightings = [12, 13, 14, 15, 16, 124, 18, 19, 20, 137, 22]
atlas = [35, 107, 160, 161, 162, 163, 164, 165, 166, 167, 168]


def framing(i, j):
    """Region of the 1280x720 design, optical scale and center of interest."""
    if j == 5:
        return (505, 0, 775, 720, 1.0, 0.50, 0.50)
    scale = 1 + [0.045, 0.072, 0.028, 0.09][(j + i) % 4]
    return (0, 0, 1280, 720, scale, 0.5 - 0.38 * (scale - 1), 0.5)


def chapter(i, j):
    ev = next(e for e in timeline[i]["events"] if e["slot"] == j)
    n = ev["end"] - ev["start"]
    name = f"ep{i:02}-s{j}"
    if j in first:
        _, cut = performance(i, j)
        source = {0: incidents, 1: dispatch, 5: instrument, 6: log}[j][i]
        mode = {0: "incident", 1: "dispatch", 5: "order", 6: "archive"}[j]
        shots = [(f"take-{i:02}-{j}", cut, "dialogue"), (source, n - cut, mode)]
        if (i, j) == (0, 0):
            change = memory_frame - ev["start"]
            shots[1:] = [(source, change - cut, mode), (172, n - change, "memory")]
        extra = {(2, 0): 112, (1, 5): 145, (10, 5): 146, (9, 1): 147}
        if (i, j) in extra:
            left = round((n - cut) * 0.5)
            shots[1:] = [(source, left, mode), (extra[i, j], n - cut - left, mode)]
    elif j == 7:
        cut = min(147, round(n * 0.54))
        shots = [(sightings[i], cut, "view"), (atlas[i], n - cut, "atlas")]
        if i == 6:
            shots.reverse()
        if i == 0:
            shots = [(12, 102, "view"), (58, 71, "view"), (35, n - 173, "atlas")]
    elif j == 8:
        a, b = decision[i]
        cut = round(
            n * [0.56, 0.56, 0.51, 0.42, 0.46, 0.45, 0.50, 0.42, 0.46, 0.45, 0.46][i]
        )
        shots = [(a, cut, "decision"), (b, n - cut, "decision")]
    elif j == 2 and i == 0:
        shots = [(11, n, "training")]
    else:
        return []
    result = splits(name, 30, shots)
    assert result[-1].stop == n
    return result


miss = [48, 49, 50, 51, 52, 53, 54, 55, 56, 57]
react = [60, 116, 61, 70, 157, 62, 68, 158, 69, 63]
success = [
    (80, 152),
    (81, 153),
    (82, 143),
    (83, 171),
    (151, 40),
    (169, 41),
    (86, 42),
    (43, 170),
    (88, 150),
]


def ending(i, branch):
    key = f"end-{i:02}-{branch}"
    with wave.open(str(recording(key)), "rb") as f:
        words = f.getnframes() / f.getframerate()
    win = branch == "clear"
    lead = {1: 1.45, 3: 0.48, 5: 1.57}.get(i, 0.68) if win else 0.54
    n = math.ceil((words + lead + 1.03) * 24)
    if not win and i == 1:
        shots = [(48, 40), (155, 43), (60, n - 83)]
    elif win and i == 1:
        shots = [(80, 32), (154, 31), (152, n - 63)]
    elif win and i == 3:
        shots = [(82, math.ceil((words + lead) * 24)), (143, 56)]
    elif win and i == 7:
        # We hear Lena over Elias, then see her breathe out in the silence.
        reply = math.ceil((words + lead) * 24)
        shots = [(86, 47), (156, reply - 47), (42, 60)]
    elif win and i == 10:
        # Let the pour continue across the brother's and sister's close-ups
        # and make time to hear the last three notes under the wide.
        shots = [(148, 44), (149, 52), (59, 40), (73, 78), (72, 44), (75, 55), (74, 86)]
        lead = 4.49
    else:
        a, b = success[i - 1] if win else (miss[i - 1], react[i - 1])
        fraction = (
            [0.51, 0.52, 0.54, 0.45, 0.43, 0.46, 0.44, 0.51, 0.42, 0.50]
            if win
            else [0.51, 0.53, 0.58, 0.50, 0.46, 0.53, 0.46, 0.47, 0.49, 0.51]
        )[i - 1]
        cut = round(n * fraction)
        shots = [(a, cut), (b, n - cut)]
    edit = splits(key, 24, [(k, l, branch) for k, l in shots])
    assert edit[-1].stop / 24 >= words + lead + 0.35
    return key, edit, lead, words


def shots():
    for i, film in enumerate(timeline):
        for event in film["events"]:
            yield from chapter(i, event["slot"])
    for i in range(1, 11):
        for branch in ("hold", "clear"):
            yield from ending(i, branch)[1]


if __name__ == "__main__":
    import collections

    all_shots = list(shots())
    durations = collections.Counter(v.source for v in all_shots)
    print(
        len(all_shots),
        "unbroken shots,",
        len(durations),
        "separate negatives,",
        sum(x.frames for x in all_shots),
        "frames",
    )
    print("repeated angles", [(k, c) for k, c in durations.items() if c > 1])
    print(
        "long shots",
        [
            (v.name, v.source, round(v.frames / v.hz, 1))
            for v in all_shots
            if v.frames / v.hz > 4.5 and isinstance(v.source, int)
        ],
    )

# The names record the take that was selected, regardless of the render order.
selected = {k: "b" for k in (55, 60, 72)}
selected.update(
    {
        53: "close",
        97: "close",
        153: "again",
        81: "close",
        41: "again",
        169: "again",
        88: "again",
        114: "close",
        163: "close",
        33: "again",
        104: "again",
        141: "again",
        142: "again",
        21: "again",
        18: "iss",
        146: "iss",
        131: "again",
        106: "again",
        16: "again",
        77: "again",
        96: "again",
        3: "again",
        119: "again",
        123: "again",
        145: "again",
        107: "again",
        109: "again",
        91: "again",
        12: "again",
        64: "again",
        75: "again",
        170: "again",
        116: "again",
        74: "again",
        69: "again",
        50: "again",
        51: "pilot",
        52: "again",
    }
)


def roll(k):
    return f"{selected.get(k, 'cam')}-{k:03}"


def negative(shot):
    return (
        studio / "acting" / (shot.source + ".mp4")
        if isinstance(shot.source, str)
        else studio / "wan" / (roll(shot.source) + ".mp4")
    )
