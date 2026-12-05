# Inversion and identifiability audit

## Purpose

This phase tests the current toy construction against simple classical attacks and checks whether distinct hidden labels produce the same computational-basis measurement distribution.

This is a falsification-oriented experiment. Finding a successful attack is evidence that this specific construction is unsuitable as a hardness candidate. Failure of these attacks is not evidence of cryptographic security.

## Model

For security parameter n, a hidden label x in {0,1}^n selects rotation angles in a public state-preparation circuit. The circuit is simulated classically as a state vector. The output exposed to the attack is a finite sample of computational-basis measurements, represented by a count vector.

The analysis does not expose amplitudes or arbitrary quantum measurements to the attacker. This is a restricted classical observation model and must not be confused with an adversary receiving quantum copies and performing collective measurements.

## Attacks

### Exhaustive maximum likelihood

Enumerates every label and scores the probability of observed counts under its ideal measurement distribution. Complexity is 2^n candidate evaluations, each requiring state preparation and likelihood scoring.

### Multi-start one-bit coordinate descent

Starts from random labels and repeatedly tests all one-bit flips, accepting the best strict likelihood improvement. It is a simple heuristic baseline, not a state-of-the-art attack. It may become trapped in local optima.

## Identifiability

The family analyzer enumerates all labels for small n, hashes rounded measurement distributions to detect near-identical distributions, and calculates the minimum pairwise L1 distance.

A zero or near-zero distance indicates ambiguity under this measurement basis. A positive minimum distance only establishes separation for the enumerated finite family and selected public parameters.

## Reproducibility

The audit CLI accepts qubit count, trial count and shot count. It fixes the master seed and records per-trial success and candidate evaluations. Independent studies should repeat the complete audit with different master seeds and publish all configurations.

## Interpretation rules

- If coordinate descent recovers labels reliably with far fewer evaluations than exhaustive search, this toy family has a practical classical inversion shortcut under the tested observation model.
- If collision pairs are found, label recovery is not uniquely defined without changing the success condition or encoding.
- If no collisions are found, that is not a hardness result.
- No quantum attack has been implemented in this phase.
- The model is not a public-key encryption scheme and has no trapdoor.

## Research decision gate

Do not increase the qubit count or add more entangling layers merely to make brute force slower. First establish whether the current family is identifiable and whether its inverse has exploitable structure. If it does, retire or redesign the family and compare with published one-way state generator and random-circuit assumptions.
