# HPS product-Pauli measurement comparison

## Research question

At a fixed number of independently prepared HPS copies, how does the measurement design affect classical maximum-likelihood recovery of a hidden architecture?

This is an empirical comparison of restricted measurement channels. It is not a new HPS security theorem, and it does not implement a collective quantum measurement.

## Attacker model

The attacker knows n, m, q and the ensemble, receives independent copies of one unknown HPS, and returns classical outcomes. The architecture and phase labels are hidden. The attacker has no state-vector or amplitude access. For each candidate, a classical simulator computes the likelihood of the observed measurement records. This is an idealized classical evaluation harness, not quantum hardware.

## Measurement designs

- **X-only:** measure every qubit in X on every copy. This reproduces the original baseline.
- **Y-only:** measure every qubit in Y on every copy.
- **Z-only:** measure every qubit in Z. This is a negative control because every HPS has a uniform computational-basis distribution.
- **XY-balanced:** alternate full X and full Y product-basis measurements, allocating copies as evenly as possible.
- **Random local Pauli:** independently choose X, Y or Z for each qubit on each copy. Each copy is measured in one product basis; no entangled or collective measurement is performed.

The Y basis is simulated by applying the adjoint basis transform (HS^dagger) before computational-basis sampling. For a mixed product basis, the transform is applied independently to each qubit.

## Search and evaluation

For every strategy, the experiment uses the same underlying generated HPS instance and the same nominal training and held-out copy budgets. The learner exhaustively ranks canonical candidate Hamiltonians by training log likelihood, subject to an explicit candidate cap. The held-out data are not used for candidate selection.

Report:
- training and held-out log likelihood (and held-out average negative log likelihood);
- number of distinct basis settings observed;
- candidate count and whether the full canonical search space was exhausted;
- projective verifier fidelity, computed only after candidate selection by the simulator;
- exact quantum-copy budget.

Parameter-label recovery, projective state recovery, and predictive performance on a restricted measurement design are distinct outcomes. In particular, a candidate can predict Z-basis data perfectly while having poor state fidelity.

## Reproduction

```bash
npm test
npm run hps:measurements -- 3 2 4 5000 1000 20261205 20
```

Arguments: n, m, q, training copies per strategy, candidate limit, seed, number of trials. Each strategy receives an additional equally sized held-out batch, so the total per strategy per trial is twice the training-copy argument. The runner varies generated instances and measurement seeds across trials, then reports mean metrics and Wilson 95% intervals for projective recovery.

## Interpretation limits

1. This is exponential-time classical maximum likelihood on small instances. It is not an efficient attack.
2. The state-vector simulator generates synthetic samples and evaluates verifier fidelity; the learner receives only sampled basis labels and outcomes.
3. The random-local-Pauli strategy is a product measurement design. It is not a classical-shadow estimator implementation and does not realize the paper's pretty-good measurement.
4. Equal copy budgets do not imply equal classical compute. Random-local-Pauli may produce many unique settings, increasing candidate scoring cost. Record wall-clock time and candidate evaluations before drawing resource-efficiency conclusions.
5. X/Y/Z product measurement comparisons do not establish optimality. Adaptive, entangled, collective, and architecture-informed measurements remain outside scope.
6. Z-only's uninformative likelihood is a structural control, not a cryptanalytic result.

## Next analysis

Run multiple independent seeds per parameter point, aggregate recovery and held-out prediction rates with confidence intervals, and report both quantum copies and classical runtime. Include random-local-Pauli setting-count growth and candidate-scoring cost. The current runner records per-trial elapsed time, mean runtime, held-out negative log likelihood, and recovery intervals. Only after these results exist should the manuscript discuss a possible novel empirical finding.
