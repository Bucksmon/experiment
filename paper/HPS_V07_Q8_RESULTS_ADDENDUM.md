# Addendum: Generic-q HPS Measurement Pilot (q=8)

**CI run:** [#124](https://github.com/Bucksmon/experiment/actions/runs/47555754572)  
**Run head:** `43fb24bd48f1be310f85498d8d7b95403ff3c5c1`  
**Artifact:** `hps-q8-100-instance-measurement-study`  
**Artifact SHA-256:** `2a9bd5e3d66bffdf747861f7468f752eb7e064538f3fbb1770aab40dd1a9d93a`

## Design

The q=8 follow-up used (n=3), (m=2), (q=8), 100 independently generated instances, 1,000 training copies and 1,000 held-out copies per strategy and instance. It enumerated all 1,079 canonical hypotheses in every trial. All 500 strategy-by-instance searches were complete.

## Results

| Strategy | Projective-state recovery | Wilson 95% CI | Exact canonical-parameter recovery | Wilson 95% CI | Mean held-out NLL |
|---|---:|---:|---:|---:|---:|
| X-only | 57/100 (57%) | [47.2%, 66.3%] | 30/100 (30%) | [21.9%, 39.6%] | 0.5268 |
| Y-only | 38/100 (38%) | [29.1%, 47.8%] | 20/100 (20%) | [13.3%, 28.9%] | 1.7814 |
| Z-only | 16/100 (16%) | [10.1%, 24.4%] | 12/100 (12%) | [7.0%, 19.8%] | 2.0794 |
| XY-balanced | 82/100 (82%) | [73.3%, 88.3%] | 39/100 (39%) | [30.0%, 48.8%] | 1.1541 |
| Random local Pauli | 100/100 (100%) | [96.3%, 100%] | 43/100 (43%) | [33.7%, 52.8%] | 1.4848 |

The Wilson intervals quantify finite-sample variation across generated instances, not security bounds. Mean distinct training settings were 1, 1, 1, 2, and 27 for X-only, Y-only, Z-only, XY-balanced, and random local Pauli, respectively. Mean measured classical runtimes were approximately 2.16 ms, 2.19 ms, 2.04 ms, 3.07 ms, and 25.71 ms per instance/strategy in the CI environment.

## Likelihood ambiguity

The maximum-likelihood learner had multiple maximizing candidates in every one of the 500 trials. Tie-count ranges and medians were:

| Strategy | Minimum ties | Median ties | Maximum ties |
|---|---:|---:|---:|
| X-only | 16 | 28 | 48 |
| Y-only | 4 | 583 | 583 |
| Z-only | 1,079 | 1,079 | 1,079 |
| XY-balanced | 4 | 26 | 32 |
| Random local Pauli | 4 | 14 | 29 |

This means exact parameter recovery is not equivalent to finding a unique maximum-likelihood solution. In particular, Z-only is completely uninformative in this model: all 1,079 candidates tie. The original study's selected-candidate success rate is therefore an enumeration-order statistic, not evidence that Z-only observations identify the state.

The initial q=8 artifact did not yet calculate the minimum and maximum target-state fidelity across *all* tied candidates. A subsequent implementation change adds those tie-fidelity diagnostics and tests; its validation is tracked separately. Until that run completes, the 100% random-local-Pauli projective recovery rate describes the selected maximum only, not a proof that every maximum-likelihood candidate is the same state.

## Interpretation

At q=8, unlike q=4, the phase family is no longer reduced to a product of Pauli-Z strings. The observed measurement strategies show different selected-candidate recovery frequencies in this small finite simulation. Random local Pauli performed best on projective-state recovery (100/100), followed by XY-balanced (82/100), X-only (57/100), Y-only (38/100), and Z-only (16/100).

This is a promising finite-size experimental observation, not a cryptographic attack. The learner still uses exhaustive classical enumeration over only 1,079 hypotheses and state-vector simulation to generate and verify the instances. The q=8 results do not establish asymptotic scaling, efficiency, hardware feasibility, or HPS insecurity. Larger (n,m,q), more copy budgets, and independent replication are required.

## Reproducibility

- Exact command: `node scripts/run-hps-measurement-study.js 3 2 8 1000 2000 20261206 100`
- Runtime: Node.js 22 on GitHub-hosted Ubuntu.
- Total independent instances: 100.
- Total strategy-by-instance cells: 500.
- Canonical candidate count per cell: 1,079.
- Complete searches: 500/500.
- Raw artifact retained in GitHub Actions for 90 days.
