# HPS v0.7 CI Experiment Matrix

This file records the first non-degenerate-q follow-up experiment added after auditing the existing CI artifacts.

## Matrix

| Cell | n | m | q | Independent instances | Training copies / instance / strategy | Held-out copies / instance / strategy | Candidate cap |
|---|---:|---:|---:|---:|---:|---:|---:|
| Special-case control | 3 | 2 | 4 | 20 | 5,000 | 5,000 | 1,000 |
| Generic-q measurement study | 3 | 2 | 8 | 100 | 1,000 | 1,000 | 2,000 |

The q=4 cell is explicitly a special-case control, not the main generic-HPS result. For n=3, m=2, q=8, the canonical candidate count is

\[
1 + \binom{7}{1}7 + \binom{7}{2}7^2 = 1079.
\]

The configured cap of 2,000 therefore permits complete enumeration for this cell. The run must still verify `allSearchesComplete` and `searchComplete` in the raw JSON; a configured cap alone is not proof of completion.

## Measurement strategies

The script compares five protocols: all-X, all-Y, all-Z, alternating all-X/all-Y, and independently randomized local Pauli settings. The alternating X/Y strategy is two global settings, not a full independent per-qubit X/Y design. The random-local-Pauli strategy samples among X/Y/Z on each qubit per shot.

Each strategy receives the same training and held-out copy counts. Distinct basis-setting counts and classical runtime are reported separately because those costs are not necessarily matched.

## Primary outcomes

- Projective-state recovery under the simulator's fidelity verifier.
- Exact canonical-parameter recovery.
- Held-out average negative log-likelihood.
- Candidate-search completeness and number of candidates tested.
- Number of distinct measurement settings and classical runtime.

The first two recovery endpoints are not interchangeable. A projectively equivalent state can have a different parameter tuple under the current canonical representation.

## Interpretation limits

This is a finite-size classical simulation with an exhaustive classical maximum-likelihood learner. It is not a quantum-hardware experiment, a collective-measurement attack, an efficient attack at scale, or a security proof. The q=8 cell is a first generic-q pilot; it does not by itself establish scaling or novelty. Any missing, truncated, or failed cell must be reported rather than silently excluded.

## Reproducibility

The CI artifact must preserve the full JSON output, including per-instance seeds and outcomes. The run commit, workflow run ID, Node version, exact command line, artifact digest, and any incomplete cells must accompany any paper table derived from it.
