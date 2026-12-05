# Quantum Complexity Cryptography Lab

An experimental research workspace for testing whether structured quantum-state generation can support useful cryptographic hardness assumptions.

**Status: research simulator only. No encryption, one-way function, trapdoor, or security claim is implemented.**

## Run

Requires Node.js 20 or later; no runtime dependencies.

```bash
npm test
npm run experiment
npm run audit
```

Run a bounded audit with explicit parameters:

```bash
npm run audit -- 6 20 3000
```

Open `index.html` through a local server:

```bash
python -m http.server 8000
```

## Current simulator

The browser lab and CLI prepare a parameterized multi-qubit state, sample computational-basis measurements, and attempt maximum-likelihood recovery. The state-vector simulator runs on a classical computer and has exponential memory in qubit count.

## Phase 2 audit

The audit adds:
- exhaustive enumeration of small hidden-label families;
- collision checks over rounded computational-basis distributions;
- minimum pairwise L1 distance;
- multi-start one-bit coordinate-descent inversion;
- deterministic multi-trial attack success and work estimates.

These are falsification tests, not cryptographic proofs. The coordinate-descent attack is a simple heuristic, not a claim to be the best known attack. No quantum-copy or collective-measurement attack is implemented.

## Scientific boundaries

- A larger search space is not automatically a hard problem.
- A state-vector simulator's exponential cost is not a cryptographic hardness proof.
- Computational one-wayness and bounded-copy information-theoretic one-wayness are different notions.
- A public-key encryption scheme needs a well-defined correctness and security model, and usually a trapdoor.
- Do not use this code to protect real data.

## Literature starting points

- *One-Wayness in Quantum Cryptography*, TQC 2024: https://drops.dagstuhl.de/entities/document/10.4230/LIPIcs.TQC.2024.4
- Nikolopoulos, *Quantum One-Way Functions and Related Cryptographic Primitives* (2026): https://arxiv.org/abs/2608.05754
- Coladangelo, *Quantum trapdoor functions from classical one-way functions* (IACR ePrint 2023/282): https://eprint.iacr.org/2023/282
- Fefferman, Ghosh, Sinha and Yuen, *The Hardness of Learning Quantum Circuits and its Cryptographic Applications* (2025): https://eprint.iacr.org/2025/718

These are existing research directions. This repository does not claim novelty over them.

## License

MIT
