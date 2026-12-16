"""Break captions at measured word boundaries and keep lines together."""

import functools
import json
import math
from pathlib import Path

alignment = json.loads(Path("film/alignment.json").read_text(encoding="utf8"))
sr = 24000
weak = {
    "a",
    "an",
    "the",
    "their",
    "his",
    "her",
    "this",
    "that",
    "my",
    "your",
    "its",
    "two",
    "one",
    "of",
    "to",
    "and",
    "or",
    "but",
    "at",
    "from",
    "where",
    "for",
    "in",
    "with",
    "by",
    "than",
    "if",
    "as",
    "on",
    "no",
    "we",
    "our",
    "i",
    "it",
    "you",
    "she",
    "they",
    "how",
    "can",
    "is",
    "will",
    "what",
    "which",
    "into",
    "only",
    "both",
    "every",
    "all",
    "have",
    "so",
    "any",
    "first",
    "each",
    "second",
}
joiners = {
    "and",
    "or",
    "but",
    "when",
    "where",
    "then",
    "with",
    "if",
    "before",
    "so",
    "while",
    "because",
}


def quality(words, stop):
    if stop == len(words):
        return 0
    before = words[stop - 1]
    if before.endswith((".", "?", "!")):
        return 0
    if before.endswith(","):
        return 1
    if before.lower() in weak:
        return 12
    if words[stop].lower() in joiners:
        return 1.5
    return 4.0


def wrap(body, width):
    if len(body) <= width:
        return body
    words = body.split()
    best = (math.inf, None)
    for k in range(1, len(words)):
        if k == 1 and words[0].startswith("["):
            continue
        a, b = " ".join(words[:k]), " ".join(words[k:])
        if max(len(a), len(b)) > width:
            continue
        cost = 0.31 * abs(len(a) - len(b)) + quality(words, k)
        if cost < best[0]:
            best = cost, a + "\n" + b
    return best[1]


def captions(name, speaker, text, count, width=42):
    entry = alignment[name]
    assert entry["text"] == text and entry["samples"] == count, name
    words = text.split()
    edges = entry["edges"].copy()
    assert len(edges) == len(words) + 1
    # The payoff is two words whispered after a long pause. Give them at
    # least a second to read, without revealing them during the question.
    if name == "end-10-clear":
        edges[-3] = min(edges[-3], count - sr)

    @functools.lru_cache(None)
    def split(start):
        if start == len(words):
            return 0, []
        best = math.inf, []
        for stop in range(start + 1, len(words) + 1):
            prefix = "" if start else "[" + speaker + "] "
            body = prefix + " ".join(words[start:stop])
            dt = (edges[stop] - edges[start]) / sr
            if dt < 0.98:
                continue
            layout = wrap(body, width)
            if layout is None:
                continue
            score = (
                1.7 + 0.32 * (dt - 3.4) ** 2 + 0.18 * max(0, len(body) / dt - 18) ** 2
            )
            score += quality(words, stop)
            score += 0.016 * max(0, len(body) - 63) ** 2
            # Prefer cuts between sentences but let very short fragments
            # stay together to avoid rapid changes.
            score += sum(2.1 for w in words[start : stop - 1] if w[-1] in ".!?")
            if name == "end-10-clear" and any(
                start < edge < stop for edge in (3, len(words) - 2)
            ):
                continue
            tail, extra = split(stop)
            if score + tail < best[0]:
                best = (score + tail, [(edges[start], edges[stop], layout), *extra])
        return best

    cost, rows = split(0)
    assert math.isfinite(cost) and rows, name
    return rows
