# Last Light · Director’s cut

A distress call from Meridian sends the rescue ship Dawn through ten linked universes. The captain has a personal reason to believe the crew survived. You are the flight scientist. Your decisions guide the ship through discovery, contact and the return flight.

[Play the campaign](https://ph7klw76.github.io/physcis_game/) by selecting **Opening film**. Use **Watch briefing** in the atlas, lab toolbar or mission brief. The selector opens any film. Skip to **Story**, **Experiment** or **Orders** and adjust the playback speed. Opening the transcript pauses playback. Choose a time to resume there. Captions appear beneath the picture in the page so the instrument readouts remain visible. Each atlas card starts its matching film. It opens the lab on completion or when skipped. A text panel gives two starting settings. Manual playback retains the replay controls. See the [undergraduate perspective and revision notes](review.md). Playing, skipping and closing the films have no effect on budgets or scores.

| Episode | Film | Running time | Flight problem |
| --- | --- | ---: | --- |
| Opening | [Last Light](https://ph7klw76.github.io/physcis_game/films/last-light-00.mp4) | 72.8 s | Recover the lost station’s route |
| 01 | [The long fall](https://ph7klw76.github.io/physcis_game/films/last-light-01.mp4) | 67.1 s | Approach the beacon under unfamiliar gravity |
| 02 | [At ignition](https://ph7klw76.github.io/physcis_game/films/last-light-02.mp4) | 75.8 s | Test how speed changes engine response |
| 03 | [The invisible tide](https://ph7klw76.github.io/physcis_game/films/last-light-03.mp4) | 69.6 s | Predict drag in an invisible cloud |
| 04 | [The still point](https://ph7klw76.github.io/physcis_game/films/last-light-04.mp4) | 73.8 s | Hold position beside a relay |
| 05 | [A clock out of time](https://ph7klw76.github.io/physcis_game/films/last-light-05.mp4) | 71.7 s | Decode a damaged spring clock |
| 06 | [The sideways wind](https://ph7klw76.github.io/physcis_game/films/last-light-06.mp4) | 71.1 s | Isolate the forces deflecting a scout |
| 07 | [The scattered call](https://ph7klw76.github.io/physcis_game/films/last-light-07.mp4) | 73.7 s | Reconstruct a dispersed signal |
| 08 | [A thread through stone](https://ph7klw76.github.io/physcis_game/films/last-light-08.mp4) | 71.9 s | Get a message through the barrier |
| 09 | [Forty lights](https://ph7klw76.github.io/physcis_game/films/last-light-09.mp4) | 72.6 s | Locate the beacon’s thermal crossover |
| 10 | [Bring them home](https://ph7klw76.github.io/physcis_game/films/last-light-10.mp4) | 77.7 s | Test a unified model for the return orbit |

## What happens after a report

Sealing a research report selects one of two short films for that universe. The flight simulation succeeds with a predictive index of at least 70 and at least two of the three unseen values inside the submitted intervals. The thresholds are game design choices. They have no effect on assessment points, navigation or access to the next lab. The score still penalizes unnecessarily wide intervals. Coverage in three cases cannot establish calibration.

If the approach fails, open **Try a course correction**. Use the debrief to predict a fourth value. A prediction within the displayed tolerance plays the successful ending. The tolerance is `0.10 × (|true response| + world floor)`, rounded to three significant digits. This optional practice result lasts for the current report view. Reloading restores the original result. The ending follows the sound setting and starts paused on initial entry when reduced motion is requested. The written dialogue remains available if playback fails.

## Scientific scope

The story is fictional. The flight orders ask for the observables available in each lab. An instantaneous acceleration does not by itself determine a braking distance or a trajectory. The incident scenes and characters are synthetic. Only instrument readings and plots represent numerical experiments. Arrow lengths are scaled for visibility. The two instrument sweeps in each briefing show simulated, noise-free examples on an independent demonstration seed. They do not use the student's seed or the blind cases. Plots show how the response varies with x at two fixed z settings. The student must independently evaluate the evidence in the laboratory.

See [physical assumptions and units](../docs/physics.md). The game’s TypeScript implementation supplies parameters and numerical reference results. The production script evaluates all 2,400 instrument states with the independent [Python oracle](../tests/oracle.py) and checks their agreement within 0.000002 times the larger of one and the absolute response. This includes the oscillator’s zero-crossing calculation, a barrier current check and free energy minimization. The oscillator shows release positions and the period for each trial. The wave display compares snapshots at one elapsed time. The barrier schematic compares incoming and transmitted amplitudes in identical exterior media. It omits the reflected wave and absolute phase. The spin markers illustrate rounded mean alignment.

## Production and provenance

Captain Elias, flight director Mira Chen, station scientist Lena and flight computer Atlas carry the radio drama across the crossings. Each film has nine chapters. The first four change order to let a particular character introduce the situation. The next three use independently checked scientific animation, followed by a flight decision and experimental orders. Lena’s recovered logs are marked separately from her live calls.

The portraits, console, lab environments and cinematic plates were made for the game with OpenAI image generation. See [cast](cast/) and [src/console.png](../src/console.png). Run `python film/web_assets.py` after changing the plates. The public site uses compressed WebP assets.

[Motion production](motion.py) uses [LTX Video](https://huggingface.co/Lightricks/LTX-Video/tree/8984fa25007f376c1a299016d0957a37a2f797bb) locally. We generated 48 camera clips from the plates. The renderer edits neural motion at 640 × 352 or 768 × 416 into the 1080p masters. This material is upscaled. Generated faces, reflections, hands and machinery can change between frames. The mission consequences have their own voice tracks, music, captions and two-shot edits, delivered at 960 × 540, 24 fps.

[Ditto]([Ditto](https://github.com/antgroup/ditto-talkinghead/tree/c3e47eee2e626500017a0556b470d6d4182f85e8) synthesizes head pose, expression and speech motion from the original recordings and portraits. We render volumetric features offline at 25 fps and sample the nearest frame on a 30 fps timeline. Small artifacts in eyelids, teeth or lip timing are possible. The characters are fictional, with synthetic performances. The game uses no footage, voices, dialogue or characters from another game. The [production models](https://huggingface.co/digital-avatar/ditto-talkinghead/tree/e4a2f60328ee7c32af585ac4b3cce299e4c8e254) and upstream software are separate dependencies with their own terms. Only the finished films, posters, subtitles and site assets need to be served. No inference or account is needed in the browser.

Python, Cairo, PyAV and FFmpeg composite the original score, voice tracks, graphics and motion. Manim renders the science animation. The flight computer view uses original moving 3D models, shadow maps and procedural planets rendered via ModernGL. Its level indicator follows the RMS of the recorded voice.

The production environment did not have Chatterbox installed. Elias uses am_michael and Mira uses af_heart. Six additional samples were auditioned for the new roles. Lena uses af_sarah and Atlas uses am_onyx. These are synthetic stock voices from [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) v1.0, Apache 2.0 model weights, via [kokoro-onnx model-files-v1.1](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.1). The exact model and voice bundle hashes are enforced in speech.py. No model weights, reference recordings or system fonts are distributed. Arial and Consolas are rendered using the production machine’s installed fonts. Use fonts available on your machine with equivalent glyph coverage. Manim Community 0.19.1 is MIT licensed. Separate tool licenses apply to the local production dependencies.

## Rebuild from the repository root

Use Node 24, Python 3.12 and FFmpeg 9.0.2 with AAC. Use a separate speech environment with kokoro-onnx 0.6.1, onnxruntime 1.31.1, phonemizer-fork 3.3.2, espeakng-loader 0.2.4 and numpy 2.5.1. Point KOKORO_DIR to the local directory containing kokoro-v1.0.onnx and voices-v1.0.bin. The renderer environment uses manim 0.19.1, pycairo 1.29.2, av 13.1.0 with libx264, numpy 2.5.5, scipy 1.18.1, Pillow 13.0.0, ModernGL 5.12.0 and glcontext 3.0.0 with OpenGL 3.3 support. Set FFMPEG to the executable if it is outside PATH.

1. Edit story.json and endings.json, then run `python film/speech.py sample`, `python film/speech.py` and `python film/speech.py endings` in the speech environment. The sibling directory ../renders holds the WAV masters, speech cache and scratch files. Use a dedicated working directory. For a different engine or pronunciation mapping start with a new speech cache.
2. In the renderer environment run `node --experimental-strip-types film/sweep.mjs` and `python film/instruments.py`. To replace a cached instrument pass, run for example `python film/instruments.py 8 --refresh`.
3. Run `python film/score.py`. Each actual recording is positioned at a measured frame on a 30 fps timeline. The score, caption boundaries, chapter metadata, transcript and compositions use that clock. Cue breaks inside utterances use a search for quiet intervals. A new recording changes the timeline. Re-render each affected video before building the site.
4. For the on-camera performances, use the separate [cast environment](#cast-environment) below. Run `python film/perform.py 0 1 2 3 4 5 6 7 8 9 10`. Completed takes are reused by default. Include `refresh` to regenerate them when any recordings, timing or portraits change. For an individual take, use e.g. `python film/perform.py refresh 4-1` for Mira’s first take in episode 04. Slot numbers identify the original recording, independent of its position in the final edit.
5. Render the [motion shots](#motion-environment). In the renderer environment run `python film/orbit.py` and `python film/outcomes.py`. The latter verifies the frame count and decodes each audio stream before writing outcome-checks.json. Then inspect a short preview using `python film/cinema.py sample 4`. Run `python film/cinema.py 0 1 2 3 4 5 6 7 8 9 10` for the full release. Wait for all masters to finish before running the build. Use the mux flag to reuse the picture intermediates if changing only audio levels.
6. Run `python film/verify.py` to decode every frame, check audio alignment at nine points per film, validate captions, chapters and color, and measure loudness and peaks. It writes checks.json. Run `python film/check_performances.py` to compare motion in each delivered speaking shot to its source take and write performances.json. This detects mismatched clips or still frames. It does not evaluate speech realism. Then run `node film/audit.mjs`, `pnpm build` and `pnpm browser`. Set LIVE_URL to the full published base URL including the trailing slash for a deployed player check. The CI workflow checks the media and plays each film on two viewport sizes without rendering the masters again.

### Motion environment

Use a separate Python 3.12 environment on a CUDA-capable Windows machine. The release uses a command line render with no server, no custom nodes and no external inference service. See the [model terms](https://huggingface.co/Lightricks/LTX-Video/blob/main/LTX-Video-Open-Weights-License-0.X.txt) and [T5 text encoder source](https://huggingface.co/comfyanonymous/flux_text_encoders/tree/6af2a98e3f615bdfa612fbd85da93d1ed5f69ef5). The models and ComfyUI are separate downloads.

```sh
git clone https://github.com/Comfy-Org/ComfyUI ../ComfyUI
git -C ../ComfyUI checkout 637221995f7424a561bd825de3e61ea117dfe1e3
python -m pip install torch==2.8.0 torchvision==0.23.0 torchaudio==2.8.0 --index-url https://download.pytorch.org/whl/cu126
python -m pip install -r film/requirements-motion.txt
python film/fetch_motion.py
python film/motion.py
```

Run the speech step first to create ../renders. The script verifies the original model SHA-256 digests. Allow about 10 GB for these weights and additional space for intermediate files. Use `python film/motion.py refresh 12` to replace the opening evacuation shot. The score uses 30 fps chapter boundaries. When replacing an existing production, use a clean scratch directory or refresh the relevant caches. Rebuild flight paths with `python film/orbit.py refresh` after a staging change. The motion tools are needed only to rebuild the master footage.

### Cast environment

Tested on Windows with Python 3.12, an NVIDIA GPU and CUDA 12. These are offline production steps. Run from the repository root with a clean environment and sibling folders dedicated to this project.

```sh
git clone https://github.com/antgroup/ditto-talkinghead ../ditto
git -C ../ditto checkout c3e47eee2e626500017a0556b470d6d4182f85e8
python -m pip install -r film/requirements-cast.txt
python film/fetch_cast.py
python film/volumes.py
python film/half.py
```

The downloader checks ten pinned inputs against [models.json](models.json). It reuses matching files under ../actor. The manual portrait framing skips face detection and identity models from the full distribution. The conversion promotes the original warp graph to ONNX opset 20 for volumetric grid sampling. Mixed precision on the warp and decoder graphs keeps memory usage down. The renderer requires the CUDA execution provider and uses OpenCV for feathering. Video encoders, fonts, hardware and model runtimes may affect output bytes. Use the published checksums to identify the released cut.

Only final distribution MP4, WebVTT and JPEG assets go in public/films. The player, editable source and validation records are in this repository. Intermediates, binary tools and transient dependency environments stay outside the publication folder.
