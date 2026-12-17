"""Record dialogue over the moving, closed-mouth cast plates from photography.py."""

import hashlib
import json
import math
import os
import pickle
import random
import sys
import time
import types
from pathlib import Path

import cv2
import numpy as np
import onnxruntime as ort
from scipy.io import wavfile
from recordings import recording
from articulation import drive, transition
from scipy.signal import resample_poly

sys.path.insert(0, str(Path("../ditto").resolve()))
if sys.platform == "win32":
    dlls = list((Path(sys.prefix) / "Lib/site-packages/nvidia").glob("*/bin"))
    handles = [os.add_dll_directory(str(d)) for d in dlls]
    os.environ["PATH"] = (
        os.pathsep.join(map(str, dlls)) + os.pathsep + os.environ["PATH"]
    )
ort.preload_dlls(directory="")
import torch
from review_speech import load as load_mesh
from texture import transfer

src = Path("../actor")
tmp = Path("../renders")
studio = Path("../finish")
test = "audition" in sys.argv
acting = studio / ("audition" if test else "acting")
acting.mkdir(exist_ok=True)
cfg = src / "ditto_cfg/v0.4_hubert_cfg_trt.pkl"
assert (
    hashlib.sha256(cfg.read_bytes()).hexdigest()
    == "be6729ca19e25269c4447d8ff4062e18de053b0f6dd38fdb6ef8166de6e8f3e3"
)


# Match the hand-framed region used by the quality-control pass.
mesh = load_mesh()


# Restrict the upstream settings file to its three array constructors.
class Config(pickle.Unpickler):
    def find_class(self, module, name):
        return {
            ("numpy", "dtype"): np.dtype,
            ("numpy", "ndarray"): np.ndarray,
            ("numpy._core.multiarray", "_reconstruct"): np.core.multiarray._reconstruct,
        }[(module, name)]


with cfg.open("rb") as fp:
    opts = Config(fp).load()
for block in [opts["audio2motion_cfg"], *opts["base_cfg"].values()]:
    for key, val in block.items():
        if isinstance(val, str) and val.endswith(".engine"):
            block[key] = (
                val.rsplit("_fp", 1)[0].replace("warp_network", "volume") + ".onnx"
            )


# Use OpenCV for feathering on Windows instead of compiling the optional Cython module.
def blend(mask, rendered, frame, out):
    cv2.blendLinear(
        np.clip(rendered, 0, 255).astype("uint8"), frame, mask.copy(), 1 - mask, dst=out
    )
    transfer(frame, out, mask, mesh)


blend_module = types.ModuleType("core.utils.blend")
blend_module.blend_images_cy = blend
sys.modules[blend_module.__name__] = blend_module

from core.utils import load_model


def session(model_path, device="cuda", **kwargs):
    for net in ["decoder", "volume"]:
        model_path = model_path.replace(net + ".onnx", net + "16.onnx")
    config = ort.SessionOptions()
    config.intra_op_num_threads = 4
    config.inter_op_num_threads = 1
    config.log_severity_level = 3
    cuda = (
        "CUDAExecutionProvider",
        {
            "arena_extend_strategy": "kSameAsRequested",
            "cudnn_conv_algo_search": "HEURISTIC",
            "cudnn_conv_use_max_workspace": "0",
        },
    )
    gpu = not any(
        s in model_path for s in ["blaze_face", "face_mesh", "stitch", "extractor"]
    )
    providers = ([cuda] if gpu else []) + ["CPUExecutionProvider"]
    m = ort.InferenceSession(model_path, sess_options=config, providers=providers)
    print(model_path, m.get_providers()[0], flush=True)
    if gpu:
        assert m.get_providers()[0] == "CUDAExecutionProvider"
    return m, "onnx"


load_model.load_model = session

import stream_pipeline_offline as pipeline
from core.atomic_components import cfg as settings
from core.atomic_components import source2info
from core.aux_models.mediapipe_landmark478 import Landmark478
from core.models.appearance_extractor import AppearanceExtractor
from core.models.motion_extractor import MotionExtractor

settings.load_pkl = lambda _: opts


# The original characters are framed manually. No face search or identification.
class Cast(source2info.Source2Info):
    def __init__(self, a, b, c, eyes, appearance, motion):
        self.landmark478 = Landmark478(**eyes)
        self.appearance_extractor = AppearanceExtractor(**appearance)
        self.motion_extractor = MotionExtractor(**motion)

    def _crop(self, img, **kwargs):
        h, w = img.shape[:2]
        scale = 0.985 * h / 512
        matrix = np.array(
            [
                [scale, 0, 0.503 * w - 256 * scale],
                [0, scale, 0.39 * h - 256 * scale],
                [0, 0, 1],
            ],
            np.float32,
        )
        roi = cv2.warpAffine(
            img,
            matrix[:2],
            (512, 512),
            flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP,
            borderMode=cv2.BORDER_REPLICATE,
        )
        return roi, matrix, None


from core.atomic_components import avatar_registrar

avatar_registrar.Source2Info = Cast

cv2.setNumThreads(3)
torch.set_num_threads(2)
pipeline.print_cfg = lambda **k: None
from functools import partial

pipeline.tqdm = partial(pipeline.tqdm, disable=True)
pipeline.VideoWriterByImageIO = partial(
    pipeline.VideoWriterByImageIO, crf=10, pixelformat="yuv444p"
)
sdk = pipeline.StreamSDK(str(cfg), str(src / "ditto_onnx"))
# Preserve the original eyes, hair, ears and background. The driving model
# contributes expression only, centered on the lower face. A soft transition
# across the cheeks avoids a hard border or the old square texture change.
yy, xx = np.mgrid[:512, :512]
radius = np.hypot((xx - 255) / 138, (yy - 332) / 121)
weight = np.clip((1 - radius) / 0.47, 0, 1)
sdk.putback.mask_ori_float = (weight**2 * (3 - 2 * weight)).astype(np.float32)
timeline = json.loads(Path("film/timeline.json").read_text(encoding="utf8"))


def take(i, j):
    ev = next(e for e in timeline[i]["events"] if e["slot"] == j)
    name = f"{i:02}-{j}"
    path = acting / ("take-" + name)
    output = path.with_suffix(".mp4")
    if output.is_file() and "refresh" not in sys.argv:
        return
    t0 = time.time()
    seed = 124 + i * 12 + j
    np.random.seed(seed)
    random.seed(seed)
    from edit_list import performance

    reel, length = performance(i, j)
    if test:
        reel = os.environ.get("TEST_REEL", "pilot-101")
        length = int(os.environ.get("TEST_LENGTH", "75"))
    plate = studio / "wan" / (reel + ".mp4")
    assert plate.is_file(), plate
    sr, data = wavfile.read(recording(name))
    assert sr == 24000 and len(data) == ev["samples"]
    delay = (ev["voice"] - ev["start"]) * 800
    end = (ev["end"] - ev["start"]) * 800
    speech = np.pad(data.astype(np.float32) / 32768, (delay, end - delay - len(data)))
    speech = resample_poly(speech, 2, 3).astype(np.float32)
    # In-points are chapter-accurate. Coverage takes over before the plate
    # ends, so the actor and any background action run in one direction.
    frames = math.ceil(length * 25 / 30) + 4
    speech = speech[: frames * 640]
    assert len(speech) == frames * 640
    print(name, frames, flush=True)
    expression = (
        [3, 4]
        if i in (9, 10) and j in (0, 6)
        else [4, 5]
        if i in (0, 5, 7) and j in (0, 6)
        else 4
    )
    sdk.setup(
        str(plate),
        str(path),
        template_n_frames=frames,
        smo_k_s=1,
        relative_d=True,
        use_d_keys=("exp",),
        drive_eye=False,
        sampling_timesteps=24,
        emo=expression,
        max_size=1536,
    )
    assert sdk.source_info_frames == frames, (plate, frames, sdk.source_info_frames)
    # A listening actor occasionally purses their lips. Subtract that
    # incidental motion from the driving target, leaving the original input
    # landmarks intact for the warp. Retain the real eyes, head and breathing.
    faces = sdk.source_info["x_s_info_lst"]
    resting = np.mean([frame["exp"] for frame in faces[:4]], axis=0)
    mouth = sdk.motion_stitch.fix_exp_a1
    controls = {
        n: {"delta_exp": (resting - f["exp"]) * mouth, "vad_alpha": drive(name, n)}
        for n, f in enumerate(faces)
    }
    sdk.setup_Nd(N_d=frames, fade_in=4, fade_out=3, ctrl_info=controls)
    # The offline motion model produces a whole phrase at once. Shape
    # the expression on the way to and from each lip contact before the
    # model applies the per-frame speaking contribution.
    as_poses = sdk.audio2motion.cvt_fmt
    sdk.audio2motion.cvt_fmt = lambda x: transition(name, as_poses(x))
    try:
        sdk.audio2motion_queue.put(sdk.wav2feat.wav2feat(speech))
        sdk.close()
    finally:
        sdk.audio2motion.cvt_fmt = as_poses
    video = cv2.VideoCapture(sdk.tmp_output_path)
    count = int(video.get(cv2.CAP_PROP_FRAME_COUNT))
    video.release()
    # Some HuBERT window boundaries produce one trailing hold. The editor
    # cuts on the 30 fps event boundary and never extends the dialogue.
    assert frames <= count <= frames + 1, (count, frames)
    Path(sdk.tmp_output_path).replace(output)
    # The next cast plate may contain several hundred MiB of volumetric data.
    sdk.source_info = None
    print("Finished", name, round(time.time() - t0, 2), "seconds", flush=True)


for x in sys.argv[1:]:
    if x.isdigit():
        for j in (0, 1, 5, 6):
            take(int(x), j)
    elif "-" in x:
        take(*map(int, x.split("-")))
