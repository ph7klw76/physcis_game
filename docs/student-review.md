# Walking through all ten universes

## Method

I played the published version at commit 6682541 through Chrome with Playwright. Each investigation used the Standard difficulty, seed UNDERGRAD, calibration, two four-point sweeps at different secondary settings, a repeat, a fresh test and three blind cases. The viewport alternated between 1340 and 390 pixels. I used the student controls and read the displayed observations, forecasts and reports. I also inspected the implementation for numerical and scoring issues. I knew the models as the developer. This exercise was a usability walkthrough, not a blinded study with students.

The most concerning result came from Opposing Forces. The two fitted curves missed the frozen observation by 88.39 and 100.12 instrument standard deviations. The game awarded 15/15 for falsification and the predictions scored 0/100. Identifying that both rivals failed deserved credit. The large gap between already implausible rivals did not. The revised design discounts a split by how well the weaker model accounted for prior observations.

## Findings and changes

| Investigation | Problem during play | New experiment or feedback |
| --- | --- | --- |
| Altered Gravity | The largest accelerations flattened the tail of the graph. An easy power fit could replace thinking about ratios. | Double distance at fixed mass, inspect the measured ratio and log slope, then compare slices or log responses. |
| Nonlinear Inertia | The question asked about impulse, but the instrument only measured initial acceleration. Both straight-line candidates failed. | Compare apparent masses at rest and in motion. Fit a transformed response with student-chosen terms. |
| Hidden Drag | A high predictive score was possible without demonstrating how the second control mattered. | Test a density doubling at fixed speed and inspect its measured ratio. |
| Opposing Forces | A huge prediction split earned full credit even when both models were poor. | Bracket the restoring zero with signed measurements, estimate its position and account for preliminary fit quality. |
| Nonlinear Oscillations | A stationary spring did not convey how the measured period related to the swing. | Compare releases at the same mass and step through a nonlinear cycle on a measured time scale. |
| Invisible Fields | A good regression left the electric and magnetic contributions uninterpreted. Division by a zero charge could break a fit silently. | Reverse velocity at fixed charge, compare the half-sum and half-difference, and diagnose invalid domains. |
| Dispersive Waves | The static pattern showed wavelength but no timing or phase speed. | Compare phase speeds across wavenumbers and step through the measured wave cycle. |
| Quantum Passage | The smallest transmissions were nearly invisible. The original schematic suggested an arbitrary phase relationship across the barrier. | Inspect attenuation on a log scale and view amplitude envelopes. Check bounds on physical predictions. |
| Collective Order | A model gave a negative blind prediction (−0.17419) on a positive branch. An unmeasured array looked like a measured balanced state. | Require a valid point forecast, mark unmeasured sites neutrally and compare measured slopes at weak bias. |
| Unification | Two poor fits coincided at the first candidate setting (radius 3). At radius 5.5 both failed. Opposite velocities were hard to compare in a pooled plot. | Inspect the forecast gap before spending, isolate one slice and pair reversals at two radii. Compare even and odd components. |

## Cross-cutting problems

- In seven of my ten original runs, both rivals failed the instrument-only two-sigma screen. The old report defaulted to grading A in that situation even if I selected a different forecast. The game now separates the verdict and the revised fit.
- Noise metadata encoded the precise ideal response magnitude. The new instrument uses a shared nominal noise range. A frozen test includes estimated parameter uncertainty, with the assumptions stated in the report.
- A single measurement could be held out while the same setting remained in training. Held-out model error and the AI baseline now remove the entire setting. The final three cases are concealed until model and measurement choices are frozen.
- I had to scroll past the entire model form to see the plot on a phone. Evidence and control shortcuts, typed settings, row recall, separate residual tables and mobile forecast comparisons reduce navigation and horizontal scrolling.
- Submission used to be a single irreversible click. A preview permits corrections before sealing. The optional post-submission explanation and next-universe link make failure useful.

## Repeating the revised walkthrough

Run the production preview as described in the README. In another shell, run `node tests/walkthrough.mjs`. Set LIVE_URL to the published URL, including its trailing slash, to test Pages. Results and screenshots are written to test-results/walkthrough. Use the instructor guide for the grading rules. The walkthrough deliberately tries additional basis terms after failed tests. Different instruments, model choices and scoring rules make before-and-after grades unsuitable as evidence of learning gains.

The activity is still a locally saved simulation. The AI is a finite menu of regression baselines. Neither automated tests nor simulated student behavior validate a claim about human intelligence. Before consequential grading, conduct a pilot with undergraduates, including students using assistive technology, and compare independent raters on the written work.
