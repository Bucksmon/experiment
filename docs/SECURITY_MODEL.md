# Security model — status: not yet instantiated

This document prevents the simulator from being mistaken for a cryptographic construction.

## Desired abstract shape

- Security parameter: n.
- Public instance: a description of a state-preparation family and all public parameters.
- Hidden input: a sampled label x.
- Quantum output: a state rho_x, or a bounded number of copies of it.
- Adversary: explicitly specified classical or quantum algorithm with a stated number of copies, queries, time and memory.
- Success event: recover x, recover any equivalent preimage, distinguish challenge distributions, or forge a valid object. These goals are not interchangeable.

## Two distinct notions

**Bounded-copy information-theoretic one-wayness** limits how many copies of a quantum state an adversary receives and may rely on state discrimination limits. It is not the same as computational one-wayness.

**Computational quantum one-wayness** asks whether every quantum polynomial-time adversary has negligible inversion success, usually even when it receives polynomially many copies. This requires a computational hardness assumption and a precise asymptotic family.

## Trapdoor requirement

A public-key encryption construction generally needs more than an easy-to-compute one-way map. A trapdoor one-way function provides an efficient secret-assisted inversion algorithm. The current simulator has no secret trapdoor and no legitimate recovery advantage.

## What would invalidate a candidate

- An efficient inversion algorithm.
- A high-probability collision or equivalence attack that defeats the defined success condition.
- A quantum algorithm that efficiently solves the problem.
- An efficient distinguisher or state-learning attack under the actual access model.
- Noise or finite-copy effects that destroy correctness faster than they limit the attacker.

## Prohibited claims at this stage

Do not describe this code as encryption, secure, quantum-proof, post-quantum, unbreakable, or a new cryptographic algorithm. Do not equate exponential state-vector simulation cost with the complexity of the physical task on quantum hardware.
