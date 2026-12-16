# Last Light • The Unknown Universe

A distress call from Meridian sends the rescue ship Dawn through ten linked universes. The captain has a personal reason to believe the crew survived. You are the flight scientist. Your decisions guide the ship through discovery, contact and the return flight.

[Play the campaign](https://ph7klw76.github.io/physcis_game/) by selecting **Opening film**. Use **Watch briefing** in the atlas, lab toolbar or mission brief. The selector opens any film. Skip to **Story**, **Experiment** or **Orders** and adjust the playback speed. Opening the transcript pauses playback. Choose a time to resume there. Captions appear beneath the picture in the page so the instrument readouts remain visible. Each atlas card starts its matching film. It opens the lab on completion or when skipped. A text panel gives two starting settings. Manual playback retains the replay controls. See the [undergraduate perspective and revision notes](review.md). Playing, skipping and closing the films have no effect on budgets or scores.

| Episode | Film | Running time | Flight problem |
| --- | --- | ---: | --- |
| Opening | [Last Light](https://ph7klw76.github.io/physcis_game/films/last-light-00.mp4) | 48.2 s | Recover the lost station’s route |
| 01 | [The long fall](https://ph7klw76.github.io/physcis_game/films/last-light-01.mp4) | 45.8 s | Approach the beacon under unfamiliar gravity |
| 02 | [At ignition](https://ph7klw76.github.io/physcis_game/films/last-light-02.mp4) | 51.3 s | Test how speed changes engine response |
| 03 | [The invisible tide](https://ph7klw76.github.io/physcis_game/films/last-light-03.mp4) | 45.1 s | Predict drag in an invisible cloud |
| 04 | [The still point](https://ph7klw76.github.io/physcis_game/films/last-light-04.mp4) | 48.4 s | Hold position beside a relay |
| 05 | [A clock out of time](https://ph7klw76.github.io/physcis_game/films/last-light-05.mp4) | 47.9 s | Decode a damaged spring clock |
| 06 | [The sideways wind](https://ph7klw76.github.io/physcis_game/films/last-light-06.mp4) | 46.7 s | Isolate the forces deflecting a scout |
| 07 | [The scattered call](https://ph7klw76.github.io/physcis_game/films/last-light-07.mp4) | 48.7 s | Reconstruct a dispersed signal |
| 08 | [A thread through stone](https://ph7klw76.github.io/physcis_game/films/last-light-08.mp4) | 47.2 s | Get a message through the barrier |
| 09 | [Forty lights](https://ph7klw76.github.io/physcis_game/films/last-light-09.mp4) | 47.0 s | Locate the beacon’s thermal crossover |
| 10 | [Bring them home](https://ph7klw76.github.io/physcis_game/films/last-light-10.mp4) | 52.8 s | Test a unified model for the return orbit |

## Scientific scope

The story is fictional. The flight orders ask for the observables available in each lab. An instantaneous acceleration does not by itself determine a braking distance or a trajectory. The incident photographs and the characters are synthetic. Only instrument readings and plots represent numerical experiments. Arrow lengths are scaled for visibility. The two instrument sweeps in each briefing show simulated, noise-free examples on an independent demonstration seed. They do not use the student's seed or the blind cases. Plots show how the response varies with x at two fixed z settings. The student must independently evaluate the evidence in the laboratory.

See [physical assumptions and units](../docs/physics.md). The game’s TypeScript implementation supplies parameters and numerical reference results. The production script evaluates all 2,400 instrument states with the independent [Python oracle](../tests/oracle.py) and checks their agreement within 0.000002 times the larger of one and the absolute response. This includes the oscillator’s zero-crossing calculation, a barrier current check and free energy minimization. The oscillator shows release positions and the period for each trial. The wave display compares snapshots at one elapsed time. The barrier schematic compares incoming and transmitted amplitudes in identical exterior media. It omits the reflected wave and absolute phase. The spin markers illustrate rounded mean alignment.

## Production and provenance

The crew edition features two fictional people, the captain of Dawn and flight director Dr. Mira Chen. The portraits, console and twelve recovered images were generated for this project with OpenAI image generation. The source plates are in [cast](cast/) and [src/console.png](../src/console.png). Run `python film/web_assets.py` after changing a plate to refresh the compressed WebP copies used for the lab surround and atlas thumbnails. The archive inserts are stills. The cast speak on camera in three scenes per film. The first two introduce the situation, and the director returns to give the experimental order. The midsection uses animated schematic instruments so the measurement axes remain legible.

[Ditto](https://github.com/antgroup/ditto-talkinghead/tree/c3e47eee2e626500017a0556b470d6d4182f85e8) synthesizes head pose, expression and speech motion from the original recordings and portraits. We render volumetric features offline at 25 fps and sample the nearest frame on a 30 fps timeline. Small artifacts in eyelids, teeth or lip timing are possible. The characters are fictional, with synthetic performances. The game uses no footage, voices, dialogue or characters from another game. The [production models](https://huggingface.co/digital-avatar/ditto-talkinghead/tree/e4a2f60328ee7c32af585ac4b3cce299e4c8e254) and upstream software are separate dependencies with their own terms. Only the finished films, posters, subtitles and site assets need to be served. No inference or account is needed in the browser.

Python, Cairo, PyAV and FFmpeg composite the original score, voice tracks, graphics and motion. Manim renders the science animation. The earlier procedural flight renderer and shaders are retained for the previous edition and are unused in this cut.

The production environment did not have Chatterbox installed. Three local Kokoro samples were auditioned for clarity and cadence. The captain uses am_michael and control uses af_heart. The alternate was af_bella. These are synthetic stock voices from [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) v1.0, Apache 2.0 model weights, via [kokoro-onnx model-files-v1.1](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.1). The exact model and voice bundle hashes are enforced in speech.py. No model weights, reference recordings or system fonts are distributed. Arial and Consolas are rendered using the production machine’s installed fonts. Use fonts available on your machine with equivalent glyph coverage. Manim Community 0.19.1 is MIT licensed. Separate tool licenses apply to the local production dependencies.

## Rebuild from the repository root

Use Node 24, Python 3.12 and FFmpeg 9.0.2 with AAC. Use a separate speech environment with kokoro-onnx 0.6.1, onnxruntime 1.31.1, phonemizer-fork 3.3.2, espeakng-loader 0.2.4 and numpy 2.5.1. Point KOKORO_DIR to the local directory containing kokoro-v1.0.onnx and voices-v1.0.bin. The renderer environment uses manim 0.19.1, pycairo 1.29.2, av 13.1.0 with libx264, numpy 2.5.5, scipy 1.18.1, Pillow 13.0.0. Set FFMPEG to the executable if it is outside PATH.

1. Edit story.json, then run `python film/speech.py sample` and `python film/speech.py` in the speech environment. The sibling directory ../renders holds the WAV masters, speech cache and scratch files. Use a dedicated working directory. For a different engine or pronunciation mapping start with a new speech cache.
2. In the renderer environment run `node --experimental-strip-types film/sweep.mjs` and `python film/instruments.py`. To replace a cached instrument pass, run for example `python film/instruments.py 8 --refresh`.
3. Run `python film/score.py`. Each actual recording is positioned at a measured frame on a 30 fps timeline. The score, caption boundaries, chapter metadata, transcript and compositions use that clock. Cue breaks inside utterances use a search for quiet intervals. A new recording changes the timeline. Re-render each affected video before building the site.
4. For the on-camera performances, use the separate [cast environment](#cast-environment) below. Run `python film/perform.py 0 1 2 3 4 5 6 7 8 9 10`. Completed takes are reused by default. Include `refresh` to regenerate them when any recordings, timing or portraits change. For an individual take, use e.g. `python film/perform.py refresh 4-1` for the second scene in episode 04.
5. In the renderer environment, inspect a short preview using `python film/cinema.py sample 4`. Run `python film/cinema.py 0 1 2 3 4 5 6 7 8 9 10` for the full release. Wait for all masters to finish before running the build. Use the mux flag to reuse the picture intermediates if changing only audio levels.
6. Run `python film/verify.py` to decode every frame, check audio alignment at six points per film, validate captions, chapters and color, and measure loudness and peaks. It writes checks.json. Run `python film/check_performances.py` to compare motion in each delivered speaking shot to its source take and write performances.json. This detects mismatched clips or still frames. It does not evaluate speech realism. Then run `node film/audit.mjs`, `pnpm build` and `pnpm browser`. Set LIVE_URL to the full published base URL including the trailing slash for a deployed player check. The CI workflow checks the media and plays each film on two viewport sizes without rendering the masters again.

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
