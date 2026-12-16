"""Audition the sibling performances, using only built-in stock voices.

Run after fetch_restoration.py --voices, in a separate offline speech environment.
Listen for pronunciation, dropped words, articulation and room tone before cutting.
The selected 24 kHz mono recordings in film/voices are the timeline authority.
No sampled voice, clone or speaker reference is used.
"""

import json
import os
import sys
import time
import wave
from pathlib import Path

os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["TOKENIZERS_PARALLELISM"] = "false"

import numpy as np
import torch
from qwen_tts import Qwen3TTSModel

torch.set_num_threads(3)
base = Path("../finish")
save = base / "listening"
lines = json.loads(Path("film/story.json").read_text(encoding="utf8"))
ends = json.loads(Path("film/endings.json").read_text(encoding="utf8"))

# Each entry is a direction to the performer, never spoken text.
calls = [
    "He doesn't yet believe it is her. A pause for the name.",
    "Start in disbelief, then rising alarm. Quick and controlled.",
    "An urgent field report. Surprise at the slower response.",
    "Strained but speaking quickly. He can feel the ship slowing.",
    "Thinking aloud. Surprise as the tug changes direction.",
    "Count the beats evenly. Soft laugh in his voice, a private recollection.",
    "An urgent field report, baffled but clear and steady.",
    "Holding his breath, hoping it's really his sister.",
    "Wonder, then a tentative question.",
    "Amazement turns to dread. Direct the question at a friend.",
    "Taken aback, an exhale of relief. Emphasize forty, end with a quiet smile.",
]
logs = [
    "The battery is dying. Hesitant, almost a whisper.",
    "Calm but insistent. An important warning.",
    "Leaving a clue, a wry and knowing smile.",
    "Weary and slightly breathless, recording a field report.",
    "Quiet, warning her brother to be careful.",
    "Tender and a little wistful. Talking to her brother as if he were just here.",
    "A quiet, troubled field report. A note of disbelief in the last sentence.",
    "A transmission breaks up. A pause after 'is', then urgently calling her brother.",
    "Asking for a sign, worried but trying to sound reassuring.",
    "She's excited to hear her brother, hopeful, willing the lights to stay on.",
    "She is safe now. A trembling smile, speaking softly to her brother.",
]
choices = [
    "He's done with the computer. Short command, decisive.",
    "A request to an old friend over the radio. Deliberate and clear.",
    "Thinking out loud. Emphasize running start.",
    "A dry joke between friends, with a trace of unease.",
    "A calm order just before a risky manoeuvre.",
    "Talking to his missing sister, a bittersweet smile in his voice.",
    "He knows exactly what to do and must be very clear.",
    "Fighting back emotion. He needs to find her.",
    "A quick, thoughtful experiment suggested to his team.",
    "A steady command, urgent but easy to understand.",
    "Warm anticipation. A quiet message of hope.",
]
payoffs = [
    "A catch, then puzzlement. There is more.",
    "A gasp of relief, then a smile for the crew.",
    "Relief and quiet appreciation of what this means.",
    "An excited whisper, listening at the airlock.",
    "Sudden recognition when the clock strikes. Excited.",
    "A quick field report. Things are going right.",
    "She has just been heard for the first time in eight years. She is on the verge of tears with relief.",
    "Listening and quietly excited at the first response.",
    "Short, urgent and quietly triumphant. The very last passenger is safe.",
    "A quiet homecoming.",
]


def script():
    for i, e in enumerate(lines):
        for j, kind in [(0, calls), (6, logs), (8, choices)]:
            text = e["lines"][e["order"].index(j)]
            yield f"{i:02}-{j}", j == 6, text, kind[i], 7941 + i * 37 + j
        if i:
            yield (
                f"end-{i:02}-clear",
                i == 7 or i == 10,
                ends[i - 1][1],
                payoffs[i - 1],
                1011 + i * 19,
            )


def take(name, lena, words, direction, seed):
    notes = (
        "Natural conversational American English. A tired woman in her thirties speaking to her brother by radio. Intimate, clear and unforced, at a normal conversational pace. "
        if lena
        else "Natural American English dialogue. A rugged man in his early forties, low register. A pilot talking to his team over a radio, brisk, intimate, conversational. "
    ) + direction
    if name == "00-0":
        seed = 381
        notes = "Realistic dialogue in American English. A rugged man in his early forties, taut and urgent. Low register, restraining his disbelief. He is talking to a friend over a radio. Slow down on the final sentence."
    if name == "00-6":
        seed = 721
        notes = "Natural American English. A very tired woman in her mid thirties, she's breathless and trying to stay calm. Urgent and quiet with carefully pronounced words."
    if name == "end-10-clear":
        seed = 570
        words = "Eight years, Elias... Do you remember what rain smells like? ... We're home."
        notes = "In natural American English. A tired woman in her mid thirties, intimate, hushed and very relieved. Her voice trembles with a smile. A long pause before the last two words. No narration."
    revision = json.loads(Path("film/voice-edits.json").read_text(encoding="utf8"))[
        name
    ]
    if "direction" in revision:
        notes = revision["direction"]
        seed = revision["seed"]
        words = revision.get("pronunciation", words)
    speaker = "Sohee" if lena else "Ryan"
    assert revision["file"] == f"{name}-{speaker}-{seed}"
    return name, speaker, words, notes, seed


def record(model, name, speaker, words, notes, seed):
    path = save / f"{name}-{speaker}-{seed}.wav"
    if path.exists():
        return
    start = time.time()
    torch.manual_seed(seed)
    np.random.seed(seed)
    samples, sr = model.generate_custom_voice(
        text=words,
        language="English",
        speaker=speaker,
        instruct=notes,
        max_new_tokens=215,
        temperature=0.77,
        subtalker_temperature=0.78,
        top_p=0.90,
        repetition_penalty=1.06,
    )
    x = np.asarray(samples[0]).flatten()
    assert sr == 24000 and np.isfinite(x).all() and np.std(x) > 1e-4
    x = x / max(np.abs(x).max() / 0.88, np.mean(x * x) ** 0.5 / 0.105)
    temp = path.with_suffix(".part")
    with wave.open(str(temp), "wb") as w:
        w.setparams((1, 2, sr, 0, "NONE", "NONE"))
        w.writeframes((x * 32767).astype("<i2").tobytes())
    temp.replace(path)
    print(
        path.name,
        round(len(x) / sr, 2),
        round(time.time() - start, 1),
        round(torch.cuda.max_memory_allocated() / 2**20),
        flush=True,
    )


def session(keys):
    save.mkdir(exist_ok=True, parents=True)
    model = Qwen3TTSModel.from_pretrained(
        str((base / "voice").resolve()),
        device_map="cuda:0",
        dtype=torch.bfloat16,
        attn_implementation="sdpa",
        local_files_only=True,
    )
    for row in script():
        name, *other = take(*row)
        if not keys or name in keys:
            record(model, name, *other)


if __name__ == "__main__":
    session(sys.argv[1:])
