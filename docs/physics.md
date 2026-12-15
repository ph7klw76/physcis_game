# Physics reference for instructors

This file discloses the simulation laws. Students do not need it to play. These are synthetic, deliberately modified universes. Only the measured scalar is a quantitative observable. The 3D views illustrate the controls, with compressed arrows or representative populations. They are neither complete dynamical trajectories nor additional noiseless observations. Universe art has no role in calculation.

## Conventions

The two controls are x and z in that order. Values below are numerical magnitudes in the stated reference units, with SI unit scales absorbed in the constants. For example a variable power of distance acts on r/(1 m), and the resulting gravity is in m/s². The coefficients are specific to each world. Three independent pseudorandom numbers a, b and c between zero and one come from the seed and world index. These parameters stay fixed throughout an investigation. Every x interval extends by up to 16% of its span for the blind extrapolation case. No solver crosses a singularity on the extended domain.

| World | Controls and training range | Response and interpretation |
| --- | --- | --- |
| 01 | r = 1–10 m, M = 1–5 kg | Initial inward test acceleration (6+6a) M / r^(1.25+1.55b) m/s². Point source, negligible probe mass. |
| 02 | v = 0–8 m/s, F = 1–8 N | Longitudinal acceleration F / [(1+a)(1+(.04+.08b)v²)] m/s². Momentum p=(1+a)(v+(.04+.08b)v³/3) is monotone. |
| 03 | v = .2–8 m/s, ρ = .5–2 kg/m³ | Drag magnitude (.18+.4a)ρ v^(1.2+1.4b) N, directed opposite velocity. Instantaneous mechanical power is nonpositive. |
| 04 | r = 1–5 m, gain g = .6–1.6 | Outward force (12+6a)g/r⁴ − (3+2b)/r² N. The potential has a minimum at the force zero. |
| 05 | A = .1–4 m, m = .5–3 kg | Conservative oscillator released at rest with potential kq²/2 + βq⁴/4, k=2+3a and β=.6+2b. The measured period is in seconds. |
| 06 | v = −6 to 6 m/s, q = −3 to 3 C | Initial vertical force q[(1+2a)−(.5+b)v] N. The electric field points up and the magnetic field points out of the plane. Only the electric term can do work. |
| 07 | k = .3–5 rad/m, tension S = 1–6 N | Angular frequency √(S k² + D k⁴) rad/s. Linear transverse motion on an infinite guide with line density 1 kg/m and positive flexural rigidity D=.15+.65a in N m². |
| 08 | width L = .1–2 ℓ, energy E = .5–2.5 ε | Transmission probability for a plane wave incident from the left on a rectangular potential V=3+1.5a in ε with zero exterior potential and no incoming wave from the right. ℏ²/(2m)=1 in reduced units. T=1/[1+V² sinh²(L√(V−E))/(4E(V−E))]. All cases are sub-barrier. |
| 09 | thermal energy θ = .5–4 ε, bias h = .01–.4 ε | Equilibrium spin per site of the infinite fully connected Ising model with coupling J=1.3+1.2a. Solve m=tanh((Jm+h)/θ) on the unique positive branch. Nonzero positive bias rounds the transition. |
| 10 | r = 1–7 m, v = −5 to 5 m/s | Initial inward component of Cartesian acceleration [(7+6a)/r^(1.45+.95b) + (.45+c)v] / [1+(.04+.09b)v²] m/s². Central attraction, uniform transverse magnetic coupling and isotropic momentum (1+κv²) times velocity. Only the transverse inertial coefficient enters at launch. This is not the second derivative of radius. |

## Numerics and validation

For world 05, substituting q=A sin u in the quarter-period energy integral gives 4√m times the integral from 0 to π/2 of 1/√[k+βA²(1+sin²u)/2]. Composite Simpson integration uses 64 equal subintervals including both endpoints. For world 09, bisection on [0,1] uses 54 steps, where rounding dominates. Other responses are closed forms. The Python checks use finite differences of potentials, momentum and dissipation, an initial-value integration, a vector force component, a discretized spatial eigenvalue, backward wave matching with independent reflected flux, and free energy minimization. See tests/oracle.py. The shared constants are inputs to these checks. Thirty configurations per world must agree within 10⁻⁶ times (1+absolute reference magnitude). The suite also checks refinement, zero-amplitude timing, symmetry, signs, probability ranges, streams and off-grid targets.

### Instruments and motion

Synthetic Gaussian noise comes from a deterministic stream indexed by seed, universe and run. A nominal standard deviation is shared by a range of responses. For s = |true signal| + floor, the range scale is 2^(floor(log₂ s) + 0.5). Multiply by .012, .026 or .045 according to difficulty and divide by three for precision mode. An uncorrected fixed gain drawn within ±6% scales the entire noisy signal. The displayed σ is nominal in calibrated units. Noise may carry a measurement outside physical bounds. A blind point forecast must respect the known physical domain. Existing investigations keep their original streams, which used s directly and applied the gain to the ideal signal alone.

The oscillator and wave controls advance by one sixteenth of the measured cycle. A fourth-order Runge–Kutta integration of the oscillator equation at 192 subdivisions per requested phase models the normalized release shape. Elapsed time is scaled by the noisy measured period. The traveling wave uses measured angular frequency to convert phase to time. No extra noiseless timing signal is available. Barrier graphics illustrate amplitude envelopes without asserting phase. The spin array is a rounded rendering of one collective observation, not 60 independent observations.

### Models and uncertainty

Linear least squares uses reorthogonalized QR with rank rejection. Ordinary families fit unweighted in their chosen coordinate. Fit terms takes one to five user-defined basis functions, for example `y ~ 1, x, x*z`. It uses inverse-variance weighting. The responses `log(y)`, `1/y` and `y^2` use first-order propagated errors and the square transform takes the positive branch. Results can be biased for large relative noise and near singularities.

For design QR and a new basis vector b, the linear influence weights on transformed observations are Q R^(−T) b. The prediction variance combines the squared influences times the variances, then applies the inverse transformation by the delta method. Whitened fits use unit noise in their weighted coordinates. Fixed custom expressions have no automatically fitted parameters. Grouped validation removes an entire (x,z) setting at a time, computes mean absolute prediction error for the held group and averages groups equally. It is unavailable if any refit fails. Grouping reduces leakage from replicates but does not account for tuning on these same data.

Use the graph controls to filter z, inspect decimal-log responses or show (observed − predicted)/σ. Log view counts observations whose lower error bar is nonpositive and omits them. Graph controls do not change the fitting sample. Reported formulas round coefficients. Stored values drive computation.

## Further reading## Further reading

- [MIT, The Ising Model — mean-field theory](https://web.mit.edu/ceder/publications/Ising%20Model.pdf)
- [Clark University, Mean-field Ising simulation](https://stp.clarku.edu/simulations/ising/meanfield/index.html)
- [OpenStax University Physics Volume 3, Quantum Tunneling of Particles through Potential Barriers](https://openstax.org/books/university-physics-volume-3/pages/7-6-the-quantum-tunneling-of-particles-through-potential-barriers)
- [OpenStax University Physics Volume 2, Magnetic Force on a Moving Charge](https://openstax.org/books/university-physics-volume-2/pages/11-3-motion-of-a-charged-particle-in-a-magnetic-field)

The seeded variations and scoring system are original game design choices. No empirical validity for the educational rubric is assumed.
