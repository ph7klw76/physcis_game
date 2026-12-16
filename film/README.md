# Last Light • The Unknown Universe

A distress call from Meridian sends the rescue ship Dawn through ten linked universes. The captain has a personal reason to believe the crew survived. You are the flight scientist. Your decisions guide the ship through discovery, contact and the return flight.

[Play the campaign](https://ph7klw76.github.io/physcis_game/) by selecting **Opening film**. Use **Watch briefing** in the atlas, lab toolbar or mission brief. The selector opens any film. Open the transcript to jump to a chapter. Each atlas card starts its matching film. It opens the lab on completion or when skipped. A text panel gives two starting settings. Manual playback retains the replay controls. See the [undergraduate perspective and revision notes](review.md). Playing, skipping and closing the films have no effect on budgets or scores.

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

The story is fictional. The flight orders ask for the observables available in each lab. An instantaneous acceleration does not by itself determine a braking distance or a trajectory. The exterior sequences are fictional CGI. Only instrument readings and plots represent numerical experiments. Arrow lengths are scaled for visibility. The two instrument sweeps in each briefing show simulated, noise-free examples on an independent demonstration seed. They do not use the student's seed or the blind cases. Plots show how the response varies with x at two fixed z settings. The student must independently evaluate the evidence in the laboratory.

See [physical assumptions and units](../docs/physics.md). The game’s TypeScript implementation supplies parameters and numerical reference results. The production script evaluates all 2,400 instrument states with the independent [Python oracle](../tests/oracle.py) and checks their agreement within 0.000002 times the larger of one and the absolute response. This includes the oscillator’s zero-crossing calculation, a barrier current check and free energy minimization. The oscillator shows release positions and the period for each trial. The wave display compares snapshots at one elapsed time. The barrier schematic compares incoming and transmitted amplitudes in identical exterior media. It omits the reflected wave and absolute phase. The spin markers illustrate rounded mean alignment.

## Production and provenance

Original English dialogue, score, ship graphics and motion for this game. The flight unit uses original procedural planetary surfaces, meshes, shadow maps and GLSL materials. The science panels retain vector instrument views for legibility. No third-party game footage, characters, logos, music or voices were copied. The presentation layer is editable Python with Cairo and PyAV, with Manim for science animation and FFmpeg for the final audio mix, mux and verification. There is no Remotion or hosted media service dependency.

The production environment did not have Chatterbox installed. Three local Kokoro samples were auditioned for clarity and cadence. The captain uses am_michael and control uses af_heart. The alternate was af_bella. These are synthetic stock voices from [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) v1.0, Apache 2.0 model weights, via [kokoro-onnx model-files-v1.1](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.1). The exact model and voice bundle hashes are enforced in speech.py. No model weights, reference recordings or system fonts are distributed. Arial and Consolas are rendered using the production machine’s installed fonts. Use fonts available on your machine with equivalent glyph coverage. Manim Community 0.19.1 is MIT licensed. Separate tool licenses apply to the local production dependencies.

## Rebuild from the repository root

Use Node 24, Python 3.12 and FFmpeg 9.0.2 with AAC. Use a separate speech environment with kokoro-onnx 0.6.1, onnxruntime 1.31.1, phonemizer-fork 3.3.2, espeakng-loader 0.2.4 and numpy 2.5.1. Point KOKORO_DIR to the local directory containing kokoro-v1.0.onnx and voices-v1.0.bin. The renderer environment uses manim 0.19.1, pycairo 1.29.2, av 13.1.0 with libx264, numpy 2.5.5, scipy 1.18.1, Pillow 13.0.0, ModernGL 5.12.0 and glcontext 3.0.0. The flight unit needs a standalone OpenGL 3.3 context. Set FFMPEG to the executable if it is outside PATH.

1. Edit story.json, then run `python film/speech.py sample` and `python film/speech.py` in the speech environment. The sibling directory ../renders holds the WAV masters, speech cache and scratch files. Use a dedicated working directory. For a different engine or pronunciation mapping start with a new speech cache.
2. In the renderer environment run `node --experimental-strip-types film/sweep.mjs` and `python film/instruments.py`. To replace a cached instrument pass, run for example `python film/instruments.py 8 --refresh`.
3. Run `python film/score.py`. Each actual recording is positioned at a measured frame on a 30 fps timeline. The score, caption boundaries, chapter metadata, transcript and compositions use that clock. Cue breaks inside utterances use a search for quiet intervals. A new recording changes the timeline. Re-render each affected video before building the site.
4. Inspect a short preview using `python film/cinema.py sample 4`. Run `python film/cinema.py 0 1 2 3 4 5 6 7 8 9 10` for the full release. Wait for all masters to finish before running the build. Use the mux flag to reuse the picture intermediates if changing only audio levels.
5. Run `python film/verify.py` to decode every frame, check audio alignment at six points per film, validate captions, chapters and color, and measure loudness and peaks. It writes checks.json. Then run `node film/audit.mjs`, `pnpm build` and `pnpm browser`. Set LIVE_URL to the full published base URL including the trailing slash for a deployed player check. The CI workflow checks the media and plays each film on two viewport sizes without rendering the masters again.

Only final distribution MP4, WebVTT and JPEG assets go in public/films. The player, editable source and validation records are in this repository. Source material, intermediates, binary tools and transient dependency environments stay outside the publication folder.
