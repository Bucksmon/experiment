# Research plan

## Objective

Investigate whether a computational problem inspired by quantum many-body systems can provide a useful cryptographic hardness assumption. The first milestone is not encryption: it is a reproducible understanding of state preparation, measurement, identifiability and inversion.

## Current hypothesis

A publicly specified family of efficiently preparable quantum states may encode a hidden classical label such that recovering the label from a bounded number of measurement copies is difficult for a defined adversary.

This is not yet a cryptographic assumption. We must specify whether the intended hardness is information-theoretic (bounded-copy information access) or computational (efficient quantum adversaries). These are different claims.

## Current implementation

The current circuit family is a toy parameterized state-vector model with bit-controlled RY rotations, RZ phases, a nearest-neighbour CNOT chain and a final RY layer. It is classically simulated. It is not a proposed cryptosystem.

## Phase 2: falsification and identifiability

1. Enumerate small public families and test collisions in computational-basis distributions.
2. Measure minimum pairwise L1 distance between output distributions.
3. Compare exhaustive maximum-likelihood inversion with multi-start coordinate descent.
4. Repeat across independent seeds, sample counts and noise levels.
5. Preserve negative results and do not interpret failed attacks as security evidence.

## Literature-informed direction

The 2024 TQC work on one-wayness in quantum cryptography formalizes one-way state generators (OWSGs), including a verification algorithm and adversarial access to polynomially many copies. This is a closer formal target than an informal claim that a quantum state is hard to reconstruct.

Recent work on quantum one-way functions, OWSGs, pseudorandom quantum states and EFI pairs distinguishes computational one-wayness from bounded-copy information-theoretic limitations. The project must select one model before making a security claim.

Random quantum circuit learning/cloning hardness is another candidate research direction, but published proposals already exist. Any novelty claim must be compared against these constructions.

## Non-goals

- No claim that a grain of sand or macroscopic object is computationally hard to simulate.
- No claim that QMA-completeness implies cryptographic one-wayness.
- No public-key encryption or trapdoor construction.
- No claim of post-quantum security.
- No use of physical noise as a substitute for a formal security definition.

## Acceptance gates

### Gate A — Scientific correctness
State probabilities normalize; measurement counts sum to shots; deterministic seeds reproduce results; invalid inputs and boundaries are tested.

### Gate B — Problem definition
Specify input distribution, public instance, hidden witness, output distribution, success condition and adversary access.

### Gate C — Hardness evidence
Demonstrate scaling across independently sampled instances and compare multiple attack families. Empirical scaling is evidence, not proof.

### Gate D — Cryptographic usefulness
Show correctness and a legitimate recovery advantage. For public-key encryption, this normally requires a trapdoor or an appropriate alternative. Define security in a standard game and obtain expert cryptanalysis before any security claim.

## Next decision

If the current circuit family is easily inverted or non-identifiable, do not scale it up. Move to a literature-grounded candidate such as a formally defined OWSG or a random-circuit state family, and make clear which assumptions are inherited versus newly proposed.
