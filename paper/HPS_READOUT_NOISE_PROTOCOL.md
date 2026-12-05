# HPS readout-noise study protocol

## Purpose

Measure how the implemented public-architecture angle-recovery baseline behaves under finite-copy sampling and classical measurement-readout errors. This is a practical robustness experiment, not a new HPS construction and not a test of hidden-architecture security.

## Model

The learner first applies the public full-row-rank coordinate reduction to obtain independent phase states. It then measures X and Y on separate batches of copies. A reported readout flip probability p means each recorded Pauli eigenvalue is independently sign-flipped with probability p. Thus the observed expectation is multiplied by (1-2p).

For phase angle theta, the ideal expectations are:

- X: cos(2 theta)
- Y: -sin(2 theta)

With basis-specific flip rates pX and pY, the observed expectations become:

- X: (1-2 pX) cos(2 theta)
- Y: -(1-2 pY) sin(2 theta)

The study includes a balanced-noise sweep (pX=pY) and a basis-imbalanced sweep (pY=min(0.5,2pX)). The estimator is intentionally not given a noise calibration parameter. Therefore this evaluates the uncorrected estimator, not an optimally calibrated receiver.

## Reproduction

```bash
npm test
npm run hps:noise -- 8 4 16 5000 30
```

Arguments are n, m, q, copies per measurement basis, and independent Monte Carlo repeats. Each run uses a deterministic seed schedule. The output is JSON and reports mean verifier fidelity, exact projective recovery frequency, and mean angle error modulo pi.

## Interpretation constraints

- The simulated readout errors are classical sign flips applied to ideal measurement outcomes. This is not a device noise model and does not include state-preparation errors, gate errors, correlated noise, drift, or calibration uncertainty.
- The study is restricted to the public-architecture, full-row-rank, m<=n regime, which the HPS paper already identifies as efficiently learnable.
- Results are Monte Carlo estimates for the stated finite parameter grid. Report uncertainty intervals and repeat across additional dimensions/seeds before making statistical claims.
- Symmetric X/Y attenuation is expected to reduce signal-to-noise ratio while preserving the ideal quadrature direction. Unequal attenuation can rotate the estimated quadrature and introduce systematic angle bias. These are mathematical expectations to test, not reported findings until actual runs are archived.
- The experiment does not establish a cryptographic break, a new hardness theorem, or security of hidden-architecture HPS.

## Candidate contribution status

This is a reproducible robustness baseline. It is not yet sufficient novelty for a standalone cryptography paper. A defensible contribution would require a broader, statistically supported characterization, a justified noise/measurement threat model, comparisons against calibrated estimators, and a careful literature review demonstrating that the exact evaluation is not already covered.
