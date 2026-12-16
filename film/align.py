"""Estimate word boundaries from local dry recordings by forced CTC alignment.

The transcript remains authoritative. The recognizer supplies the timing only.
The resulting alignment.json lets the renderer run without a recognizer.
"""

import hashlib
import itertools
import json
import os
import re
import sys
import wave
from pathlib import Path

os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["TOKENIZERS_PARALLELISM"] = "false"
os.environ["CUDA_VISIBLE_DEVICES"] = ""

import numpy as np
import torch
from scipy.signal import resample_poly
from transformers import Wav2Vec2ForCTC
from recordings import recording

home = Path("../finish/align")
torch.set_num_threads(2)
vocab = json.loads((home / "vocab.json").read_text())
chars = {n: c for c, n in vocab.items()}


def soundtrack():
    episodes = json.loads(Path("film/story.json").read_text(encoding="utf8"))
    for i, film in enumerate(episodes):
        for slot, spoken in zip(film["order"], film["lines"]):
            yield f"{i:02}-{slot}", spoken
    for i, (_, win, hold) in enumerate(
        json.loads(Path("film/endings.json").read_text(encoding="utf8")), 1
    ):
        yield f"end-{i:02}-clear", win
        yield f"end-{i:02}-hold", hold


def symbols(body):
    return "|".join(re.sub("[^A-Z']", "", w.upper()) for w in body.split())


def path_for(probs, target):
    # Viterbi search over an explicit blank between every pair of letters.
    # Skip directly over a blank only when adjacent letters are different.
    labels = np.zeros(2 * len(target) + 1, dtype=np.int32)
    labels[1::2] = target
    cost = np.full(len(labels), -np.inf)
    cost[0] = 0.0
    parent = np.zeros((len(probs), len(labels)), dtype=np.int8)
    legal = (labels != 0) & (labels != np.roll(labels, 2))
    legal[:2] = False
    idx = np.arange(len(labels))
    for t, scores in enumerate(probs):
        stay = cost
        one = np.roll(cost, 1)
        one[0] = -np.inf
        two = np.where(legal, np.roll(cost, 2), -np.inf)
        moves = np.stack((stay, one, two))
        parent[t] = np.argmax(moves, axis=0)
        cost = moves[parent[t], idx] + scores[labels]
    step = len(labels) - 2 + int(cost[-1] > cost[-2])
    assert np.isfinite(cost[step])
    state = np.empty(len(probs), dtype=np.int32)
    for t in reversed(range(len(probs))):
        state[t] = step
        step -= int(parent[t, step])
    assert step == 0
    return state


def locate(model, key, line):
    file = recording(key)
    with wave.open(str(file), "rb") as src:
        assert src.getframerate() == 24000 and src.getnchannels() == 1
        x = (
            np.frombuffer(src.readframes(src.getnframes()), "<i2").astype(np.float32)
            / 32768
        )
    v = resample_poly(x, 2, 3).astype(np.float32)
    normalized = (v - v.mean()) / np.sqrt(np.var(v) + 1e-7)
    output = model(torch.from_numpy(normalized)[None]).logits[0]
    logprobs = torch.log_softmax(output, dim=-1).cpu().numpy()
    guess = "".join(
        chars[n] for n, _ in itertools.groupby(np.argmax(logprobs, axis=1)) if n != 0
    ).replace("|", " ")
    text = symbols(line)
    labels = [vocab[c] for c in text]
    positions = path_for(logprobs, labels)
    # Conv features have a 320-sample stride at 16 kHz and a 400-sample window.
    centers = []
    for k in range(len(labels)):
        choices = np.flatnonzero(positions == k * 2 + 1)
        at = choices[np.argmax(logprobs[choices, labels[k]])]
        centers.append(int((320 * at + 200) * 3 / 2))
    stops = []
    for n, c in enumerate(text):
        if c != "|":
            continue
        a, b = centers[n - 1], centers[n + 1]
        # Find a quiet valley between the adjacent phonetic anchors. Long
        # pauses keep the upcoming sentence hidden until close to onset.
        mid = max((a + b) // 2, b - 5200)
        candidates = range(max(a + 100, mid - 1570), min(b - 90, mid + 1720), 60)

        def score(t):
            return (
                float(np.abs(x[t - 240 : t + 240]).mean()) + 0.011 * abs(t - mid) / 1560
            )

        t = min(candidates, key=score) if candidates else mid
        stops.append(int(t))
    edges = [0, *stops, len(x)]
    assert len(edges) == len(line.split()) + 1 and min(np.diff(edges)) > 0
    return dict(
        samples=len(x),
        text=line,
        edges=edges,
        sha256=hashlib.sha256(file.read_bytes()).hexdigest(),
    ), guess


def main(keys):
    file = Path("film/alignment.json")
    check = home / "review.json"
    records = (
        json.loads(file.read_text(encoding="utf8")) if keys and file.is_file() else {}
    )
    transcript = (
        json.loads(check.read_text(encoding="utf8")) if keys and check.is_file() else {}
    )
    names = {name for name, _ in soundtrack()}
    if keys and (len(records) != 119 or set(keys) - names):
        raise ValueError("Start with a full alignment, then specify known line IDs.")
    model = Wav2Vec2ForCTC.from_pretrained(
        str(home.resolve()), local_files_only=True, use_safetensors=True
    ).eval()
    for key, spoken in soundtrack():
        if keys and key not in keys:
            continue
        records[key], transcript[key] = locate(model, key, spoken)
        print(key, transcript[key], flush=True)
    assert set(records) == names and len(records) == 119
    if records:
        file.write_text(
            "{\n"
            + ",\n".join(
                "  " + json.dumps(k) + ": " + json.dumps(records[k])
                for k in sorted(records)
            )
            + "\n}\n",
            encoding="utf8",
        )
        (home / "review.json").write_text(json.dumps(transcript, indent=2) + "\n")


if __name__ == "__main__":
    with torch.inference_mode():
        main(sys.argv[1:])
