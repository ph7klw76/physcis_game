"""Generate the second-unit footage with LTX Video locally. See film/README.md."""

import gc
import hashlib
import os
import subprocess
import sys
import time
from pathlib import Path

from fetch_motion import sources

sys.path.insert(0, str(Path("../ComfyUI").resolve()))
os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["TOKENIZERS_PARALLELISM"] = "false"
import av
import numpy as np
import torch
from comfy import model_management as memory
from comfy import sample, samplers, sd, utils

root = Path("../renders")
script = [
    "The worried scientist in the orange suit turns to look at the frightened crew. The people behind her brace for impact. Emergency lights flicker.",
    "A rotating silver beacon plunges away from the camera towards the blue planet as sunlight glints off the antenna. Camera tilts down.",
    "Two space probes drift past each other on different trajectories above a planet. Their glowing blue engines ignite. Tracking shot.",
    "The ship flies straight through a swirling amber dust storm. Golden eddies of luminous gas roll past the window as the cockpit shudders.",
    "Camera tracks past the panels of a rotating communications satellite over a red planet, with golden sunlight flashing across the lens.",
    "Extreme macro tracking shot. An antique clock with rapidly turning interlocking brass gears glinting in violet light. Shallow depth of field.",
    "The silver scout banks sideways above a planet lit by flowing green aurora. A streak of blue engine exhaust traces its path.",
    "Green oscillating lines on an old oscilloscope flicker and change shape as the camera tracks along a battered audio receiver.",
    "Extreme macro tracking across a precision physics bench as a single pulse of violet light flashes across two opposing sensors.",
    "The woman in an orange space suit turns a dial with one hand. A row of luminous indicator lights starts to turn on.",
    "A joyful reunion. Exhausted siblings hold one another tightly in a hug. The woman closes her eyes with a smile and squeezes her brother, while the crew celebrates behind her.",
    "An expansive space rescue ship glides past Earth. Camera tracks the hull of the ship, the bright blue planet moving in the background.",
    "Shaky tracking camera follows three adults running away from camera into a spacecraft corridor through red emergency light. Their arms swing with their steps, smoke pours across the airlock.",
    "Very close handheld shot of a spacesuited pilot. Eyes blink and he looks down, a gold reflection of the horizon moves smoothly across his glass visor as his helmet turns.",
    "The gloved hand of a pilot pushes the two metal throttle levers forward in sync. Cyan lights illuminate the console as the camera follows the hand.",
    "Camera tracks over the shoulder of the pilot, who looks to the side as a violent amber dust cloud swirls across his cockpit window.",
    "In a narrow passage between two huge planets, a tiny orbital station spins slowly in the gap. Camera rushes forward. Blue and red lens streaks.",
    "The gloved hand turns a ticking antique pocket watch towards the light. The brass gears are spinning. Macro lens focused on the mechanism.",
    "Vast emerald curtains of aurora ripple in waves over Earth. A slow camera pan across the cockpit window reveals more of the glowing planet.",
    "A female flight scientist adjusts her headphones with one hand. She leans slightly forward in surprise and glances to the side. Indigo light falls across her eyes.",
    "Extreme macro dolly past a violet crystalline barrier as light shines through it and reflects prismatic violet caustics off the nearby machinery.",
    "Camera sweeps across thousands of miniature cyan lamps. A wave of light sweeps across the array as rows of lights turn on together. Shallow depth of field.",
    "The man and woman in spacesuits stand side by side, looking at a golden sunrise over Earth. She leans against his shoulder as the camera slowly moves behind them. Warm sunlight flares.",
    "A dark-haired pilot blinks. The luminous lens of an artificial intelligence focuses, its glowing blue iris opening wider as it watches the man.",
    "Camera rolls with the orbital station while a torrent of metallic pieces flies past in zero gravity and warning beacons blink. The ring turns slowly above a blue world.",
    "The exploration ship dives past camera. Clouds rush by beneath it as it banks into the golden sunlight, a bright reflection moves over the hull.",
    "Thrusters light up and twin space probes accelerate away from camera, streaks rush past, a chase shot.",
    "Tracking shot of a cargo ship slowly vanishing into a violent golden storm of glowing dust, turbulent rolling clouds.",
    "In vacuum, the two docking rings drift towards one another as camera cranes across the red and blue docking lights.",
    "The small brass weight on the end of a spring bobs up and down inside its glass case. The purple laser pulses. Close up camera tracks to the right.",
    "The scout veers sideways in a large banked turn through the emerald aurora, leaving behind a luminous curved trail.",
    "The antenna tilts towards rippling blue sheets of light in the night sky. Camera circles the large antenna dish.",
    "An engineer wearing safety glasses looks down and adjusts the delicate instrument with her hand as a beam of violet light passes through glass optics.",
    "The camera flies over the rim of a slowly rotating wheel space station, gliding past the solar panels as lights turn on in sequence.",
    "Thrusters ignite and the spacecraft flies towards Earth, the planet turning slowly below. Camera pulls back, brilliant golden sunrise flares at the horizon.",
    "A mechanical lens rotates into focus inside a spacecraft computer, blue light pulses, close up of the iris turning towards us.",
    "Pickup in orbit. A silver robotic arm gently retracts, bringing a gold navigation beacon closer into a rescue bay. Earth glides by in the background.",
    "From inside the cockpit, the pilot watches two silver probes fly in formation through the glowing cyan boundary.",
    "A gleaming pressure vessel glides away from the swirling gold clouds below. The sun shines on the hull.",
    "Closeup of a circular docking door locking securely, the latches gripping tight, green lamps coming on.",
    "A golden balance wheel rocks as clock gears turn. Three warm indicator lights glow softly.",
    "The camera tracks through an observation window, the small probe rolls gently on its axis as it arrives. Emerald aurora flows behind it.",
    "The woman in an orange flight suit, eyes closed, smiles in relief as she listens to the radio. A tear rolls down her cheek.",
    "A sharp flash of violet light catches a glass detector. A tracking camera shows the glittering reflection inside the lens, then the glow fades slowly.",
    "Survivors in orange coveralls walk through the airlock towards the camera, raising their arms, cheering, laughing and smiling.",
    "The astronauts turn their faces up to feel the rain and smile. Rain falls through warm sunlight, wet grass blows gently in the wind. Camera moves slowly towards the siblings.",
    "A concerned astronaut looks behind him then turns to look at the controls. Emergency lighting glows red.",
    "A gloved hand slams the emergency brake button. The red emergency light flashes and reflects on the glass.",
]


def prompt(k):
    return (
        "Cinematic live action footage. "
        + script[k]
        + " One continuous shot, natural movement, detailed practical effects, fine film grain."
    )


def cache(k):
    return root / (
        "text-"
        + str(k)
        + "-"
        + hashlib.sha256(prompt(k).encode()).hexdigest()[:8]
        + ".safetensors"
    )


def save_text(ids):
    if all(cache(k).exists() for k in ids):
        return
    clip = sd.load_clip([str(root / sources[1][2])], clip_type=sd.CLIPType.LTXV)
    for k in ids:
        if cache(k).exists():
            continue
        tokens = clip.tokenize(prompt(k))
        out = clip.encode_from_tokens_scheduled(tokens, show_pbar=False)[0][0]
        print("prompt", k, out.shape, flush=True)
        utils.save_torch_file({"embedding": out.contiguous().cpu()}, str(cache(k)))
    memory.unload_all_models()


def input_frame(k, w, h):
    # Decode a single camera frame from the 2 by 2 shot sheet.
    sheet = ["archive", "unit", "exterior", "return"][k // 12]
    src = Path("film/cast") / (sheet + "-" + str(k % 12 // 4) + ".png")
    filt = f"crop=trunc(iw/2)-16:trunc(ih/2)-14:{k % 2}*trunc(iw/2)+8:{k // 2 % 2}*trunc(ih/2)+7,scale={w}:{h}:flags=lanczos"
    data = subprocess.check_output(
        [
            os.environ.get("FFMPEG", "ffmpeg"),
            "-v",
            "error",
            "-i",
            src,
            "-vf",
            filt,
            "-pix_fmt",
            "rgb24",
            "-f",
            "rawvideo",
            "-",
        ]
    )
    return (
        torch.from_numpy(
            np.frombuffer(data, dtype="uint8").copy().reshape(1, h, w, 3)
        ).float()
        / 255
    )


def render(ids, w=640, h=352, length=65):
    start = time.time()
    from comfy.text_encoders.lt import LTXVT5Tokenizer

    tokenizer = LTXVT5Tokenizer()
    model, _, vae, _ = sd.load_checkpoint_guess_config(
        str(root / sources[0][2]), output_clip=False
    )
    print("model ready", time.time() - start, flush=True)
    for k in ids:
        t0 = time.time()
        # Use exactly one conditioning frame, then diffuse all subsequent frames in space-time.
        seed = 91859 + k * 127
        cond = utils.load_torch_file(str(cache(k)))["embedding"]
        ids_for_text = tokenizer.tokenize_with_weights(prompt(k))["t5xxl"][0]
        attention = torch.tensor(
            [[int(p[0] != 0) for p in ids_for_text]], dtype=torch.long
        )
        assert attention.shape[1] == cond.shape[1]
        positive = [[cond, {"frame_rate": 24.0, "attention_mask": attention}]]
        negative = [
            [torch.zeros_like(cond), {"frame_rate": 24.0, "attention_mask": attention}]
        ]
        torch.manual_seed(seed)
        pixels = input_frame(k, w, h)
        initial = vae.encode(pixels)
        latent = torch.zeros((1, 128, (length - 1) // 8 + 1, h // 32, w // 32))
        latent[:, :, :1] = initial.cpu()
        mask = torch.ones((1, 1, latent.size(2), 1, 1))
        mask[:, :, :1] = 0
        noise = sample.prepare_noise(latent, seed)
        sigmas = torch.tensor(
            [1.0, 0.9937, 0.9875, 0.9812, 0.975, 0.9094, 0.725, 0.4219, 0.0]
        )
        print("camera", k, "encoded", round(time.time() - t0, 1), flush=True)
        data = sample.sample_custom(
            model,
            noise,
            1.0,
            samplers.sampler_object("euler"),
            sigmas,
            positive,
            negative,
            latent,
            noise_mask=mask,
            seed=seed,
            disable_pbar=True,
        )
        print("sampled", k, round(time.time() - t0, 1), data.shape, flush=True)
        memory.unload_all_models()
        movie = vae.decode_tiled(
            data, tile_x=16, tile_y=16, overlap=4, tile_t=5, overlap_t=2
        ).reshape(-1, h, w, 3)
        assert len(movie) == length and torch.isfinite(movie).all()
        path = root / f"unit-{k:02}.mp4"
        with av.open(str(path) + ".tmp.mp4", "w") as mux:
            stream = mux.add_stream("libx264", rate=24)
            stream.width = w
            stream.height = h
            stream.pix_fmt = "yuv420p"
            stream.options = {"crf": "14", "preset": "veryfast", "threads": "3"}
            for j, frame in enumerate(movie):
                f = av.VideoFrame.from_ndarray(
                    (frame.clamp(0, 1) * 255).byte().cpu().numpy(), format="rgb24"
                )
                f.pts = j
                for pkt in stream.encode(f):
                    mux.mux(pkt)
            for pkt in stream.encode():
                mux.mux(pkt)
        Path(str(path) + ".tmp.mp4").replace(path)
        print("Finished", k, round(time.time() - t0, 1), flush=True)
        del movie, data
        gc.collect()


if __name__ == "__main__":
    with torch.inference_mode():
        ids = [int(k) for k in sys.argv[1:] if k.isdigit()]
        if not ids:
            ids = [
                12,
                0,
                1,
                13,
                2,
                14,
                3,
                15,
                4,
                16,
                5,
                17,
                6,
                18,
                7,
                19,
                8,
                20,
                9,
                21,
                10,
                22,
                11,
                23,
                35,
                *range(24, 35),
                46,
                47,
                *range(36, 46),
            ]
        ids = [
            k
            for k in ids
            if "refresh" in sys.argv or not (root / f"unit-{k:02}.mp4").exists()
        ]
        if ids:
            save_text(ids)
            gc.collect()
            memory.soft_empty_cache()
            if "text" not in sys.argv:
                basic = [x for x in ids if x < 24 or x >= 36]
                wide = [x for x in ids if 24 <= x < 36]
                if basic:
                    render(basic)
                if wide:
                    render(wide, 768, 416, 89)
