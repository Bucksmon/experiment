# Research plan

## Objective

Investigate whether a computational problem inspired by quantum many-body systems can provide a useful cryptographic hardness assumption. The first milestone is not encryption: it is a reproducible understanding of state preparation, measurement, identifiability and inversion.

## Working hypothesis

A publicly specified family of efficiently preparable quantum states may encode a hidden classical label such that recovering the label from a bounded number of measurement copies is difficult for a defined adversary.

This hypothesis is deliberately broad and is not yet a cryptographic assumption. We must specify whether the intended hardness is information-theoretic (bounded-copy information access) or computational (efficient quantum adversaries), because these are different claims.

## Non-goals for the first milestone

- No claim that a grain of sand or a macroscopic object is computationally hard to simulate.
- No claim that QMA-completeness implies cryptographic one-wayness.
- No public-key encryption or trapdoor construction.
- No claim of post-quantum security.
- No use of physical noise as a substitute for a formal security definition.

## Questions to answer

1. Is the hidden label identifiable from the output state or measurement distribution?
2. How many copies/shots are needed for reliable recovery?
3. Do collisions exist between distinct labels?
4. Can maximum-likelihood, gradient-based, Bayesian or algebraic methods beat exhaustive search?
5. Does access to quantum measurements or coherent queries change the attack model?
6. Is there any efficient legitimate recovery mechanism unavailable to an attacker?
7. Can the candidate be related to a known primitive such as a quantum one-way state generator, EFI pair, pseudorandom quantum state generator or quantum trapdoor function?

## Experimental protocol

- Fix and publish the circuit family and parameter generation.
- Use independent seeds for independent trials.
- Sweep qubit count, shots and measurement noise separately.
- Record success probability, candidate count, runtime and memory.
- Test collisions and near-collisions before making hardness claims.
- Compare exhaustive search with alternative attacks.
- Preserve failed experiments and negative results.

## Acceptance gates

### Gate A — Scientific correctness
State probabilities normalize; measurement counts sum to shots; deterministic seeds reproduce results; tests cover invalid inputs and boundary cases.

### Gate B — Problem definition
Specify input distribution, public instance, hidden witness, output distribution, success condition and adversary access.

### Gate C — Hardness evidence
Demonstrate scaling across independently sampled instances and compare multiple attack families. Empirical scaling is evidence, not a proof.

### Gate D — Cryptographic usefulness
Show correctness and a legitimate recovery advantage (for public-key encryption, a trapdoor or an appropriate alternative). Define security in a standard game and obtain expert cryptanalysis before any security claim.

## Current status

The first implementation is a small classical state-vector simulator with a public parameterized circuit and exhaustive hidden-label recovery. It has no trapdoor and is intentionally expected to be invertible at small sizes.
