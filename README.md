# Quantum Complexity Cryptography Lab

An experimental research workspace for studying whether structured quantum many-body computations can support useful cryptographic hardness assumptions.

**Current status: research simulator only. This repository does not implement encryption, a one-way function, a trapdoor, or a security claim.**

## Research question

Can a publicly specified, efficiently computable quantum-system process produce an output from which a hidden classical configuration is difficult to recover for a quantum-capable adversary, while a legitimate party has an efficient recovery method?

The project begins with a deliberately small, classically simulable state-vector experiment. It is a measurement and inversion testbed, not a proposed cryptosystem.

## Run

Requires Node.js 20 or later. No runtime dependencies.

```bash
npm test
npm run experiment
```

Open `index.html` through a local web server to use the browser lab:

```bash
python -m http.server 8000
```

Then visit http://localhost:8000.

## Current experiment

The simulator prepares a parameterized multi-qubit state using single-qubit rotations and entangling gates, samples computational-basis measurements, and performs a bounded exhaustive-search recovery attempt over candidate bitstrings.

It reports:
- number of qubits and candidate configurations;
- number of measurement shots;
- whether the hidden label was recovered;
- search work and elapsed time;
- likelihood score and the gap to the next candidate.

The experiment intentionally uses small systems so every result can be checked. A larger search space is not, by itself, evidence of cryptographic security.

## Scientific and security boundaries

- State-vector simulation uses memory exponential in qubit count: an n-qubit pure state has 2^n complex amplitudes.
- This implementation runs on an ordinary classical computer; it is not running on quantum hardware.
- Measurement samples are generated from a known simulated distribution.
- The candidate generator is public and has no secret trapdoor.
- Exhaustive-search cost is not a proof that better classical or quantum attacks do not exist.
- Measurement statistics can be ambiguous; finite-shot recovery can fail or return the wrong candidate.
- No IND-CPA, IND-CCA, one-wayness, collision-resistance, or post-quantum security claim is made.
- Do not use this code or its outputs to protect real data.

## Research roadmap

1. Establish reproducible state preparation, measurement and inversion experiments.
2. Characterize identifiability, collisions, finite-copy effects and noise.
3. Compare exhaustive search with classical optimisation and statistical attacks.
4. Define a formal adversarial model and average-case problem, if evidence supports one.
5. Investigate whether any candidate has a trapdoor or other legitimate recovery advantage.
6. Only then consider a cryptographic construction and formal security analysis.

## Literature starting points

- Nikolopoulos, *Quantum One-Way Functions and Related Cryptographic Primitives* (2026): https://arxiv.org/abs/2608.05754
- Coladangelo, *Quantum trapdoor functions from classical one-way functions* (IACR ePrint 2023/282): https://eprint.iacr.org/2023/282
- Kretschmer, Qian and Tal, *Quantum-Computable One-Way Functions without One-Way Functions* (STOC 2025): https://doi.org/10.1145/3717823.3718144

These references describe existing research. This repository does not claim novelty over them.

## License

MIT
