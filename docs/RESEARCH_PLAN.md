# Research plan

## Objective

Investigate whether quantum-state generation can support a useful cryptographic hardness assumption, with formal adversarial access and correctness requirements.

## Current candidate decision

The original bit-controlled rotation / nearest-neighbour CNOT circuit family is **rejected as a cryptographic hardness candidate**. The extended benchmark found a successful classical coordinate-descent inversion attack through 14 qubits. See [the extended benchmark report](EXTENDED_BENCHMARK_REPORT.md).

The simulator remains as a reproducible negative-result testbed. Do not keep scaling this same family or treat added noise as a security fix.

## Next research phase

Select a formally defined existing target before inventing another construction:

1. One-way state generators (OWSGs).
2. EFI pairs and their distinguishability/indistinguishability requirements.
3. Pseudorandom quantum states.
4. Quantum trapdoor functions and the precise trapdoor correctness requirement.

For the chosen primitive, define:
- security parameter and instance distribution;
- classical and quantum adversary models;
- number of state copies and coherent query access;
- success event and negligible-advantage requirement;
- legitimate recovery/correctness conditions;
- known reductions and assumptions.

Then reproduce a published baseline and implement attacks against it before proposing a modification. Any novelty claim must be supported by comparison with the existing literature.

## Non-goals

- No claim that QMA-completeness implies cryptographic one-wayness.
- No public-key encryption or trapdoor claim without a formal construction.
- No post-quantum security claim.
- No use of physical noise as a substitute for a hardness assumption.
