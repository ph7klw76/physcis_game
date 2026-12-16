# The Unknown Universe

[Open the game](https://ph7klw76.github.io/physcis_game/) · [Screening room with both endings](https://ph7klw76.github.io/physcis_game/screening.html) · [Last Light campaign films](film/README.md) · [Student guide](docs/student-guide.md) · [Quick puzzles, AI opponents and ranks](docs/replay.md) · [First-visit simulation](docs/first-visit.md) · [Student walkthrough and changes](docs/student-review.md) · [Simulated pilot and accessibility review](docs/simulated-pilot.md) · [Instructor guide](docs/teaching.md) · [Model specifications and references — spoilers](docs/physics.md)

An undergraduate investigation game for one learner per browser profile. Choose any of ten worlds. Adjust two inputs, measure a synthetic response with a limited budget, propose a mathematical model and a rival, commit a discriminating experiment, then revise the explanation and submit three blind predictions. The in-browser AI competes on the same evidence.

## Last Light · Restored edition

Select **Opening film** for the distress call, or open any universe for its own briefing. The lab opens automatically when the film ends. You can skip, change speed, read the transcript or return to the flight orders. Use the two suggested settings in the lab for a first comparison. Inspect the readings with the graph cursor or its previous and next controls.

Each sealed report plays one of two outcomes. A forecast index of 70 or more and coverage of at least two of the three blind values clear the route. After a hold, use **Try a course correction** for an optional practice prediction. The outcome and the retry leave the grade and access to all ten labs unchanged.

The [episode guide](film/README.md) lists all eleven films, the twenty possible endings and the independent checks on the scientific displays. The [picture and sound review](film/restoration-review.md) explains how the live-action look was created, which scenes changed and where synthetic performances or upscaled imagery can still show limitations.

## Local development

Use Node 24, pnpm 11.25.0, Python 3.12 on PATH as python and stable Google Chrome. The game tests use only the Python standard library. Rebuilding the optional movie masters requires the additional production dependencies in the episode guide. Run these from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the printed URL with the path /physcis_game/. For production testing run the following in order.

```sh
pnpm test
pnpm pilot
pnpm build
pnpm browser
pnpm preview
```

The Playwright suite launches its own production preview at 127.0.0.1:4279. Set LIVE_URL to the absolute Pages URL including the trailing slash to exercise the same tests in temporary browser contexts against a published build. The suite uses no learner account. Run the science, synthetic pilot and browser tests before recording a release with tests/manifest.mjs.

The synthetic pilot compares two scoring editions, writes audit data under test-results and cross-checks the statistics with Python 3.10+. Run it after the browser suite if you want to retain these local files. With the preview running on port 4173, run `pnpm access` and `node tests/walkthrough.mjs` in another terminal. Run `pnpm visits` to play the two matched first-visit routes and the additional exploration across all ten worlds. These commands also accept LIVE_URL. The [pilot report](docs/simulated-pilot.md) distinguishes automated checks from human validation.

## Design

- src/puzzles.ts and src/Puzzle.tsx implement ten optional three-try investigations. src/discovery.ts tracks career milestones and discovery feedback.
- src/physics.ts defines calibrated domains, units, deterministic law constants, measurement streams and off-grid validation cases.
- src/inquiry.ts and src/Research.tsx connect each mission to actual readings, show fit diagnostics and explain the law after submission.
- src/analysis.ts implements regression, a restricted mathematical expression parser, blind evaluation, evidence scoring and the cross-validated opponent. New investigations use grouped validation and range-based noise.
- src/Stage.tsx renders schematic apparatus with Three.js and an SVG fallback. src/Plot.tsx draws fitted slices, samples and error bars. All observations and residuals have tabular equivalents.
- src/Lab.tsx manages test commitments, revisions, data and report downloads. src/main.tsx and src/home.tsx provide the atlas, tutorial, settings, assignment links and local research records.
- tests/oracle.py independently calculates reference responses. tests/science.test.ts checks agreement, convergence, physical limits, seeding, budgets and scoring. tests/game.spec.ts plays every lab, tests mobile layouts, keyboard actions, persistence, SVG fallback, downloads and selected axe WCAG A/AA rules. Automated scans are limited to representative states. Screen reader and student evaluations remain separate.
- Artwork was generated for this project with OpenAI image generation. The atlas is a single texture sheet. Scientific schematics are constructed from controls and readings in code. See [third-party notices](public/NOTICE.txt) for the locally bundled fonts, libraries and icons.

## Deployment

The repository Pages source is GitHub Actions. Pull requests run verification. A push to main verifies, builds an artifact with SHA-256 hashes and a revision identifier, deploys to Pages, then checks the public release.json. To revert a release, revert the relevant commit on main and run the same pipeline. Vite's base must match the repository name.

All laws and records are client-side. Nothing is submitted to a grade server. Local records may be lost if a profile is cleared, shared or out of storage. Use one tab at a time and export reports. This is a formative teaching tool. It does not provide exam security, validated intelligence measurement or automated evaluation of written originality.
