# The Unknown Universe | Undergraduate pilot simulation

**Use the platform for formative investigation.** The strongest learning moment was finding that both proposed laws could fail a fresh test. The greatest assessment risk was mistaking a precise local fit for evidence of generality. A student could collect three nearly identical settings, fit a quadratic and earn nearly all the fit points while failing blind transfer.

This review combines scripted browser play, screenshot inspection and a reproducible scoring simulation. No students, disabled participants or human raters were recruited. The results describe software behavior under specified conditions. They cannot establish learning gains, real-world accessibility, construct validity, reliability in a student population or fairness across student groups.

## Playing all ten universes

The initial public build was [9211c52](https://github.com/ph7klw76/physcis_game/commit/9211c526f38bb2dc684cdd88b615572c6e5df7d5). The comparison uses Standard, seed UNDERGRAD, across alternating phone and desktop widths. Each investigation calibrated, took eight readings in a two-by-four design plus one replicate, froze competing forecasts on a tenth reading, chose a verdict and revised the model, then submitted three blind predictions and intervals against the AI. The script uses prior knowledge to choose candidate transformations. Its predictions are reproducible probes of the game, with no claim of independent student discovery.

The two score columns are totals out of 100. Transfer is the predictive index out of 100 for the same three forecasts in both runs. Each mission was completed. The last column identifies a difficulty a student can encounter and a response in the revised experience.

| Universe | Before | Revised | Transfer | Student issue and intervention |
| --- | ---: | ---: | ---: | --- |
| 01 Altered Gravity | 82 | 82 | 93 | A single doubling looked decisive. The ratio and log slope now include propagated random errors. Compare another scale. |
| 02 Nonlinear Inertia | 80 | 80 | 94 | Two plausible-looking fits failed. Effective masses now carry uncertainty and a prompt suggests testing speed dependence after rejection. |
| 03 Hidden Drag | 84 | 83 | 98 | A density ratio of 2.029 could invite an exact claim. Its SE of 0.065 makes the ambiguity visible. |
| 04 Opposing Forces | 72 | 71 | 99 | A precise interpolated zero can hide curvature. The task describes measured signs, flags weak signs and asks for a narrower bracket. |
| 05 Nonlinear Oscillations | 73 | 72 | 76 | A good period curve hid a weaker extrapolation. Students can now compare equal-mass settings and review the large-amplitude observations. |
| 06 Invisible Fields | 85 | 84 | 95 | A slice can look exactly linear and say little about charge. Matched spans and reversal errors expose the gap. |
| 07 Dispersive Waves | 77 | 77 | 97 | The phase-speed comparison needed error estimates. Residuals are also readable as numerical text. |
| 08 Quantum Passage | 56 | 56 | 65 | Both forecasts failed and near-zero readings destabilize log slopes. The task flags this risk and suggests testing a second interval. |
| 09 Collective Order | 61 | 61 | 80 | Selecting the steepest noisy drop overstates evidence for a transition. Replicates are pooled and selection bias is flagged. |
| 10 Unification | 58 | 58 | 50 | Signed reversal separated two effects but missed a third dependency. The prompt asks which components vary with radius or speed. |

Six investigations rejected both initial models. In those cases an optional world-specific revision prompt is available after choosing Neither. A model can survive one comparison and still fail in a new regime. The 50/100 transfer result in Unification is a useful counterexample to equating task completion with explanation. The three end cases remain a small sample.

## Synthetic undergraduate pilot

For each rubric we ran 192 scripted profiles across ten worlds on two forms, giving 3,840 Standard investigations and 11,520 interval decisions. The four strategies each use 48 matched seed slots, with different seeds for forms A and B. The two rubric runs reused the same actions. Group membership, model libraries, the probability of following the two-sigma rule, calibration, spending and interval widths were programmed. The model predictions use readings and candidate models. The simulator gets truth only through the assessment engine. It models neither reading comprehension nor time, fatigue, dropout or learning from feedback.

- **Clustered** measures adjacent steps at one z, compares linear and quadratic fits and assigns narrow intervals.
- **Single sweep** spreads x across four settings but leaves z fixed.
- **Controlled** uses two z values, calibration and usually a repeat, then selects built-in models by held-out error.
- **Transformed** uses the controlled design with informed, world-specific candidate terms. This gives it an intentional advantage.

The stress flag combines fit ≥12/15 and transfer <25/100. Thresholds were chosen for this audit after inspecting the mechanism. They are descriptive and were not preregistered.

| Strategy | Mean total before → revised | Mean fit before → revised | Transfer | Stress flag before → revised | Actual interval coverage |
| --- | ---: | ---: | ---: | ---: | ---: |
| Clustered | 43.27 → 32.65 | 14.34 → 6.03 | 21.84 | 56.46% → 0% | 6.28% |
| Single sweep | 38.03 → 35.26 | 7.65 → 5.34 | 29.88 | 10.73% → 0% | 14.65% |
| Controlled | 55.91 → 55.55 | 6.98 → 6.96 | 56.81 | 0% → 0% | 51.84% |
| Transformed | 77.01 → 76.59 | 11.71 → 11.69 | 86.01 | 0% → 0% | 84.41% |

The revision removed 645 flags in 3,840 runs. The range ceiling mechanically prevents a single fixed-z sweep from reaching 12 fit points. Blind performance, spending, diagnostic outcomes and coverage stayed unchanged in all matched cases. The software now discourages a specific strategy. Testing whether students respond by designing better investigations requires a separate study. Design and fit both reward range, so the revised score gives breadth additional weight. Local studies and precision near a crossing may deserve manual credit.

Overall interval coverage was 39.30% against a nominal 80%. This reflects scripted width choices. New interval previews show endpoints before submission. Progress separates in-range and extrapolation hits after submission. Opposing Forces, Quantum Passage and Unification rejected both candidates in 48.96%, 52.86% and 50.52% of simulated tests. This depends on the candidate families. It is a reason to observe revision behavior in a pilot.

## Psychometric stress test

Each world contributes one score to a ten-item form. Alpha uses form A's item and total variances. Pearson r compares paired ten-world totals on two seeds. The scripts retain the same strategy across forms. Each form has 192 profiles, including 48 per strategy. Treating 3,840 investigations as independent respondents would inflate the apparent sample.

| Group | Alpha before → revised | Form correlation before → revised |
| --- | ---: | ---: |
| All strategies | 0.931 → 0.953 | 0.987 → 0.991 |
| Clustered | −0.202 → −0.230 | 0.046 → 0.107 |
| Single sweep | 0.131 → 0.131 | −0.094 → −0.122 |
| Controlled | −0.099 → −0.061 | 0.163 → 0.153 |
| Transformed | 0.220 → 0.212 | −0.057 → −0.021 |

Pooling separates deliberately different policies. Within groups the scripts vary little, and the correlations are weak or negative. An increase in pooled alpha cannot establish a single construct or improved measurement. See [a discussion of alpha's limitations](https://link.springer.com/article/10.1007/s11165-016-9602-2). Corrected world-to-remaining-total correlations range from 0.770 to 0.923 in the revised pooled sample. Per-strategy values, including negative ones, are in the reproducible JSON. Overall revised mean was 50.01, SD 22.95. The proportions at ≤10 and ≥90 were 0.026% and 0.130%.

Mean absolute paired difference was 1.94 points for ten-world averages and 5.76 for individual worlds. Among 1,920 paired world scores, 6.51% straddled 55 and 9.11% straddled 80, previously 8.70% for both. This is threshold instability, not an estimate of error rates in real students. Adaptive now considers up to three reports and requires repeated strong transfer for Expert. The [instructor guide](teaching.md) gives the rules.

A separate matched sensitivity run used 16 transformed profiles × ten worlds × three levels on form C, giving another 480 simulations per edition. Revised mean transfer was 86.80 Guided, 85.61 Standard and 83.97 Expert. Mean total scores were 76.62, 76.96 and 75.66. Difficulty levels are not equated. Use a fixed level for comparisons.

## Simulated accessibility walkthrough

A keyboard-only route in Chrome completed Quantum Passage from the first slider through the confirmation dialog and sealed report. It used Tab, arrows, Home, End, typing and Enter. A 320 CSS pixel viewport, added letter and word spacing, increased line and paragraph spacing, reduced motion and forced colors stressed the interface. A separate Unification view at 768 pixels doubled HTML text sizes. This simulated text enlargement differs from browser zoom. The [W3C reflow guidance](https://www.w3.org/WAI/WCAG22/Understanding/reflow) informed the narrow-width check.

| Observation | Intervention and retest |
| --- | --- |
| Focus fell to the document body at model selection, after testing, before and after reveal, and on sealing. | All five transitions now focus named content. Browser tests check them in every universe. |
| The six prediction inputs exposed only two distinct names. | Labels now include case and quantity. The accessibility tree exposed six unique names with grouped settings. Invalid estimates have field-specific explanations. |
| Reading IDs, utilities and disclosures had small targets. Long decimals wrapped or clipped with spacing. | Enlarged targets and a stacked table kept numbers intact. The seven probed layouts had no page overflow or sampled buttons or summaries smaller than 24 CSS pixels in either dimension. |
| A screenshot exposed hard-to-read text despite passing layout checks. Different z slices relied on color. | System colors replace competing gradients. Graph markers use shape and the graph has a text view with standardized residuals. |

The keyboard route still took ten Tabs from initial main focus to the first slider. Time-to-task and cognitive load were not measured. Chrome's accessibility tree cannot verify spoken output, Braille, voice control, switch access or touch. Automated axe scans sample selected states. No WCAG conformance claim follows.

## Reproduction and next study

Run `pnpm test`, `pnpm build`, `pnpm browser`, then `pnpm pilot`. Playwright clears its result directory before a suite. The pilot outputs cohort-2.json, cohort-3.json and matching synthetic summaries in test-results. The original edition 2 summary matched the rerun using the compatibility path. Python independently recalculates reliability, item-to-rest correlations, coverage and paired comparisons from the generated rows. It shares the generated observations and does not independently validate the behavioral assumptions.

With `pnpm preview` running, execute `pnpm access` and `node tests/walkthrough.mjs`. Set LIVE_URL to the published URL with trailing slash to repeat on Pages. These checks use isolated browser profiles. Use a fresh seed to receive edition 3. Earlier saved labs retain their scoring.

For a human pilot, recruit volunteers across prior mathematics preparation, including learners who use assistive technologies. Obtain appropriate consent and local review before collecting data. Counterbalance fresh seed forms and task order, hold difficulty fixed, and record completion, help requests, keyboard or spoken-label failures and revision decisions. Have two independent raters score anonymized explanations with the instructor rubric. Examine rater agreement, uncertainty by student and seed, dimensionality and subgroup performance with adequate samples. Test transfer on an independent investigation. Set decision criteria and analysis plans before examining outcomes. Keep automated scores formative pending that work.
