# Can a first-time student finish an investigation?

Two scripted approaches reached **14 of 20 reports** on the [previous public build](https://github.com/ph7klw76/physcis_game/commit/63f9a409fa090b9b20fe86dfe73f74f9185a55f3) and **20 of 20** in the matched retest. The six recoveries needed seven individual estimates. The same settings, readings, two models, test forecasts, verdicts and initial predictions were used in each matched pair. The 14 previously completed reports retained their scores and interval coverage.

This is a simulated walkthrough with deterministic decisions. The counts describe routes through the interface. They cannot establish what percentage of students would get stuck, understand the instructions, or learn the science.

## Where the instructions fell short

1. **Finishing the examples looked like finishing the experiment.** All 20 routes completed their optional research task, but 19 lacked an error estimate for the initial quadratic model when an entire setting was left out. The lab now explains how three points can give a deceptively exact fit. It suggests a fourth distinct x and repeating the same x values at another z, leaving a fresh pair for the test.
2. **A different prediction could still be indistinguishable in practice.** The lab now compares the forecast gap to typical sensor noise at the selected precision. It flags impossible forecasts. When both models miss by more than two combined standard deviations, the revision prompt points to the residuals and the editable models. This verdict occurred in 10 of 20 baseline sessions.
3. **After revealing cases, both fits could give impossible values.** Manual entry was possible, but in six sessions neither model supplied a usable number for at least one case. The scripts stopped without an instructed way to construct an alternative. The new practice check caught a problem before locking in all six sessions, plus one other. It checks physical bounds at six settings independent of the hidden cases. A warning is a reason to investigate, never a guarantee that a blind forecast will fail.
4. **The recovery step now works one case at a time.** Students can use the other fit for a single case. If neither works, the interface shows two nearby settings, pooled repeats and uncertainty. Students judge whether the readings are comparable, choose limits and explain any extrapolation. A calculator converts their limits to a midpoint and half-width. The original test, blind lock, domain checks and scoring remain in force.
5. **The fit’s standard error was easy to overinterpret.** On the seven completed starter routes, zero of 21 initial intervals contained the hidden value. The fit SE leaves out error from the model shape. The new interval check compares the student's half-width to the mean absolute error on settings omitted from the fit (held-out MAE). This diagnostic includes noise. Neither measure guarantees the target 80% coverage.

## Results by universe

Each row represents two matched routes and one separate exploration. All three routes sealed a report in each revised lab. The last two columns show the **exploratory route only**. The predictive index scores point predictions on a 0–100 scale. Coverage counts the true results inside the three submitted intervals.

| Universe | Before → after | Observation on the first attempts | Index | Covered |
|---|---:|---|---:|---:|
| 01 Altered Gravity | 2 → 2 | The starter’s preferred fit gave a negative acceleration magnitude. The rival supplied a usable value. | 98 | 3/3 |
| 02 Nonlinear Inertia | 0 → 2 | Both fits gave inadmissible values for case 3 on both routes. | 59 | 3/3 |
| 03 Hidden Drag | 2 → 2 | The starter rejected both models. A revised fit could still fail a range check. | 95 | 3/3 |
| 04 Opposing Forces | 2 → 2 | Neither fit survived either initial test. An allowed forecast could be very inaccurate. | 0 | 3/3 |
| 05 Nonlinear Oscillations | 2 → 2 | The starter test left both fits plausible. The comparison test rejected both. | 75 | 3/3 |
| 06 Invisible Fields | 2 → 2 | A small change in the first control left both explanations plausible. | 97 | 3/3 |
| 07 Dispersive Waves | 2 → 2 | The starter forecast gap was only 0.0011 in response units. The test could not distinguish the fits. | 78 | 3/3 |
| 08 Quantum Passage | 0 → 2 | Both fits were outside the probability range in two starter cases and one comparison case. | 29 | 2/3 |
| 09 Collective Order | 0 → 2 | Favoring a model after the test still left both predictions outside the allowed range for case 3. | 49 | 2/3 |
| 10 Unification | 2 → 2 | Both routes finished with very weak point predictions despite meeting the mission requirements. | 23 | 2/3 |

## How the simulation worked

[Playwright script](../tests/first-visit.mjs) · [Student instructions](student-guide.md)

Each Chrome session starts at the atlas in a fresh browser context using the default ORION-42 seed and adaptive settings. It opens the mission brief, field guide, example settings and decision help. Decisions use displayed readings, controls and instructions. There are no imports from the simulation, saved runs, answer keys, requests for hidden data or per-universe solutions. Hypotheses, plans and explanations are generated from fixed templates with observed numbers. They do not measure original reasoning.

- **Starter** uses a 390 px viewport, runs the examples, keeps Linear and Quadratic and takes the first adjacent unused x with different forecasts.
- **Comparison** uses a 1280 px viewport, calibrates, repeats the last example and changes z alone. It ranks the available built-in fits by held-out MAE, then looks for the largest displayed split among neighboring x positions and the two endpoints.
- Both apply the displayed 2σ rule, select the fit with the smaller test miss even when both fail, then try the rival for unusable predictions. The matched routes deliberately preserve those choices. They use 1.28 times the displayed fit SE and double the half-width for case 3. When the new midpoint prompt appears, the script uses half the two readings’ spread plus the larger listed uncertainty, again doubled for case 3. These are illustrative choices, not recommended statistical rules.
- **Exploratory** follows the optional prompts for more settings, takes 9–11 readings before the test and compares revised models with the practice checks. It prefers the lowest available held-out MAE among fits passing those checks. On a narrow-width warning it uses the larger of MAE and 1.28 times SE before the extrapolation adjustment.

The exploratory route sealed 10 reports and covered 27 of 30 cases. The matched starter and comparison routes covered 2 and 11 of 30 respectively after recovery. The exploration changes several decisions together. Wider intervals can cover even very poor point predictions, as in Opposing Forces. No causal effect or calibrated coverage can be inferred from these dependent cases on one seed. A human study should check whether students can explain a rejected fit, justify the range and transfer their reasoning to another seed without prompting.

## Reproduce the walkthrough

After installation, run `pnpm build` and `pnpm preview` on port 4173. In a second terminal run `pnpm visits`. For a published build set `LIVE_URL` to the full Pages URL including the trailing slash. Results and recovery screenshots go under `test-results/first-visit` and `test-results/follow-visit`. To audit the earlier release, serve that revision separately and run the current `node tests/first-visit.mjs --audit` against it. Audit mode records incomplete sessions and still fails on automation errors.
