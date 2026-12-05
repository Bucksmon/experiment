# Addendum: Generic-q HPS Measurement Pilot (q=8)

**Final validation:** [GitHub Actions run #129](https://github.com/Bucksmon/experiment/actions/runs/47556042461)  
**Run head:** `2bb04388cc754a87a4c3d6a28ad2369943426bcc`  
**Artifact:** `hps-q8-100-instance-measurement-study`  
**Artifact SHA-256:** `ef64081233327d0357cbe1b217b29de5b4e2286e50e3ecfa363e1dfbc02f98ac`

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

The Wilson intervals quantify finite-sample variation across generated instances, not security bounds. Mean distinct training settings were 1, 1, 1, 2, and 27 for X-only, Y-only, Z-only, XY-balanced, and random local Pauli, respectively. Mean measured classical runtimes were approximately 2.17 ms, 3.17 ms, 5.04 ms, 2.91 ms, and 22.98 ms per instance/strategy in the final validation run's CI environment. These small timing differences are machine- and run-dependent.

## Likelihood ambiguity and state identifiability

The maximum-likelihood learner had multiple maximizing candidates in every one of the 500 trials. Tie-count ranges and medians were:

| Strategy | Minimum ties | Median ties | Maximum ties |
|---|---:|---:|---:|
| X-only | 16 | 28 | 48 |
| Y-only | 4 | 583 | 583 |
| Z-only | 1,079 | 1,079 | 1,079 |
| XY-balanced | 4 | 26 | 32 |
| Random local Pauli | 4 | 14 | 29 |

The follow-up implementation evaluates every maximum-likelihood candidate's projective-state fidelity against the target. This distinguishes parameter ambiguity from state ambiguity:

| Strategy | Trials where **every** ML-tied candidate matches the target state |
|---|---:|
| X-only | 42/100 |
| Y-only | 3/100 |
| Z-only | 0/100 |
| XY-balanced | 73/100 |
| Random local Pauli | 100/100 |

For random local Pauli, every trial had 4–29 maximum-likelihood candidates (median 14), but all tied candidates were projectively equivalent to the target state in all 100 trials. The learner therefore identified the state up to global phase in this finite experiment despite failing to identify a unique canonical parameter tuple in 57 of 100 trials. The mean number of distinct projective candidate classes among the ties was 17.06.

By contrast, Z-only produced a tie across all 1,079 hypotheses in every trial, with tied candidates spanning states of zero through unit target fidelity. Its 16% selected-candidate projective recovery is not evidence of state identification; it is an arbitrary representative of a completely uninformative likelihood surface. X-only and Y-only also exhibit substantial state-level ambiguity. XY-balanced resolves that ambiguity in all tied candidates in 73 of 100 instances, but not all.

This tie-set analysis is more informative than the selected-candidate recovery rate alone and should be treated as a primary result of the follow-up implementation.

## Interpretation

At q=8, the phase family is no longer reduced to a product of Pauli-Z strings as it is at q=4. In the implemented finite model, randomized local-Pauli measurements gave complete projective-state identification across all 100 generated instances, even though the maximum-likelihood parameterization was not unique. Balanced global X/Y achieved all-tied-candidate state identification in 73/100 instances. X-only did so in 42/100; Y-only in 3/100; Z-only in none.

This is a finite-size empirical observation, not a cryptographic attack. The learner still uses exhaustive classical enumeration over only 1,079 hypotheses and state-vector simulation to generate and verify the instances. The q=8 results do not establish asymptotic scaling, efficient attack complexity, hardware feasibility, or HPS insecurity. Larger (n,m,q), more copy budgets, and independent replication are required.

## Reproducibility

- Exact command: `node scripts/run-hps-measurement-study.js 3 2 8 1000 2000 20261206 100`
- Runtime: Node.js 22 on GitHub-hosted Ubuntu.
- Total independent instances: 100.
- Total strategy-by-instance cells: 500.
- Canonical candidate count per cell: 1,079.
- Complete searches: 500/500.
- Final CI: run #129, successful.
- Raw artifact retained in GitHub Actions for 90 days.
