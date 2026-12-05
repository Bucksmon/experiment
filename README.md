# Quantum Complexity Cryptography Lab

Research code for reproducing and testing published quantum-state hardness assumptions. This is a classical simulator and research harness, not a cryptographic product.

## Current direction: Hamiltonian Phase States

The earlier custom state-label circuit was rejected after a classical inversion attack. The current branch of research reproduces the Hamiltonian Phase State (HPS) family from Bostanci et al., TQC 2025. It is a published candidate assumption, not a new algorithm from this repository.

See [the HPS research plan](docs/HPS_RESEARCH_DIRECTION.md), [implementation audit](docs/HPS_IMPLEMENTATION_AUDIT.md), and [manuscript research plan](paper/RESEARCH_MANUSCRIPT_PLAN.md). The manuscript plan explicitly separates published HPS results from candidate contributions that still need to be demonstrated.

## Run

Requires Node.js 20 or later; no runtime dependencies.

```bash
npm test
npm run hps
npm run hps:audit
npm run hps:public-attack
npm run hps:noise
```

Run the public-architecture angle-recovery baseline (n, m, q, copies per basis, seed):

```bash
npm run hps:public-attack -- 8 4 16 5000 20261205
```

This is a classical Monte Carlo simulation of separable X/Y measurement records after the public CNOT-coordinate reduction. It is not a quantum hardware experiment or a test of the hidden-architecture assumption.

Run the readout-noise sensitivity study (n, m, q, copies per basis, Monte Carlo repeats):

```bash
npm run hps:noise -- 8 4 16 5000 30
```

The study compares balanced and basis-imbalanced classical readout flips. See [the protocol and limitations](paper/HPS_READOUT_NOISE_PROTOCOL.md).

Run the bounded hidden-architecture exhaustive likelihood baseline (n, m, q, training copies, held-out copies, candidate cap, seed):

```bash
npm run hps:hidden-attack -- 2 1 4 20000 5000 100000 20261205
```

This is an exponential small-instance baseline. See [the threat model and search-space definition](paper/HPS_HIDDEN_ARCHITECTURE_BASELINE.md).

Compare X, Y, Z, balanced XY and random local-Pauli measurements at matched copy budgets:

```bash
npm run hps:measurements -- 3 2 4 5000 1000 20261205 20
```

See [the product-Pauli measurement protocol](paper/HPS_PRODUCT_PAULI_MEASUREMENT_STUDY.md).

Run the HPS simulator with explicit parameters:

```bash
npm run hps -- 6 24 16 5000 2
```

Arguments are qubits n, Hamiltonian terms m, phase discretization q, X-basis shots and design order t.

## Model limitations

- State vectors are simulated classically and scale exponentially in n.
- The simulator does not provide quantum hardware or a quantum adversary.
- No encryption, key exchange, one-way function or security claim is implemented.
- A theorem-derived design parameter check is not a proof that a particular finite instance is secure.

## Previous negative result

The original rotation/CNOT construction and its attack remain documented in [the extended benchmark report](docs/EXTENDED_BENCHMARK_REPORT.md). It is not a security candidate.

## References

- Bostanci et al., *Efficient Quantum Pseudorandomness from Hamiltonian Phase States*, TQC 2025: https://doi.org/10.4230/LIPIcs.TQC.2025.9
- Morimae and Yamakawa, *One-Wayness in Quantum Cryptography*, TQC 2024: https://doi.org/10.4230/LIPIcs.TQC.2024.4
- Nikolopoulos, *Quantum One-Way Functions and Related Cryptographic Primitives*, New J. Phys. 28 (2026): https://doi.org/10.1088/1367-2630/ae958e

## License

MIT
