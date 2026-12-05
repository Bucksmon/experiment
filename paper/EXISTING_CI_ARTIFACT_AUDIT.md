# Audit of Existing CI Experimental Artifacts

**Audit date:** 2026-12-05  
**Source run:** GitHub Actions run `47536018564`  
**Source commit:** `f1c1ced1ee50632766c347ff9b6107b6ecf57aa3`  
**Purpose:** Interpret the already-produced artifacts before using them as publication evidence.

## 1. HPS product-Pauli study

The artifact `hps-product-pauli-measurement-results` contains 20 generated instances with `n=3`, `m=2`, `q=4`; 5,000 training copies and 5,000 held-out copies per strategy; and a 1,000-candidate limit. All 211 canonical candidates were searched in every trial, so the candidate search was complete for this deliberately small setting.

| Strategy | Projective-state recovery | Exact canonical-parameter recovery | Mean held-out NLL |
|---|---:|---:|---:|
| X-only | 20/20 (100%) | 5/20 (25%) | 0.000 |
| Y-only | 5/20 (25%) | 0/20 (0%) | 2.079 |
| Z-only | 6/20 (30%) | 1/20 (5%) | 2.079 |
| X/Y balanced | 20/20 (100%) | 5/20 (25%) | 1.040 |
| Random local Pauli | 20/20 (100%) | 2/20 (10%) | 1.385 |

The X-only projective-recovery Wilson interval is approximately [83.9%, 100%] for 20 instances; this interval describes this finite simulation design, not a security bound.

### Critical interpretation: q=4 is a degenerate/stabilizer-like setting

The observed perfect X-only recovery must **not** be generalized to HPS at arbitrary q. At q=4, every allowed diagonal phase factor has a special form. For parity sign s in {+1,-1} and angle index k in {0,1,2,3},

- k=0 contributes 1;
- k=1 contributes i·s;
- k=2 contributes -1;
- k=3 contributes -i·s.

Thus each term is, up to a global phase, either identity or a Pauli Z-string. The product of these terms maps |+>^n to an X-basis product eigenstate. X-only measurement can therefore be deterministic and reveal the corresponding X-basis label. The X-only 100% result at q=4 is structurally expected and is not evidence that generic HPS instances are easy to recover.

The balanced X/Y strategy also uses only two global settings (all-X and all-Y), alternating by shot; it does not independently randomize the basis on each qubit. This must be described accurately.

### Parameter recovery versus state recovery

Projective-state recovery and exact canonical-parameter recovery are separate outcomes. A failure of the latter alongside success of the former means the selected parameter tuple is not the same canonical tuple under the current normalization, even though it produces the same state up to global phase. The current canonicalization merges repeated masks and removes identity/global-phase terms, but does not explicitly quotient every projective parameter alias. Do not describe the parameter-recovery rate as a state-recovery rate or vice versa.

### What this artifact supports

- The code can execute a bounded, complete classical maximum-likelihood enumeration for this small candidate family.
- Measurement choice strongly changes the observed likelihood and recovery outcomes in this q=4 setting.
- The current q=4 experiment is a useful simulator/degeneracy regression test.

### What it does not support

- A generic-q HPS learnability claim.
- A security claim, attack against a cryptographic instantiation, or quantum-hardware result.
- An efficient attack: the learner enumerates the canonical candidate family exhaustively.
- A publication-grade estimate: there are only 20 independent generated instances in each cell.

## 2. Extended inversion benchmark is a separate experiment

The artifact `quantum-inversion-extended-benchmark` is titled “Extended parameter sweep: quantum-state label inversion toy family”; it is **not** the HPS measurement study. It reports 25 configurations and 2,130 total trials under a classical state-vector simulator.

Selected reported coordinate-descent outcomes:

- Scaling: 50/50 successes at 4, 6, and 8 qubits; 50/50 at 10 qubits; 20/20 at 12 qubits; 10/10 at 14 qubits. Exhaustive comparison was not run for 10, 12, or 14 qubits.
- Noise at 6 qubits: 100/100 at noise 0, 0.01, and 0.05; 54/100 at 0.1; 2/100 at 0.2.
- Encoding angle at 6 qubits: 1/100 at 0; 2/100 at 0.01; 30/100 at 0.05; 67/100 at 0.1; 99/100 at 0.2; 100/100 at 0.83 and 1.57.

These are empirical outcomes for that toy family and its coordinate-descent heuristic. The benchmark itself warns that it is not a quantum-hardware experiment, that coordinate descent is not a comprehensive attack search, and that empirical attack failure is not a cryptographic security proof. Keep it separate from HPS results in all plots, tables, and paper claims.

## 3. Required redesign before publication-grade HPS claims

1. Replace q=4 as the main learnability setting with non-degenerate q values (for example q=8, 16, and 32), and retain q=4 as a labelled special-case control.
2. Increase to at least 100 independently generated HPS instances per completed experimental cell, as specified in the preregistered protocol.
3. Keep training and held-out copy budgets matched across strategies, and report the total copies explicitly.
4. Report projective-state recovery, exact canonical-parameter recovery, held-out log-likelihood, and likelihood ties separately.
5. Record whether each candidate search is complete. If truncated, report the limit and do not call it exhaustive.
6. Preserve per-instance seeds, raw counts, exact command line, commit SHA, Node version, and raw output artifact.
7. Treat X-only, Y-only, Z-only, all-X/all-Y balanced, and per-qubit random local Pauli as distinct measurement protocols. Do not label global all-X/all-Y alternation as unrestricted local Pauli access.
8. Analyse performance over independent generated instances, not merely repeated measurement shots on one instance.

## 4. Publication status

The existing artifacts are reproducible baseline evidence, not publication-ready HPS results. The q=4 degeneracy is a material confound for the apparent X-only success rate. The next experiment must first validate generic-q behaviour and projective identifiability, then scale the number of independent instances. No novelty or cryptographic-security claim is established by these artifacts.
