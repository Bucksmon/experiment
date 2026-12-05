# Hamiltonian Phase State (HPS) research direction

## Why this direction

The previous custom rotation/CNOT label family was rejected after a successful classical inversion attack. The project now moves to a published and formally stated family: Hamiltonian Phase States (HPS), introduced by Bostanci, Håferkamp, Hangleiter and Poremba in *Efficient Quantum Pseudorandomness from Hamiltonian Phase States*, TQC 2025.

This is not our invention. The goal is to reproduce its mathematical object, validate implementation details, and build reproducible diagnostics and attack baselines.

## Definition

For a binary architecture matrix (A \in \mathbb{Z}_2^{m\times n}) and discretized angles (\theta_i = 2\pi k_i/q), the state is

\[
|\Phi_\theta^A\rangle =
\exp\!\left(i\sum_{i=1}^{m}\theta_i\bigotimes_{j=1}^{n} Z^{A_{ij}}\right)|+\rangle^{\otimes n}.
\]

For computational basis string (x\), the corresponding amplitude is

\[
2^{-n/2}\exp\!\left(i\sum_i \theta_i(-1)^{\langle A_i,x\rangle}\right).
\]

Every computational-basis amplitude has equal magnitude; information is carried in phases. This immediately means computational-basis measurement is uniform and does not expose the phase parameters. X-basis measurement is simulated via a Walsh-Hadamard transform.

## What the paper claims

The TQC 2025 paper defines:
- Search HPS: recover architecture and angles sufficiently to pass a projective state-overlap verifier from polynomially many quantum copies.
- Decision HPS: distinguish HPS copies from Haar-random state copies.

It provides evidence including worst-case-to-average-case reductions and approximate state t-design bounds. The paper also notes that learning is information-theoretically possible with polynomially many samples, while known learning algorithms have exponential time complexity. These are published assumptions/results, not guarantees from this repository.

The sufficient design condition stated in Theorem 5 / Corollary 6 is:

\[
m \ge 2t(2nt + \log(1/\varepsilon)), \qquad q > 2t.
\]

The code reports this theorem-derived parameter bound only. Satisfying it does not make a finite implementation a proven cryptosystem.

## Implementation in this repository

- Seeded random binary architecture and discretized phase generation.
- Exact small-n state-vector amplitudes.
- Exact state fidelity and projective verifier acceptance probability.
- X-basis probabilities via a fast Walsh-Hadamard transform.
- Seeded X-basis measurement sampling.
- Theorem-derived t-design parameter calculator.
- Logical gate-count estimate using independent parity-computation CNOT networks.

The simulator is exponential in n and is intended for small-system validation only. No quantum hardware, multi-copy quantum attack, PGM implementation, or cryptographic protocol is included yet.

## Public-architecture recovery baseline

The paper's Lemma 13 proves efficient learnability when the architecture is public, full row rank, and m <= n. It constructs an invertible binary coordinate transform R with A R = [I_m | 0]. The corresponding CNOT basis permutation maps the HPS to a tensor product of m single-qubit phase states and n-m |+> states. The angles can then be estimated from local measurements using multiple copies.

This repository now includes `src/hps-public-attack.js`, which computes and verifies this binary transform, simulates separable X- and Y-basis measurement records on separate batches of copies, and estimates the angles modulo the projective period π. Using both X and Y statistics avoids the sign ambiguity of X-only expectation values in the unrestricted angle grid. This is a transparent measurement-level Monte Carlo baseline, not a literal reproduction of the paper's stated X-basis-only sentence and not a quantum hardware experiment.

Run `npm run hps:public-attack -- 8 4 16 5000 20261205`. The simulation never exposes the original state vector to the learner.

## Next experimental gates

1. Validate HPS amplitudes and fidelity against independent direct formulas.
2. Characterize collisions and equivalent parameterizations (including zero rows and global phases).
3. Compare X-basis and random Pauli measurement statistics across n, m, q.
4. Implement a small-instance exact search baseline and quantify its exponential scaling.
5. Reproduce selected learning/attack baselines from the paper, especially classical shadows, without pretending classical state-vector access is available to an attacker.
6. Keep search-HPS and decision-HPS experiments separate.

## References

Bostanci, J., Håferkamp, J., Hangleiter, D. and Poremba, A. (2025). *Efficient Quantum Pseudorandomness from Hamiltonian Phase States*. TQC 2025, LIPIcs 350, Article 9. https://doi.org/10.4230/LIPIcs.TQC.2025.9

Morimae, T. and Yamakawa, T. (2024). *One-Wayness in Quantum Cryptography*. TQC 2024. https://doi.org/10.4230/LIPIcs.TQC.2024.4

Nikolopoulos, G. M. (2026). *Quantum One-Way Functions and Related Cryptographic Primitives*. New Journal of Physics 28, 081202. https://doi.org/10.1088/1367-2630/ae958e
