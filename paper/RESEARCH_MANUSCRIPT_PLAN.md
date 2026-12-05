# Research manuscript plan: reproducibility and attack-surface evaluation of HPS

**Status:** Research programme; not a completed manuscript or a claim of novelty.

## Working title

An Experimental Reproducibility and Cryptanalytic Evaluation of Hamiltonian Phase States

## Research question

How do architecture visibility, projective parameter identifiability, finite-size effects, measurement access and computational resources affect the practical learnability of Hamiltonian Phase States (HPS)?

## Why this is not a paper about inventing HPS

HPS was introduced by Bostanci, Håferkamp, Hangleiter and Poremba and published at TQC 2025. Their work already defines the search and decision assumptions, proves worst-case-to-average-case reductions, establishes approximate state-design bounds, and discusses PGM and classical-shadow learning baselines. This project must cite and reproduce those contributions rather than claim them.

## Candidate contributions (each must survive literature review)

1. **Independent executable specification.** An independently tested exact state-vector and measurement implementation, with fixed seeds, reference formulas and reproducible output artifacts.
2. **Projective identifiability audit.** Characterize parameter tuples that encode the same physical state up to global phase, including zero rows, duplicate rows, modular angle combinations, row permutations and any additional equivalences discovered by exhaustive small-instance search.
3. **Public-architecture attack reproduction.** Reproduce the paper's efficient recovery regime for public, full-row-rank architecture when m <= n. Apply the invertible binary coordinate transform that maps the architecture to a coordinate embedding, turning the HPS into a product of single-qubit phase states. Recover the angles from X/Y measurement statistics and quantify finite-copy, noise and discretization effects. Treat projectively equivalent angle labels correctly.
4. **Hidden-architecture small-instance baselines.** Implement exhaustive hypothesis enumeration and carefully specified measurement-record attacks. Report candidate count, runtime, memory, verifier overlap and scaling. Never grant the attacker full state-vector access unless explicitly labeling it an unrealistic oracle upper bound.
5. **Decision-game controls.** Separately evaluate distinguishability experiments against Haar-random controls, respecting the number of copies and measurement model. Do not infer a cryptographic break from a classical simulator's internal state access.
6. **Restricted measurement-likelihood baseline.** For tiny hidden-architecture instances, compare an explicitly restricted X-basis classical maximum-likelihood search with the paper's information-theoretic hypothesis-selection and PGM/shadow-tomography algorithms. Do not present the restricted baseline as a reproduction of PGM or as an efficient attack.
7. **Finite-size design diagnostics.** Numerically test observable moment estimates for small n and t against exact Haar/design references where tractable. Clearly distinguish empirical moment estimates from the theorem's analytic trace-norm guarantee.

## Falsifiable hypotheses

- H1: The public, full-row-rank m <= n regime is efficiently learnable and should reproduce the paper's reduction to product phase states.
- H2: Canonicalization substantially reduces duplicate parameter hypotheses, but does not itself improve or defeat the cryptographic assumption.
- H3: In hidden-architecture instances, measurement-only attacks have a materially different success/runtime profile from full-state-information attacks.
- H4: Finite-size deviations from asymptotic design intuition are measurable at the small n values available to exact simulation and should be reported with uncertainty and controls.

A failed hypothesis is a result, not a reason to hide data or change thresholds after seeing outcomes.

## Required attack models

Every experiment must declare:
- public or hidden architecture;
- number of independently supplied quantum copies;
- allowed measurements (computational, X/Y, Pauli, adaptive, or collective);
- whether measurements are separable or entangled;
- classical side information;
- candidate output and projective-verifier success condition;
- runtime and memory accounting;
- whether the simulator exposes exact state amplitudes to the attacker.

## Reproducibility requirements

- deterministic seeds and machine-readable experiment manifests;
- separate training/parameter-selection and held-out evaluation seeds;
- confidence intervals for stochastic success rates;
- baseline comparisons and negative controls;
- tests for measurement correctness and state preparation independently;
- exact runtime, memory and hardware/software versions;
- scripts that regenerate every table and figure;
- archived raw outputs and a release-tagged code version.

## Publication gates

Do not call the work submission-ready until all are satisfied:

1. A documented literature review establishes what is and is not already known.
2. At least one nontrivial empirical finding or new theoretical observation is demonstrated beyond a straight reimplementation.
3. Public-architecture learning results match the published easy regime.
4. Hidden-architecture experiments respect the quantum-copy access model.
5. Independent mathematical cross-checks and all automated tests pass.
6. Every plot/table is regenerated from committed scripts and raw data.
7. Limitations, negative results and deviations from the original paper are disclosed.
8. A quantum information/cryptography researcher reviews the formal definitions and claims before submission.

## Literature update (5 December 2026)

The original HPS paper already describes polynomial quantum sample complexity with exponential-time hypothesis selection, a sample-optimal pretty-good measurement in the public-architecture setting, and a classical-shadow route for estimating candidate fidelities. Thus, implementing a bounded exhaustive likelihood search is only a transparent restricted-measurement baseline, not a new learning algorithm. See Section 5.3 of the TQC 2025 paper.

Carrasco et al., *Instantiating Microcrypt: Obstacles and opportunities via tailored state certification protocols*, arXiv:2609.15842 (14 September 2026), claims that if HPS assumptions hold then one-way functions exist, via one-way puzzles and tailored state-certification protocols. This revises the earlier project motivation that HPS might yield cryptography in a world without classical one-way functions. It is a recent preprint and should be assessed carefully before treating the claim as settled.

## Known risks

- A faithful reproduction alone may be useful as an artifact or technical report but may not meet the novelty bar for a research paper.
- Small-n exact simulations cannot establish asymptotic computational hardness.
- A polynomial sample bound does not imply an efficient-time learning algorithm.
- State-vector access, state tomography, and quantum-copy measurement records are different attacker capabilities.
- The original paper's PGM and shadow-tomography discussion is not equivalent to a practical, efficient attack implementation.

## Primary reference

John Bostanci, Jonas Håferkamp, Dominik Hangleiter, and Alexander Poremba, “Efficient Quantum Pseudorandomness from Hamiltonian Phase States,” TQC 2025, LIPIcs 350, Article 9. https://doi.org/10.4230/LIPIcs.TQC.2025.9

Full version: https://arxiv.org/abs/2410.08073

Carrasco, J., Eisert, J., Ghosh, S., Hangleiter, D., Li, N. K. H. and Sweke, R. (2026). *Instantiating Microcrypt: Obstacles and opportunities via tailored state certification protocols*. arXiv:2609.15842. https://arxiv.org/abs/2609.15842
