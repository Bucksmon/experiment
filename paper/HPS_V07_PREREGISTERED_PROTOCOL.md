# HPS v0.7 preregistered experimental protocol

**Status:** Protocol committed before execution; no results are claimed here.  
**Target:** Publication-readiness evidence for the HPS reproducibility and attack-surface study.  
**Code base:** `main` at baseline commit `f1c1ced1ee50632766c347ff9b6107b6ecf57aa3`.  
**Protocol branch:** `research/hps-publication-protocol-v0.7`.

## 1. Scope and claim boundary

This study evaluates finite-instance implementation correctness and classical measurement-data baselines for Hamiltonian Phase States (HPS). HPS itself is a published construction/assumption family (Bostanci et al., TQC 2025). This repository does not claim to invent HPS, prove its security, implement a quantum device, or reproduce collective quantum measurements.

The intended contribution is an independently executable, carefully access-controlled empirical study of:
1. public-architecture learnability in the regime covered by the published reduction;
2. finite-copy and readout-noise sensitivity of a declared separable measurement baseline;
3. hidden-architecture small-instance maximum-likelihood baselines under explicit copy and measurement budgets;
4. the gap between measurement-only access and unrealistic simulator-oracle access.

A reproduction without a new empirical or theoretical observation may be an artifact/technical report rather than a novel research paper.

## 2. Threat-model declaration required for every run

Every result row must identify:

- **Architecture:** public or hidden.
- **Copies:** number of independently prepared copies used for training and held-out evaluation separately.
- **Measurement family:** computational, X, Y, Z, product-Pauli, adaptive, or collective.
- **Measurement locality:** product/separable or entangled/collective.
- **Learner input:** only basis labels and classical outcome counts; never the state vector.
- **Simulator privilege:** state-vector calculations may generate exact sampling probabilities and compute verifier fidelity, but must be labelled as simulator-side evaluation, not attacker access.
- **Output:** recovered candidate parameters and projective verifier fidelity.
- **Resources:** candidate count, elapsed wall-clock time, peak memory where measurable, and measurement-setting count.
- **Reproducibility:** code commit, runtime version, OS/CPU, deterministic seed, and full parameter manifest.

Do not combine results from different threat models in a single headline success rate.

## 3. Experiment A — public-architecture reduction baseline

### Purpose

Check the easy regime identified in the HPS paper: public, full-row-rank architecture with (m \le n). Verify the binary coordinate transformation (A R = [I_m \mid 0]), then estimate the resulting product-state phases from separable measurement records.

### Design

- Use (n \in \{3,4,6,8,10\}).
- Use (m \in \{1,2,\ldots,\min(4,n)\}), retaining only full-row-rank architectures.
- Use phase-grid sizes (q \in \{4,8,16,32\}).
- Use copy budgets per basis (N \in \{100,300,1{,}000,3{,}000,10{,}000\}).
- Use at least 100 independent architecture/angle seeds per valid parameter cell.
- Use distinct training and held-out seeds. No threshold or estimator choice may be tuned on held-out outcomes.
- Use the code's X/Y product-measurement method, and state clearly that it is a measurement-level completion resolving the unrestricted-angle sign ambiguity, not a literal reproduction of an X-only description.

### Primary endpoints

1. Fraction of runs with projective verifier fidelity at least 0.99.
2. Median and interquartile range of verifier fidelity.
3. Median copies required to cross the 0.99 threshold.
4. Runtime and memory as functions of (n,m,q,N).

### Controls

- Verify (A R = [I_m \mid 0]) exactly for every generated instance.
- Include deliberately rank-deficient architectures as excluded/negative controls; report their exclusion rather than silently dropping them.
- Include zero-angle and projectively equivalent representations.
- Confirm that the learner is not passed architecture-secret angle indices or state-vector amplitudes.

## 4. Experiment B — hidden-architecture bounded baseline

### Purpose

Characterize the existing exhaustive canonical-hypothesis maximum-likelihood baseline. This is an exponential classical baseline, not an efficient attack and not a reproduction of the paper's PGM or classical-shadow algorithms.

### Design

- Restrict to small instances where exhaustive search can be completed.
- Enumerate all canonical candidates whenever feasible; otherwise mark the run as truncated and report the exact candidate cap.
- Use matched training and held-out copy budgets.
- Compare `x-only`, `y-only`, `z-only`, `xy-balanced`, and `random-local-pauli` strategies.
- Use at least 100 independent instance seeds for cells that complete within the resource budget.
- Separate instance-generation seeds from sampling seeds.
- Preserve the complete per-trial output, including failures and incomplete searches.

### Primary endpoints

1. Projective verifier success rate on held-out data.
2. Canonical-parameter match rate, reported separately from projective-state match.
3. Held-out average negative log-likelihood.
4. Candidate hypotheses evaluated and fraction of the canonical search space covered.
5. Runtime and peak memory.

### Statistical reporting

- Report Wilson 95% intervals for binary success proportions.
- Report medians, interquartile ranges, and bootstrap 95% intervals for skewed runtime/fidelity distributions.
- Do not treat repeated shots from one state instance as independent instances.
- Use the generated HPS instance as the statistical cluster; resample instances, not individual shots, for instance-level uncertainty.
- If multiple configurations are compared, identify primary comparisons before inspecting results and label exploratory comparisons.

## 5. Experiment C — measurement and noise sensitivity

Compare the same measurement strategies at matched total copy budgets. Apply readout noise after ideal outcome sampling, with the noise channel and flip probabilities recorded in the manifest.

At minimum evaluate:
- zero-noise baseline;
- symmetric per-bit readout flip probabilities 0.5%, 1%, 2%, 5%;
- basis-dependent asymmetric flips as a separate experiment;
- balanced and deliberately imbalanced X/Y copy allocation.

Report the exact noise model. Do not describe classical bit-flip noise as a complete model of quantum hardware noise.

## 6. Experiment D — access-model separation

For selected tiny instances, run two explicitly separate baselines:

1. **Measurement-only learner:** receives only basis labels and sampled outcomes from independently prepared copies.
2. **State-vector oracle upper bound:** receives exact simulator amplitudes or probabilities.

The second is an unrealistic classical-simulator privilege and must never be described as a quantum attack. Its purpose is to quantify how much easier the task becomes when the access model is accidentally strengthened.

## 7. Statistical and reproducibility requirements

Every experiment must emit:
- a machine-readable JSON manifest;
- raw per-trial JSONL or CSV;
- a summary JSON;
- a deterministic seed schedule;
- a source commit hash;
- environment metadata;
- a script command that regenerates the result;
- a checksum for each raw result artifact.

Never replace failed or inconvenient trials. If an experiment is rerun after a code change, retain the previous run and identify the new commit.

## 8. Acceptance gates

The v0.7 experimental package is considered internally reproducible only when:

1. the complete existing test suite passes on the declared runtime;
2. all HPS invariant and property tests pass;
3. every reported table and figure is regenerated from committed raw data;
4. all incomplete searches and excluded parameter cells are disclosed;
5. measurement-only and simulator-oracle results are never conflated;
6. confidence intervals use independent instances as the sampling unit;
7. a second person can reproduce at least one complete primary experiment from the documented commands.

These gates do not establish HPS security or guarantee acceptance by a journal/conference.

## 9. Publication decision rule

Proceed to a full research-paper submission only if the experiments establish at least one substantive observation beyond direct reimplementation, such as a new finite-copy scaling result, a carefully quantified measurement/noise trade-off, a previously undocumented projective-identifiability result, or a rigorous correction to an implementation/claim in the literature.

If no such contribution survives replication and literature review, publish the implementation and negative/replication results as an artifact or technical report instead of overstating novelty.

## 10. Primary references

- Bostanci, J., Håferkamp, J., Hangleiter, D. and Poremba, A. (2025). *Efficient Quantum Pseudorandomness from Hamiltonian Phase States*. TQC 2025, LIPIcs 350, Article 9. https://doi.org/10.4230/LIPIcs.TQC.2025.9
- Full version: https://arxiv.org/abs/2410.08073
- Carrasco et al. (2026). *Instantiating Microcrypt: Obstacles and opportunities via tailored state certification protocols*. arXiv:2609.15842. https://arxiv.org/abs/2609.15842
