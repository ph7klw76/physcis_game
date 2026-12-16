# Last Light · Restored edition

A distress call from Meridian sends the rescue ship Dawn through ten linked universes. The captain has a personal reason to believe the crew survived. You are the flight scientist. Your decisions guide the ship through discovery, contact and the return flight.

[Play the campaign](https://ph7klw76.github.io/physcis_game/) by selecting **Opening film**. Use **Watch briefing** in the atlas, lab toolbar or mission brief. The selector opens any film. Skip to **Story**, **Experiment** or **Orders** and adjust the playback speed. Opening the transcript pauses playback. Opening a dialog pauses any ending on the report. A running lab cycle or camera orbit freezes during the briefing and continues when you return. Choose a time to resume there. Captions appear beneath the picture in the page so the instrument readouts remain visible. Each atlas card starts its matching film. It opens the lab on completion or when skipped. A text panel gives two starting settings. Manual playback retains the replay controls. See the [review of the eleven films and twenty endings](restoration-review.md). Playing, skipping and closing the films have no effect on budgets or scores.

[Open the screening room](https://ph7klw76.github.io/physcis_game/screening.html) to preview the entire collection without starting a lab. Pick a universe, then choose **Briefing**, **On hold** or **Cleared**. The address follows the selected film, so you can share one ending with the class. Select **Play next automatically** and start the opening to screen all 31 in order. For a continuous rescue story, choose **Story · skip holds**. For a class viewing, choose **Opening & briefings** to leave out both results. For a projector, use **Cinema** under the picture. It keeps the player expanded as the film changes and leaves the captions below the image. Use **Exit** or press Escape to return to the list. The player carries the volume, mute, caption and speed settings between clips for this visit. Direct links start paused. The screening room contains story spoilers and has no access to game progress.

| Episode | Film | Running time | Flight problem |
| --- | --- | ---: | --- |
| Opening | [Last Light](https://ph7klw76.github.io/physcis_game/films/last-light-00.mp4) | 74.57 s | Recover the lost station’s route |
| 01 | [The long fall](https://ph7klw76.github.io/physcis_game/films/last-light-01.mp4) | 70.40 s | Approach the beacon under unfamiliar gravity |
| 02 | [At ignition](https://ph7klw76.github.io/physcis_game/films/last-light-02.mp4) | 76.53 s | Test how speed changes engine response |
| 03 | [The invisible tide](https://ph7klw76.github.io/physcis_game/films/last-light-03.mp4) | 72.03 s | Predict drag in an invisible cloud |
| 04 | [The still point](https://ph7klw76.github.io/physcis_game/films/last-light-04.mp4) | 77.00 s | Hold position beside a relay |
| 05 | [A clock out of time](https://ph7klw76.github.io/physcis_game/films/last-light-05.mp4) | 74.73 s | Decode a damaged spring clock |
| 06 | [The sideways wind](https://ph7klw76.github.io/physcis_game/films/last-light-06.mp4) | 74.00 s | Isolate the forces deflecting a scout |
| 07 | [The scattered call](https://ph7klw76.github.io/physcis_game/films/last-light-07.mp4) | 77.37 s | Reconstruct a dispersed signal |
| 08 | [A thread through stone](https://ph7klw76.github.io/physcis_game/films/last-light-08.mp4) | 72.83 s | Get a message through the barrier |
| 09 | [Forty lights](https://ph7klw76.github.io/physcis_game/films/last-light-09.mp4) | 74.90 s | Locate the beacon’s thermal crossover |
| 10 | [Bring them home](https://ph7klw76.github.io/physcis_game/films/last-light-10.mp4) | 80.77 s | Test a unified model for the return orbit |

## What happens after a report

Sealing a research report selects one of two short films for that universe. The flight simulation succeeds with a predictive index of at least 70 and at least two of the three unseen values inside the submitted intervals. The thresholds are game design choices. They have no effect on assessment points, navigation or access to the next lab. The score still penalizes unnecessarily wide intervals. Coverage in three cases cannot establish calibration.

If the approach fails, open **Try a course correction**. Use the debrief to predict a fourth value. A prediction within the displayed tolerance plays the successful ending. The tolerance is `0.10 × (|true response| + world floor)`, rounded to three significant digits. This optional practice result lasts for the current report view. Reloading restores the original result. The ending follows the sound setting and starts paused on initial entry when reduced motion is requested. The written dialogue remains available if playback fails. Cinema view on larger screens expands the ending without restarting it. The report moves the new film into view after a successful course correction, including when the player was scrolled offscreen on a phone.

## Scientific scope

The story is fictional. The flight orders ask for the observables available in each lab. An instantaneous acceleration does not by itself determine a braking distance or a trajectory. The incident scenes and characters are synthetic. Only instrument readings and plots represent numerical experiments. Arrow lengths are scaled for visibility. The two instrument sweeps in each briefing show simulated, noise-free examples on an independent demonstration seed. They do not use the student's seed or the blind cases. Plots show how the response varies with x at two fixed z settings. The student must independently evaluate the evidence in the laboratory.

See [physical assumptions and units](../docs/physics.md). The game’s TypeScript implementation supplies parameters and numerical reference results. The production script evaluates 4,882 instrument frames and 1,220 plotted samples with the independent [Python oracle](../tests/oracle.py) and checks their agreement within 0.000002 times the larger of one and the absolute response. This includes the oscillator’s zero-crossing calculation, a barrier current check and free energy minimization. The oscillator shows release positions and the period for each trial. The wave display compares snapshots at one elapsed time. The barrier schematic shows the real part of the time-dependent wave, including the incident and reflected fields on the left and the transmitted field on the right. The exterior media are identical. The renderer checks conservation of probability current. The spin markers illustrate rounded mean alignment.

## How the films were made

Captain Elias hears his sister Lena for the first time in eight years. Mira Chen directs the rescue and Atlas operates the ship. Listen for three notes in the distress call, three taps through a childhood bedroom wall, a broken call and the answer in the rain. Each briefing has nine timed chapters. The first four change order depending on what the crew knows. The next three cover the experiment. A decision and an order lead back to the playable lab.

All the people, performances and camera shots are synthetic. These are original characters and recordings for this teaching project. The aim was a live-action look. Nobody filmed actors on a set. Generative video can still change small details such as skin, teeth, moving reflections, hands or mechanical fittings. Read the [shot review and limitations](restoration-review.md) before using the films as teaching material.

- **Shot design.** OpenAI image generation supplied the [portrait and scene references](cast/) and [instrument console](../src/console.png). [Camera directions](photography.py), [image dimensions and seeds](reels.json) and the [edit list](edit_list.py) identify all 186 separate shots. Each universe gets its own Atlas view. [Lamp cues](practicals.py) match the filament lamps, optical receiver and last two passenger lights to the sound. The current cut uses [Wan 2.2 TI2V](https://huggingface.co/Wan-AI/Wan2.2-TI2V-5B) through a local ComfyUI installation, with the [quantized network](https://huggingface.co/Kijai/WanVideo_comfy_fp8_scaled), [acceleration adapter](https://huggingface.co/Kijai/WanVideo_comfy), [text encoder and autoencoder](https://huggingface.co/Comfy-Org/Wan-2.2). Scene footage is generated at 960 × 544, with the final watch detail and landscape at 1280 × 736. The dialogue sources are 1088 × 608.
- **Acting.** [Ditto](https://github.com/antgroup/ditto-talkinghead/tree/c3e47eee2e626500017a0556b470d6d4182f85e8) and its [separate weights](https://huggingface.co/digital-avatar/ditto-talkinghead/tree/e4a2f60328ee7c32af585ac4b3cce299e4c8e254) provide 25 fps speech motion. In [perform.py](perform.py), the selected performance is blended around the mouth and cheeks of an already moving person. The eyes, hair, clothing, hands and background stay on the source footage. A [texture pass](texture.py) uses optical flow to bring back some of the fine skin and beard detail from the corresponding moving source. It protects the mouth and fades out wherever the motion estimates disagree. Each speaking shot ends with a cut to the subject of the discussion.
- **Finishing.** [RIFE 4.26](https://huggingface.co/Comfy-Org/Frame-Interpolation) estimates images at fractional frame times. The pass restarts at every cut so two different views cannot dissolve into each other. The [sampling code](exposure.py) excludes rejected exposures before interpolation and retains the original clock on either side. Run `python -m unittest discover -s tests -p test_exposure.py` for the timing regression tests. The [finishing pass](conform.py) combines the source with a limited amount of high-frequency detail from [Real-ESRGAN x2plus](https://github.com/xinntao/Real-ESRGAN). Highlights and saturated colors are rolled off before the final encode. All 31 H.264 films are upscaled to 1920 × 1080. The opening and briefings play at 30 fps and the outcomes at 24 fps.
- **Voices.** Elias and Lena use the stock Ryan and Sohee speakers of [Qwen3-TTS 1.7B CustomVoice](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice). Their [43 selected recordings](voices/) fix the final performance clock. Mira and Atlas use af_heart and am_onyx from [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) v1.0, via [kokoro-onnx model-files-v1.1](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.1). No individual speaker was sampled or cloned for this production.
- **Sound and reading.** [soundtrack.py](soundtrack.py) synthesizes the score, room ambience and effects in stereo. Exterior action is heard through the cabin or the music. [Wav2Vec2](https://huggingface.co/facebook/wav2vec2-base-960h) aligns the words of the written script to the dry recordings. [captions.py](captions.py) chooses breaks near actual speech boundaries and wraps text to at most two lines. The script supplies every word. Captions also identify important nonverbal story cues. Each MP4 has a first-frame JPEG and a companion English WebVTT file, versioned independently in the player.

## Rebuilding the films

The deployed app needs only the files under `public`, the web code and the associated JSON. It has no inference service. To use or test this release without re-rendering, install dependencies with `pnpm install --frozen-lockfile`, then run `node film/audit.mjs`, `pnpm test`, `pnpm build` and `pnpm browser`. Set `LIVE_URL` to the full published base URL including the trailing slash for a deployed player check.

For a full, uninterrupted screening, run `pnpm preview` in one terminal and `pnpm screen` in another. Alternatively set `LIVE_URL` to screen a deployment from the same commit. An optional list of film IDs limits the run, for example `pnpm screen end-01-hold end-01-clear`. The script plays each selected film in real time, exercises the report and practice form for the chosen outcomes and logs completion, seeks, buffering and dropped frames to `test-results/screening.json`. It uses a disposable browser profile. It deliberately submits narrow intervals to reach a hold, then uses the practice answer calculated by the test to reach the second outcome.

To verify a release after deployment, run `node tests/live-release.mjs` at the published commit. It checks the revision and every deployed file against the Pages manifest. It downloads the player URLs for all 31 films, posters and caption tracks, then checks a separate byte range in the middle of each movie. A successful run writes `test-results/release.json`. Run this check separately from Playwright, which clears its output directory before each suite.

### Screening without a network

Run `node film/export.mjs`, `python film/archive.py` and `node tests/portable.mjs` in order. The export uses the same React player and checks the SHA-256 digest of every published film, poster and caption file. The archive command creates `../finish/Last-Light-Restored.zip` by default. It also accepts a destination ZIP path. The final command tests the staged copy in an offline browser. To test another extraction, set `PORTABLE_DIR` to the directory containing `screening.html`.

Extract the ZIP before opening `screening.html`. It includes the entire film catalogue, chapter navigation, transcripts and captions. The link back to the labs requires internet access. For classroom media players, use one of the two accompanying caption formats, WebVTT or SubRip.

### Production workflow

Rendering is optional, computationally intensive and separate from the web build. Run production commands from the repository root. Use Python 3.12, Node 24 and separate environments for speech, editing, camera generation and facial motion. Use the matching interpreter in each step. The scripts use sibling scratch directories `../renders` and `../finish`. Start with clean directories dedicated to this project. Models and third-party code have their own terms and are downloaded separately. No weights, system fonts or inference binaries are bundled. The production machine supplied Arial and Consolas. Use compatible fonts with equivalent glyph coverage when substituting.

1. **Dialogue.** In a speech environment install kokoro-onnx 0.6.1, onnxruntime 1.31.1, phonemizer-fork 3.3.2, espeakng-loader 0.2.4 and numpy 2.5.1. Set `KOKORO_DIR` to the directory with `kokoro-v1.0.onnx` and `voices-v1.0.bin`. Run `python film/speech.py` and `python film/speech.py endings`. The script verifies both model hashes and skips the 43 approved WAVs. Use the checked-in [word timing file](alignment.json) for the release recordings. See [new dialogue](#new-dialogue) when changing a line.
2. **Score and laboratory.** Set `FFMPEG` to FFmpeg 9.0.2 with AAC if outside PATH. In the editing environment use manim 0.19.1, pycairo 1.29.2, av 13.1.0 with libx264, numpy 2.5.5, scipy 1.18.1, OpenCV 4.11 and Pillow 13.0.0. Run `python film/score.py` first. Then run `node --experimental-strip-types film/sweep.mjs` and `python film/instruments.py`. The score establishes the actual frame count that the experiments must fill. For example, `python film/instruments.py 8 --refresh` replaces a cached sweep.
3. **Camera.** In the [motion environment](#motion-environment) run `python film/shoot.py`. To record only some rolls, use names from reels.json, for example `python film/shoot.py cam-152 cast-101`. Completed takes are reused. A file named `../finish/pause` requests a stop at a shot boundary. Move the file aside to resume.
4. **Performances.** In the [cast environment](#cast-environment) run `python film/perform.py 0 1 2 3 4 5 6 7 8 9 10`. Include `refresh` to replace existing takes after changing a recording or its camera footage. `python film/perform.py refresh 4-1` replaces Mira’s first speaking shot in Universe 04. Slot numbers identify the recording independently of scene order.
5. **Finishing.** In the motion environment run `python film/conform.py` to print the selected shots. For one section use a prefix such as `end-01` or `ep02`. In the editing environment run `python film/outcomes.py` and `python film/cinema.py 0 1 2 3 4 5 6 7 8 9 10`. Both write to public/films. Use `python film/cinema.py sample 4` for a short preview outside the public folder. A change to a recording may affect shot lengths, graphics, chapters, lip motion and captions. Re-render all affected steps.
6. **Review and verification.** In the editing environment run `python film/verify.py`, `python film/check_performances.py`, `python film/continuity.py` and `python film/check_shots.py`. The first measures chapters, audio, levels and delivery formats. The second compares 44 delivered mouth regions with the corresponding takes. The third looks for dark gaps, impulses and possible frame holds. The last checks each poster against the first frame, then matches photographs in the edited movie with the chosen prints at intervals of six frames and close to each cut. The outcome exporter also decodes every result and checks audio correlation. The [audio filter](audio_clock.py) measures a whole scene and sets a single gain for the film. That preserves the relative volume of the rain, dialogue and score. The filter trims at the exact delivery sample. After decoding at 24 kHz the sample count has to equal the duration of the picture, with 800 samples per 30 fps frame or 1,000 per 24 fps frame. Inspect questionable frames in motion. Finish with the web commands above. Byte differences are possible across machines. The published SHA-256 records identify this exact release.

### Looking for momentary faults

In the editing environment, run `python film/motion_review.py wan` on uncut camera footage, `python film/motion_review.py acting` on the speaking performances and `python film/motion_review.py prints` on the finished shots. Include a roll or shot prefix to narrow the search and `--available` to review a partial shoot. For example, compare `python film/motion_review.py wan again-170` and `python film/motion_review.py prints end-08-clear-1`.

The script aligns the exposures on each side of every interior frame using optical flow. Look in `../finish/qc/transients` for labeled views of the area in question one frame before, at and one after the candidate. The patch measure looks for highly localized one-frame changes. The area measure looks for broader changes. The flow measure points out sudden reversals. A blink, rain or the deliberate light from a receiver can be prominent in all three. These are review aids, with no automatic removals. An editor can substitute a different take, change an in or out point or specify bad exposures in `conform.py`.

### Motion environment

The camera and restoration environments share the following installation. The [download manifest](restoration-models.json) pins revisions and file digests. The small interpolation module comes from a second, pinned ComfyUI revision. The fetcher checks its normalized SHA-256 before import. Allow about 14 GB just for the motion weights and ample extra space for intermediates.

```sh
git clone https://github.com/Comfy-Org/ComfyUI ../ComfyUI
git -C ../ComfyUI checkout 637221995f7424a561bd825de3e61ea117dfe1e3
python -m pip install torch==2.8.0 torchvision==0.23.0 torchaudio==2.8.0 --index-url https://download.pytorch.org/whl/cu126
python -m pip install -r film/requirements-motion.txt
python film/fetch_restoration.py
```

### New dialogue

Use a separate copy of the motion environment with qwen-tts 0.1.1, accelerate 1.12.0, librosa 0.11, soundfile 0.14 and the sox Python package 1.5.0. Run `python film/fetch_restoration.py --voices`, `python film/dialogue.py` and `python film/prepare_dialogue.py`. To change the direction or seed, update [voice-edits.json](voice-edits.json) and the corresponding file key. Audition the results under `../finish/approved` before copying the selected takes into film/voices. The editor trims pauses, adjusts tempo without pitch shifts and records two specific edit decisions for the broken call and the return home. An alternate reading needs its own cut points.

For different voice recordings use `python film/fetch_restoration.py --align` in the motion environment, followed by `python film/align.py`. This step runs on CPU. An individual recording can be realigned with `python film/align.py 01-0` once a complete alignment exists. Check pronunciations by ear. Review the caption breaks against the updated speech and keep text, cue, speaker and sample measurements together.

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

The downloader checks ten pinned inputs against [models.json](models.json). It reuses matching files under ../actor. The manual portrait framing skips face detection and identity models from the full distribution. The conversion promotes the original warp graph to ONNX opset 20 for volumetric grid sampling. Mixed precision on the warp and decoder graphs keeps memory usage down. The renderer requires the CUDA execution provider and uses OpenCV for feathering. To review mouth motion on the 44 speaking shots, run `python film/review_speech.py --source` for the takes, or omit `--source` to inspect the delivery files. This CPU diagnostic uses the same face mesh on a framed crop and compares the opening of the lips with the energy envelope of the corresponding dry sound and of the other 43 lines. A consonant need not look like a vowel of the same loudness. Treat the lag scan as a prompt for review by eye and ear. Video encoders, fonts, hardware and model runtimes may affect output bytes. Use the published checksums to identify the released cut.

### Illustrated comparison

To reproduce the local side-by-side review, get the MP4 files from [8a88a5e](https://github.com/ph7klw76/physcis_game/tree/8a88a5e/public/films) in a separate folder. From the repository root run `python film/comparison.py path/to/older/films ../finish/review.html` using the editing environment. It verifies the original and new MP4 digests, then selects two frames per film from both editions. The frames represent the same story beats at different times. Each link in the comparison opens the matching film in the online screening room.

Only final distribution MP4, WebVTT and JPEG assets go in public/films. The player, editable source and validation records are in this repository. Intermediates, binary tools and transient dependency environments stay outside the publication folder.
