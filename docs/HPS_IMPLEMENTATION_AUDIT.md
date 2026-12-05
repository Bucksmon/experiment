# HPS implementation validation and parameterization audit

The HPS state is |Phi_theta^A> = exp(i sum_r theta_r Z^{A_r}) |+>^n, with theta_r = 2 pi k_r/q and k_r in {0,...,q-1}.

## Mathematical invariants

- Every computational-basis amplitude has magnitude 2^(-n/2), so computational-basis measurement is exactly uniform and reveals no information about phase parameters.
- X-basis statistics depend on relative phases and are computed by a Walsh-Hadamard transform.
- The search problem is projective: a candidate is judged by overlap with the input state, not literal equality of parameter arrays.

## Exact projective canonicalization

Zero architecture rows correspond to identity operators and contribute only a global phase. Repeated architecture rows represent the same commuting Z-string, so their integer phase indices can be added modulo q. Terms whose combined phase is zero modulo q can be removed. The canonicalizer merges these terms, removes global-phase-only rows and sorts the result.

This is a representation improvement, not a cryptographic break. The HPS verifier accepts equivalent state descriptions.

## Audit

Run npm test and npm run hps:audit. The seeded audit checks state norm, X-basis normalization, computational-basis uniformity, canonical equivalence and theorem-derived t=2 parameter conditions over multiple configurations.

The audit checks implementation consistency only. It does not simulate a quantum learner, classical-shadow attack, pretty-good measurement or the HPS security game.

## Literature correction

The TQC 2025 paper defines the phase grid using k in {0,...,q-1}. Its Corollary 6 gives an approximate state t-design with error epsilon + O(t^2/2^n), following the diagonal-unitary design bound m >= 2t(2nt + log(1/epsilon)) and q > 2t. The implementation's parameter check reports the sufficient diagonal-design conditions; it must not be presented as the full finite-size state-design error.

Reference: Bostanci et al., Efficient Quantum Pseudorandomness from Hamiltonian Phase States, TQC 2025. https://doi.org/10.4230/LIPIcs.TQC.2025.9

## Expanded automated test campaign

The separate property/adversarial suite adds:

- 40 deterministic dimension/seed combinations checking state normalization, X-basis normalization and self-fidelity.
- 8 row-permutation invariance cases.
- 8 canonicalization idempotence and projective-equivalence cases.
- 8 exact computational-basis uniformity cases.
- Fidelity symmetry and dimension-mismatch checks.
- Basis-index, seed, dimension, typed-array and instance-validation boundary checks.
- Sampler edge cases for zero-probability bins, draws near one, invalid RNG outputs, invalid probability vectors and invalid shot counts.
- A 100,000-shot seeded frequency sanity check for a known two-outcome distribution.
- Design-bound threshold and invalid-parameter checks.
- Phase-index modular arithmetic checks across multiple q values.

The CI audit now evaluates 100 deterministic seeds per each of eight configurations (800 generated instances). This is still a classical correctness campaign, not a quantum security experiment. Statistical sampler checks are regression checks with fixed seeds and tolerances.

## Public-architecture attack baseline

A separate baseline implements the coordinate transformation from the public-architecture learning lemma: for full-row-rank A with m <= n, it constructs an invertible binary matrix R satisfying A R = [I_m | 0]. It verifies this identity before producing any measurement data. The learner is given A, not the secret angles. The state is transformed into a product of single-qubit phase states, then independently simulated X and Y measurements estimate each phase modulo π. X and Y use separate copy batches; each batch measures all target qubits in the same basis. The simulated learner receives only sampled outcomes, not state-vector amplitudes.

The use of both X and Y is an explicit measurement-level completion to resolve the sign ambiguity in unrestricted phase estimation. It should not be described as a literal reproduction of the paper's X-only measurement statement. The code's output is a classical Monte Carlo experiment, not quantum hardware evidence.
