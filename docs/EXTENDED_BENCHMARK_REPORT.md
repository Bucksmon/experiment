# Extended benchmark report — 2026-12-05

## Decision

**Do not deploy the current state-label construction as a cryptographic primitive. Retire this circuit family as a security candidate.**

The extended tests found a repeatable classical inversion attack. It recovered every tested baseline label from measurement samples at 4, 6, 8, 10, 12 and 14 qubits. The attack exploits the simple structure of the public circuit; increasing the number of qubits did not stop it.

The simulator remains useful as a research and teaching testbed, and the negative result is worth preserving. It is not suitable for protecting data or as the foundation of an encryption scheme.

## Test scope

- 25 parameter configurations.
- 2,130 independent seeded trials in total.
- Node.js 22.23.5 on a GitHub-hosted Linux runner.
- Four random restarts for coordinate descent; maximum three passes per qubit per restart.
- Parameter sweeps: qubit count, measurement shots, bit-flip noise, secret-encoding rotation angle and phase.
- Exact exhaustive maximum-likelihood comparison for configurations up to 8 qubits.
- Random-label guessing baseline.
- A second likelihood implementation uses a bond-dimension-2 transfer-matrix contraction. Its score was checked against the full state-vector distribution for 2–6 qubits and against dense/sparse count representations.
- CI: 15 tests passed, 0 failed; the extended benchmark completed and its JSON artifact was uploaded.

## Main result: scaling

Baseline parameters: 2,000 shots, 1% bit-flip noise, bit angle 0.83 radians, phase 0.37 radians.

| Qubits | Trials | Coordinate attack recovered | Mean candidate evaluations | Mean attack time |
|---:|---:|---:|---:|---:|
| 4 | 50 | 50/50 (100%) | 51 | 0.75 ms |
| 6 | 50 | 50/50 (100%) | 99 | 5.48 ms |
| 8 | 50 | 50/50 (100%) | 164 | 35.53 ms |
| 10 | 50 | 50/50 (100%) | 243 | 153.98 ms |
| 12 | 20 | 20/20 (100%) | 341 | 527.08 ms |
| 14 | 10 | 10/10 (100%) | 448 | 1,230.75 ms |

The 95% Wilson lower confidence bounds for the 50/50 rows are 92.9%; for 20/20 it is 83.9%; and for 10/10 it is 72.2%. These intervals matter: the largest-size samples are smaller and should not be treated as precise estimates of population success.

For context, the full label spaces at 10, 12 and 14 qubits contain 1,024, 4,096 and 16,384 labels. The local attack evaluated an average of 243, 341 and 448 candidates respectively, rather than enumerating the full space. It nevertheless recovered all sampled labels.

The coordinate attack was slower than exhaustive search at the small 8-qubit comparison point on this runner (35.5 ms versus 9.0 ms). Candidate-evaluation counts are not wall-clock speedups: the two methods perform different work per evaluation. At 14 qubits exhaustive search was not run, so no measured runtime comparison is claimed there.

## Measurement-shot sweep

At 6 qubits, 1% noise and the baseline encoding angle:

| Shots | Recovered |
|---:|---:|
| 250 | 100/100 |
| 2,000 | 100/100 |
| 10,000 | 100/100 |

The hidden label remained recoverable even with only 250 shots in every tested trial. Increasing the sample count did not create meaningful resistance.

## Noise sweep

At 6 qubits, 2,000 shots and the baseline encoding:

| Bit-flip noise | Coordinate attack | Exhaustive ML |
|---:|---:|---:|
| 0% | 100/100 | 100/100 |
| 1% | 100/100 | 100/100 |
| 5% | 100/100 | 100/100 |
| 10% | 54/100 | 54/100 |
| 20% | 2/100 | 2/100 |

At higher noise, recovery fails for both the heuristic and exhaustive maximum-likelihood estimator. This is evidence of lost information/correctness, not a useful security improvement. There is no trapdoor holder with a separate recovery advantage in this construction.

## Encoding-angle sweep

At 6 qubits, 2,000 shots and 1% noise:

| Bit angle | Recovered |
|---:|---:|
| 0.00 | 1/100 |
| 0.01 | 2/100 |
| 0.05 | 30/100 |
| 0.10 | 67/100 |
| 0.20 | 99/100 |
| 0.83 | 100/100 |
| 1.57 | 100/100 |

When the bit angle approaches zero, the output becomes insensitive to the hidden bits and recovery approaches random guessing. That is an encoding/identifiability failure, not hardness: the intended receiver would lose the same information.

## Phase sweep

At 6 qubits, 2,000 shots and 1% noise, phases 0, 0.1, 0.37 and 0.8 radians all gave 100/100 coordinate-attack recovery. Changing this phase parameter did not close the attack.

## Why the attack works

The hidden label changes local single-qubit rotation angles in a publicly known circuit. The resulting likelihood landscape is sufficiently structured for multi-start one-bit coordinate descent to find the correct label.

The transfer-matrix scorer evaluates the probability of each observed basis outcome without building the complete (2^n)-entry state-vector distribution. It contracts the circuit's nearest-neighbour CNOT chain with a bond dimension of two. For a sparse measurement histogram with k distinct outcomes, one candidate score takes O(nk) arithmetic operations. The coordinate-descent search makes a polynomial number of candidate evaluations under the tested restart/pass policy. This removes the full-state-vector calculation from the attack's inner loop.

This is the decisive finding: the public family is not merely brute-force invertible at small sizes; its structure exposes a practical classical inversion route.

## What this does and does not establish

It establishes that this exact parameterized circuit family, with the stated measurement interface, fails as a candidate one-way encoding under the tested conditions.

It does not establish that all quantum-state generators are invertible, nor does it test arbitrary collective quantum measurements, coherent oracle access, other circuit families or hardware noise models. Those limitations do not rescue this candidate: a successful classical attack is already sufficient to reject its intended cryptographic use.

## Recommendation

1. Stop developing this circuit family as an encryption or key-generation primitive.
2. Keep the simulator and benchmark as a documented negative result.
3. Do not attempt to repair it by merely increasing qubits, changing phase, or adding measurement noise.
4. If continuing the research programme, select a formally defined target such as a one-way state generator, EFI pair, pseudorandom quantum state generator or quantum trapdoor function. State the adversary's copy/query access and correctness requirements before implementation.
5. Treat novelty as unproven until the candidate is compared against existing constructions and attacked under its formal security game.

## Reproduction

From the repository root:

```bash
npm test
npm run benchmark
```

The benchmark uses a fixed master seed and records each configuration's success rate, Wilson interval, candidate evaluations and runtime. The CI run and downloadable JSON artifact are linked below.

- CI run: https://github.com/Bucksmon/experiment/actions/runs/47527700625
- Benchmark artifact: https://github.com/Bucksmon/experiment/actions/runs/47527700625/artifacts/15935448960
