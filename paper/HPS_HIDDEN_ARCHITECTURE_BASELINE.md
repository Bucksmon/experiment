# Hidden-architecture exhaustive HPS baseline

## Purpose

This experiment implements a bounded, exponential-time maximum-likelihood baseline for the HPS search problem when the architecture is hidden. It is intended only for small instances and serves as a transparent reference point for measurement-only attack experiments.

## Attacker model

- The attacker knows n, m, q and the HPS ensemble definition.
- The attacker receives independent copies of one unknown HPS.
- The attacker measures every copy in the X basis and receives classical outcome counts.
- The attacker does not receive the architecture, angles, amplitudes, or state vector.
- The implementation splits copies into independent training and held-out evaluation batches.
- The attacker enumerates canonicalized Hamiltonians with at most m distinct, nonzero Z-string terms and ranks them by training log likelihood.
- State-vector probabilities are used internally by the classical simulator to generate the measurement outcomes and evaluate the verifier. They are not supplied to the simulated learner.

## Search space

There are N=2^n-1 non-identity Z strings. A canonical hypothesis with s distinct nonzero terms chooses s masks and one of q-1 nonzero angle labels for each. The enumerated hypothesis count is

[
H(n,m,q)=sum_{s=0}^{min(m,N)} {Nchoose s}(q-1)^s.
]

The bound m is sufficient to include the canonical form of every generated instance with m original terms: zero rows disappear, duplicate masks combine modulo q, and cancellations can remove terms. A candidate limit can truncate the enumeration. The output reports the exact total hypothesis count as a decimal string and marks whether enumeration completed.

## Reproduction

```bash
npm test
npm run hps:hidden-attack -- 2 1 4 20000 5000 100000 20261205
```

Arguments: n, m, q, training copies, held-out copies, maximum candidates, seed.

The output reports training likelihood, held-out average negative log likelihood, candidate count, whether search completed, recovered parameter labels, projective verifier fidelity, and projective state-match status.

## Interpretation

- This is exhaustive maximum likelihood, not an efficient attack. Its search space grows combinatorially and exponentially.
- X-basis measurements are not informationally complete for arbitrary quantum states. Distinct parameterizations or even distinct states can induce identical X-basis outcome distributions. Held-out likelihood therefore measures prediction under the same measurement, not full-state identification.
- The verifier fidelity is computed by the simulator after the candidate is selected. It is an evaluation metric, not information available to the learner.
- Parameter-label equality is distinct from physical-state equality up to global phase. Report projective verifier success separately.
- A high verifier score on tiny n does not imply a scalable cryptanalytic break or contradict the HPS assumption.
- The published HPS work already discusses exponential-time learning algorithms, including pretty-good measurements and classical-shadow-based learning. This code is a simple transparent classical likelihood baseline, not a reproduction of those algorithms.

## Relevant literature update

Carrasco, Eisert, Ghosh, Hangleiter, Li and Sweke, *Instantiating Microcrypt: Obstacles and opportunities via tailored state certification protocols*, arXiv:2609.15842 (submitted 14 September 2026), argues that if HPS assumptions hold then one-way functions exist, using one-way puzzles and tailored measure-first/ask-later certification. This materially updates the earlier motivation that HPS might separate quantum cryptographic assumptions from classical one-way functions. It does not itself give an efficient hidden-architecture attack, and it does not make small-instance exhaustive search a novelty claim.

## Research status

This is a baseline implementation, not a new complexity result. A potential paper contribution must compare measurement choices, sample budgets, finite-size behavior, and candidate-search costs under a precise threat model, and must be distinguished from the known exponential-time algorithms in the HPS paper.
